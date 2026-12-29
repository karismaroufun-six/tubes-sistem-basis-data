"""Uji API, autentikasi dan konsistensi. Hanya untuk salinan data latihan di localhost."""
import argparse
import concurrent.futures as futures
import json
import sys
from datetime import date, timedelta
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler, Request
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"security"))
from siapkan import CONFIG, connect


class Lokal(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


# Buat konfigurasi HTTP sekali sebelum pengukuran. Token terikat ke tiap Request.
HTTP = build_opener(ProxyHandler({}), Lokal())


def call(method, path, token="", data=None, status=200, **query):
    url = BASE + "/" + path + ("?"+urlencode(query) if query else "")
    headers = {"Content-Type":"application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = Request(url, data=json.dumps(data).encode() if data else None, method=method, headers=headers)
    try:
        response = HTTP.open(req, timeout=60)
    except HTTPError as exc:
        response = exc
    with response:
        body = json.load(response)
        if status is None:
            return response.status
        if response.status != status:
            raise AssertionError(f"{method} {path}: HTTP {response.status}, diharapkan {status}. "
                                 + str(body.get("message","") if isinstance(body,dict) else ""))
    return body


def login(name, role):
    resp = call("POST","auth/login",data={"username":name,"password":CONFIG["SEED_PASSWORD"]})
    assert resp["user"]["role"] == role and "password_hash" not in resp["user"]
    return resp["token"]


def sql(query, args=()):
    with connect() as db, db.cursor() as cur:
        cur.execute(query, args)
        return cur.fetchall()


def test():
    call("GET","pasien",status=401)
    call("POST","resep",data={"kunjunganId":1},status=401)
    call("POST","auth/login",data={"username":"admin01","password":uuid4().hex},status=401)
    admin, op, mgr = login("admin01","admin"), login("operator03","operator"), login("manajer02","manajer")
    print("OK   Login tiga peran. Tanpa token dan sandi salah menghasilkan HTTP 401.")
    call("GET","pasien",mgr,status=403)
    call("GET","obat",mgr,status=403)
    call("POST","resep",mgr,{"kunjunganId":1},403)
    call("GET","laporan/bulanan",op,status=403)
    call("GET","obat",admin,page=0,status=400)
    assert call("GET","dasbor",mgr)["pasien"]>=10000
    part = call("GET","kunjungan",mgr,jenis="IGD",status=200,size=2)
    assert len(part["rows"])==2 and all(x["pasien"]=="Disamarkan" and x["jenis"]=="IGD" for x in part["rows"])
    following = call("GET","kunjungan",mgr,jenis="IGD",page=2,size=2)
    assert not {r["id"] for r in part["rows"]} & {r["id"] for r in following["rows"]}
    print("OK   Dasbor, pembatasan peran (403), batas halaman (400), filter IGD dan penyamaran identitas.")
    year = date.today().year
    report = call("GET","laporan/bulanan",mgr,tahun=year)
    expected = sql("""SELECT COUNT(*),COALESCE(SUM(biaya),0) FROM kunjungan WHERE status='selesai'
                   AND tanggal >= %s AND tanggal < %s""",(date(year,1,1),date(year+1,1,1)))[0]
    biaya_obat = sql("""SELECT COALESCE(SUM(r.jumlah*r.harga_satuan),0) FROM resep r
                         JOIN kunjungan k ON k.id=r.kunjungan_id WHERE k.status='selesai'
                         AND k.tanggal >= %s AND k.tanggal < %s""",(date(year,1,1),date(year+1,1,1)))[0][0]
    expected = (expected[0],expected[1]+biaya_obat)
    assert len(report)==12 and (sum(r["kunjungan"] for r in report),sum(float(r["pendapatan"]) for r in report))==expected
    print(f"OK   Laporan {year} cocok dengan SQL untuk {expected[0]:,} kunjungan selesai dan Rp{expected[1]:,.2f}.")
    label = "Uji "+uuid4().hex[:8]
    patient = dict(nama=label+" O'Neil",lahir="2000-02-01",jenis_kelamin="P",telp="081099991234",kota="Depok",penjamin="Umum")
    pid = call("POST","pasien",op,patient,201)["id"]
    row = call("GET","pasien",op,q=patient["nama"],page=1)["rows"][0]
    assert row["id"]==pid and row["telp"]==patient["telp"]
    raw = sql("SELECT telepon FROM pasien WHERE id=%s",(pid,))[0][0]
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    cipher = AESGCM(bytes.fromhex(CONFIG["PHONE_KEY_HEX"]))
    assert cipher.decrypt(raw[:12],raw[12:],None).decode()==patient["telp"]
    seeded=call("GET","pasien",admin,q="RM-0000001",page=1)["rows"][0]
    assert seeded["telp"]=="081000000001", "Format telepon generator tidak cocok"
    call("PUT",f"pasien/{pid}",op,dict(patient,nama="Beda"),403)
    call("PUT",f"pasien/{pid}",op,dict(kota="Solo"))
    assert sql("SELECT kota FROM pasien WHERE id=%s",(pid,))[0][0]=="Solo"
    call("DELETE",f"pasien/{pid}",op,status=403)
    call("DELETE",f"pasien/{pid}",admin)
    log = sql("SELECT aksi,user_id,perubahan FROM audit_log WHERE nama_tabel='pasien' AND record_id=%s ORDER BY id",(pid,))
    assert [r[:2] for r in log]==[("INSERT",3),("UPDATE",3),("DELETE",1)] and patient["telp"] not in str(log)
    print("OK   CRUD pasien, nama berapostrof, enkripsi telepon dan tiga aksi audit dengan ID pelaku.")
    drug = dict(nama=label,golongan="Simulasi",produsen="Lab",no_batch="SIM",satuan="unit",harga="1500.00",stok=0,
                tgl_kadaluarsa=str(date.today()+timedelta(days=60)))
    call("POST","obat",op,drug,403)
    did = call("POST","obat",admin,drug,201)["id"]
    call("PUT",f"obat/{did}",admin,dict(drug,stok=1,stokSebelum=0))
    call("PUT",f"obat/{did}",admin,dict(drug,stokSebelum=0),409)
    assert call("GET","obat",op,q=label,page=1)["rows"][0]["stok"]==1
    call("PUT",f"obat/{did}",admin,dict(drug,stokSebelum=1))
    print("OK   Tambah, cari dan ubah obat. Perubahan dengan stok lama ditolak (409).")
    vid,number = sql("""SELECT id,no_kunjungan FROM kunjungan WHERE status='terdaftar'
                         ORDER BY tanggal DESC,id DESC LIMIT 1""")[0]
    match = call("GET","kunjungan",op,q=number)
    assert match["total"]==1 and match["rows"][0]["id"]==vid
    oid,original = sql("SELECT id,stok FROM obat WHERE stok>2 AND tgl_kadaluarsa>=CURDATE() ORDER BY id LIMIT 1")[0]
    assert oid<did
    line = dict(obatId=oid,jumlah=2,dosis="simulasi",aturanPakai="latihan",lamaHari=1)
    def snapshot():
        return sql("""SELECT o.stok,k.status,(SELECT COUNT(*) FROM resep WHERE kunjungan_id=k.id),
                     (SELECT COUNT(*) FROM audit_log WHERE nama_tabel='obat' AND record_id=o.id)
                     FROM obat o,kunjungan k WHERE o.id=%s AND k.id=%s""",(oid,vid))[0]
    before = snapshot()
    assert before[:3]==(original,"terdaftar",0)
    call("POST","resep",op,dict(kunjunganId=vid,items=[line,line]),400)
    call("POST","resep",op,dict(kunjunganId=vid,items=[line,dict(line,obatId=did)]),409)
    assert before==snapshot()
    call("PUT",f"obat/{did}",admin,dict(drug,stokSebelum=0,stok=3,tgl_kadaluarsa="2000-01-01"))
    call("POST","resep",op,dict(kunjunganId=vid,items=[dict(line,obatId=did)]),409)
    assert before==snapshot()
    call("DELETE",f"obat/{did}",admin)
    print(f"OK   Hapus obat uji. Rollback dua item, stok {original} tetap {original}, tanpa resep atau audit tambahan.")
    payload = dict(kunjunganId=vid,items=[line])
    with futures.ThreadPoolExecutor(2) as pool:
        results = sorted(pool.map(lambda t:call("POST","resep",t,payload,None),[op,admin]))
    after = snapshot()
    assert results==[201,409] and after==(original-2,"selesai",1,before[3]+1), (results,after)
    assert sql("SELECT COUNT(*) FROM audit_log WHERE nama_tabel='kunjungan' AND record_id=%s",(vid,))[0][0]==1
    print(f"OK   Dua pengiriman bersamaan {number}, HTTP {results}, 1 resep, stok {original} menjadi {after[0]}.")
    for token in (mgr,op,admin):
        call("POST","auth/logout",token)
        call("GET","dasbor",token,status=401)
    print("OK   Ketiga token ditolak setelah logout.")


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--port",type=int,default=3000)
    p.add_argument("--data-latihan",action="store_true",required=True,help="Menyelesaikan satu kunjungan simulasi.")
    args=p.parse_args()
    BASE=f"http://127.0.0.1:{args.port}/api"
    test()
