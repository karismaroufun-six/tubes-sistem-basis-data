"""Pengukuran untuk instance latihan Windows. Tidak menyimpan token atau isi permintaan."""
import csv
import ctypes
import math
import os
import platform
import statistics
import sys
import threading
import time
import winreg
from contextlib import contextmanager
from pathlib import Path
import subprocess

sys.path.insert(0, str(Path(__file__).resolve().parents[2]/"security"))
from siapkan import CONFIG, connect

LABELS = ["Login","Cari nomor","Filter layanan","Halaman selanjutnya","Laporan","Resep"]
STATUS = ["Threads_connected","Threads_running","Max_used_connections","Innodb_row_lock_waits","Slow_queries"]


def csvfile(path, rows):
    if not rows:
        raise ValueError("Tidak ada data untuk "+str(path))
    with path.open("w",encoding="utf-8",newline="") as f:
        wr=csv.DictWriter(f,fieldnames=rows[0].keys())
        wr.writeheader()
        wr.writerows(rows)


def dataset(folder):
    generator = Path(__file__).with_name("buat-csv.js")
    subprocess.run(["node", str(generator), str(folder)], check=True)
    with (folder/"kunjungan.csv").open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    for field in ("kunjungan", "obat", "tahun", "halaman", "berikut"):
        for row in rows:
            row[field] = int(row[field])
    assert len({r["kunjungan"] for r in rows}) == len(rows) > 0
    return rows


def inventory():
    with connect() as db, db.cursor() as c:
        c.execute("""SELECT o.id,o.stok,COALESCE(SUM(r.jumlah),0),COUNT(r.id),
                     COALESCE(SUM(r.jumlah*r.harga_satuan),0),o.harga
                     FROM obat o LEFT JOIN resep r ON o.id=r.obat_id GROUP BY o.id""")
        stocks={r[0]:r[1:] for r in c.fetchall()}
        c.execute("SELECT COUNT(*) FROM kunjungan WHERE status='terdaftar'")
        return stocks,c.fetchone()[0]


def reconcile(before,after,success):
    start,n=before
    end,m=after
    qty=cost=count=0
    diff=0
    for key,(stock,units,lines,amount,price) in start.items():
        final,sold,items,total,_=end[key]
        used=stock-final
        qty+=used
        count+=items-lines
        cost+=total-amount
        if final<0 or used<0 or used!=sold-units or used*price!=total-amount or used!=items-lines:
            diff+=1
    ok=set(start)==set(end) and diff==0 and count==qty==success==n-m
    return dict(sukses_201=success,resep_baru=count,selesai=n-m,stok_berkurang=qty,nilai_obat=str(cost),
                stok_minimum=min(x[0] for x in end.values()),obat_tidak_cocok=diff,konsisten=ok)


def system():
    idle,kernel,user=(ctypes.c_ulonglong() for _ in range(3))
    if not ctypes.windll.kernel32.GetSystemTimes(ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user)):
        raise ctypes.WinError()
    mem=(ctypes.c_ulonglong*8)()
    mem[0]=ctypes.sizeof(mem)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(mem)):
        raise ctypes.WinError()
    return kernel.value+user.value,idle.value,round(mem[1]/2**30,2),round((mem[1]-mem[2])/2**30,2)


def environment():
    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as key:
        cpu=winreg.QueryValueEx(key,"ProcessorNameString")[0].strip()
    with connect() as db, db.cursor() as c:
        c.execute("""SELECT VERSION(),@@innodb_buffer_pool_size,@@max_connections,@@slow_query_log,
                     @@long_query_time,@@log_bin,@@binlog_format""")
        version,buffer,limit,slow,threshold,binlog,fmt=c.fetchone()
    return dict(os=platform.platform(),cpu=cpu,prosesor_logis=os.cpu_count(),ram_GiB=system()[2],
                mysql=version,buffer_MiB=buffer//2**20,max_connections=limit,
                slow_query_log=slow,long_query_time=threshold,log_bin=binlog,binlog_format=fmt)


