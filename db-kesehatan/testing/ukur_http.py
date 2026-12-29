"""Pemeriksaan HTTP lokal tambahan. Hasilnya terpisah dari Apache JMeter."""
import argparse
import concurrent.futures
import datetime
import json
import queue
import random
import sys
import time
from pathlib import Path

import uji_api as api
sys.path.insert(0,str(Path(__file__).resolve().parent/"jmeter"))
from metrik import LABELS, chart, csvfile, dataset, environment, inventory, monitor, summary


def stage(directory, users, seconds):
    directory.mkdir()
    tasks=queue.Queue()
    for row in dataset(directory):
        tasks.put(row)
    samples=queue.SimpleQueue()
    before=inventory()
    def client():
        while time.monotonic()<end:
            try:
                row=tasks.get_nowait()
            except queue.Empty:
                break
            token=""
            try:
                for label in LABELS:
                    if time.monotonic()>=end:
                        break
                    time.sleep(random.uniform(.8,1.5))
                    stamp=time.time_ns()//1_000_000
                    start=time.perf_counter()
                    ok=False
                    code=201 if label=="Resep" else 200
                    try:
                        if label=="Login":
                            token=api.login(row["username"],"admin")
                        elif label=="Cari nomor":
                            result=api.call("GET","kunjungan?status=terdaftar&q="+row["nomor"]+"&size=10&page=1",token)
                            assert result["total"]==1 and result["rows"][0]["id"]==row["kunjungan"]
                        elif label in ("Filter layanan","Halaman selanjutnya"):
                            page=row["halaman"] if label=="Filter layanan" else row["berikut"]
                            result=api.call("GET","kunjungan",token,jenis=row["jenis"],size=10,page=page)
                            assert len(result["rows"])==10 and all(x["jenis"]==row["jenis"] for x in result["rows"])
                        elif label=="Laporan":
                            report=api.call("GET","laporan/bulanan",token,tahun=row["tahun"])
                            assert len(report)==12 and all(x["pendapatan"]>=0 and x["kunjungan"]>=0 for x in report)
                        else:
                            item=dict(obatId=row["obat"],jumlah=1,dosis="simulasi",aturanPakai="latihan",lamaHari=1)
                            payload=dict(kunjunganId=row["kunjungan"],items=[item])
                            response=api.call("POST","resep",token,payload,201)
                            assert response["ok"] and response["kunjunganId"]==row["kunjungan"] and response["total"]==row["harga"]
                        ok=True
                    except Exception as exc:
                        code=type(exc).__name__
                    elapsed=round(1000*(time.perf_counter()-start))
                    samples.put(dict(timeStamp=stamp,elapsed=elapsed,label=label,responseCode=code,success=ok))
                    if not ok:
                        break
            finally:
                if token:
                    api.call("POST","auth/logout",token)
    with monitor(directory) as system:
        end=time.monotonic()+seconds
        with concurrent.futures.ThreadPoolExecutor(users) as pool:
            jobs=[pool.submit(client) for _ in range(users)]
            for job in jobs:
                job.result()
    after=inventory()
    rows=[]
    while not samples.empty():
        rows.append(samples.get())
    csvfile(directory/"sampel-http.csv",rows)
    return summary(directory,users,rows,before,after,system)


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--data-latihan",action="store_true",required=True)
    p.add_argument("--port",type=int,default=3000)
    p.add_argument("--threads", type=int, nargs="+", choices=[1,2,4,8], default=[1,2,4,8])
    args=p.parse_args()
    api.BASE=f"http://127.0.0.1:{args.port}/api"
    out=Path(__file__).resolve().parent/"hasil-lokal"/datetime.datetime.now().strftime("python-%Y%m%d-%H%M%S")
    out.mkdir(parents=True)
    print("Lokasi sampel Python",out,flush=True)
    (out/"mesin.json").write_text(json.dumps(environment(),indent=2))
    recap=[]
    for users in sorted(set(args.threads)):
        data=stage(out/str(users),users,120)
        print(data,flush=True)
        recap.append(data)
        csvfile(out/"tahap.csv",recap)
        chart(out/"p95.svg",recap,"Diagnostik Python")
        if not data["konsisten"] or data["error_persen"]>=1 or users>=2 and not data["lulus"]:
            break