@contextmanager
def monitor(folder):
    samples=[]
    stop=threading.Event()
    errors=[]
    def watch():
        try:
            with connect() as db, db.cursor() as c:
                last,old_idle,_,_=system()
                while True:
                    c.execute("SHOW GLOBAL STATUS WHERE Variable_name IN %s",(STATUS,))
                    state={k:int(v) for k,v in c.fetchall()}
                    total,idle,_,ram=system()
                    cpu=round(100*(1-(idle-old_idle)/max(total-last,1)),2) if samples else ""
                    last,old_idle=total,idle
                    samples.append(dict(waktu=time.strftime("%Y-%m-%d %H:%M:%S"),cpu_persen=cpu,
                                        ram_terpakai_GiB=ram,**state))
                    if stop.wait(2):
                        break
        except BaseException as exc:
            errors.append(exc)
    thread=threading.Thread(target=watch)
    thread.start()
    try:
        yield samples
    finally:
        stop.set()
        thread.join()
        if errors:
            raise errors[0]
        csvfile(folder/"monitor.csv",samples)


def metrics(rows, users, label):
    selected=[r for r in rows if label=="Semua" or r["label"]==label]
    if not selected:
        return None
    lat=sorted(int(r["elapsed"]) for r in selected)
    quantile=lambda p:lat[math.ceil(len(lat)*p)-1]
    errors=sum(str(r["success"]).lower()!="true" for r in selected)
    start=min(int(r["timeStamp"]) for r in rows)
    end=max(int(r["timeStamp"])+int(r["elapsed"]) for r in rows)
    return dict(pengguna=users,skenario=label,permintaan=len(lat),gagal=errors,
                rata_ms=round(statistics.mean(lat),2),median_ms=statistics.median(lat),
                p95_ms=quantile(.95),p99_ms=quantile(.99),
                sukses_per_detik=round((len(lat)-errors)*1000/max(end-start,1),3),
                error_persen=round(100*errors/len(lat),4))


def summary(folder,users,rows,before,after,samples):
    raw=[r for r in rows if r["label"] in LABELS]
    if not raw:
        raise ValueError("Tidak ada sampel HTTP yang dikenali.")
    results=[metrics(raw,users,l) for l in ["Semua",*LABELS]]
    csvfile(folder/"ringkasan.csv",[r for r in results if r])
    good=sum(r["label"]=="Resep" and str(r["success"]).lower()=="true" and str(r["responseCode"])=="201" for r in raw)
    checks=reconcile(before,after,good)
    csvfile(folder/"stok.csv",[checks])
    total=results[0]
    total.update(puncak_koneksi=max(s["Threads_connected"] for s in samples),
                 max_used_connections=max(s["Max_used_connections"] for s in samples),
                 tunggu_kunci=samples[-1]["Innodb_row_lock_waits"]-samples[0]["Innodb_row_lock_waits"],
                 kueri_lambat=samples[-1]["Slow_queries"]-samples[0]["Slow_queries"],
                 cpu_rata=round(statistics.mean([s["cpu_persen"] for s in samples[1:]] or [0]),1),
                 ram_puncak_GiB=max(s["ram_terpakai_GiB"] for s in samples))
    total.update(checks)
    total["lulus"]=bool(all(results) and checks["konsisten"] and good>0 and total["p95_ms"]<2000 and total["error_persen"]<1)
    return total


def chart(path,rows,title):
    limit=max(2500,max(r["p95_ms"] for r in rows)*1.2)
    y=lambda v:295-225*v/limit
    fig=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 365">',
         '<rect width="760" height="365" fill="#fff"/>',
         '<g font-family="Segoe UI,Arial,sans-serif" font-size="15" fill="#123f48">',
         f'<text x="32" y="34" font-size="21" font-weight="bold">{title} · p95 HTTP (ms)</text>',
         f'<path d="M45 {y(2000)} H727" stroke="#b65b27" stroke-dasharray="5 6"/>',
         f'<text x="44" y="{y(2000)-8}" fill="#b65b27">2.000 ms</text>',
         '<path d="M45 295 H727" stroke="#778c92"/>']
    for i,row in enumerate(rows):
        x=143+(i+.5)*578/len(rows)
        val=row["p95_ms"]
        fig.extend([f'<rect x="{x-22}" y="{y(val)}" width="44" height="{295-y(val)}" fill="#087581"/>',
                    f'<text x="{x}" y="{y(val)-7}" text-anchor="middle">{val}</text>',
                    f'<text x="{x}" y="318" text-anchor="middle">{row["pengguna"]}</text>'])
    fig.append('<text x="380" y="349" text-anchor="middle">Pengguna bersamaan</text></g></svg>')
    path.write_text("\n".join(fig),encoding="utf-8")
