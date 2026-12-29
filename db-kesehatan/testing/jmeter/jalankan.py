"""Jalankan Apache JMeter non-GUI terhadap API Klinik pada loopback."""
import argparse
import csv
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
import xml.etree.ElementTree as XML
from metrik import (CONFIG, LABELS, chart, csvfile, dataset, environment, inventory, monitor, summary)

ROOT=Path(__file__).resolve().parent
PLAN=ROOT/"rencana.jmx"
RAMP=10
SECONDS=120


def validate():
    tree=XML.parse(PLAN)
    assert len(tree.findall(".//TransactionController"))==4
    assert len(tree.findall(".//JSR223Assertion"))==7
    assert len(tree.findall(".//JSONPostProcessor"))==1
    assert len(tree.findall(".//CSVDataSet"))==1
    requests=tree.findall(".//HTTPSamplerProxy")
    assert [r.get("testname") for r in requests]==LABELS+["Logout"]
    for request in requests:
        assert request.find("./stringProp[@name='HTTPSampler.domain']").text=="127.0.0.1"
        assert request.find("./boolProp[@name='HTTPSampler.follow_redirects']").text=="false"
    print("XML valid. 4 pengendali transaksi, 7 permintaan dan 7 pemeriksaan respons.")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--jmeter",default=shutil.which("jmeter.bat"),help="Lokasi bin/jmeter.bat")
    p.add_argument("--port",type=int,default=3000)
    p.add_argument("--cek",action="store_true",help="Hanya periksa struktur dan buat CSV dari MySQL.")
    p.add_argument("--data-latihan",action="store_true",help="Simpan resep simulasi pada salinan latihan.")
    p.add_argument("--threads",nargs="+",default=[1,2,4,8,16],type=int)
    a=p.parse_args()
    if not a.cek and (not a.data_latihan or not a.jmeter or not Path(a.jmeter).is_file()):
        p.error("Gunakan --data-latihan dan --jmeter dengan lokasi jmeter.bat.")
    if a.threads!=sorted(set(a.threads)) or min(a.threads)<1 or max(a.threads)>32:
        p.error("Gunakan tingkat 1 sampai 32, dari kecil ke besar.")
    if not 1 <= a.port <= 65535:
        p.error("Nomor port tidak valid.")
    validate()
    out=ROOT/"hasil-lokal"/time.strftime("%Y%m%d-%H%M%S")
    out.mkdir(exist_ok=False,parents=True)
    print(out)
    if a.cek:
        print(len(dataset(out)),"baris CSV. JMeter belum dijalankan.")
        return
    binary=str(Path(a.jmeter).resolve())
    env={**os.environ,"KLINIK_PASSWORD_JSON":json.dumps(CONFIG["SEED_PASSWORD"])}
    spec=environment()
    spec["pool"]=20
    spec["disk"]=subprocess.run(["powershell.exe","-NoProfile","-Command",
        "Get-PhysicalDisk | Select-Object MediaType,Size | ConvertTo-Json -Compress"],
        capture_output=True,text=True,timeout=45).stdout.strip() or "Isi tipe disk secara manual"
    (out/"lingkungan.json").write_text(json.dumps(spec,indent=2))
    with (out/"versi.txt").open("w") as f:
        subprocess.run([binary,"-v"],cwd=out,stdout=f,stderr=subprocess.STDOUT,check=True)
    recap=[]
    for users in a.threads:
        directory=out/f"{users:02d}-pengguna"
        directory.mkdir()
        count=len(dataset(directory))
        if count<users*25:
            raise SystemExit("Antrean terlalu pendek untuk tahap berikut. Pulihkan data latihan.")
        cmd=[binary,"-n","-t",str(PLAN),"-l","hasil.jtl","-e","-o","dashboard",
             "-j","jmeter.log",f"-Jthreads={users}",f"-Jramp={RAMP}",f"-Jdurasi={RAMP+SECONDS}",
             f"-Jport={a.port}","-Jcsv="+str(directory/"kunjungan.csv"),"-Jjmeter.save.saveservice.output_format=csv",
             "-Jjmeter.save.saveservice.timestamp_format=ms","-Jjmeter.save.saveservice.print_field_names=true",
             "-Jjmeter.save.saveservice.samplerData=false","-Jjmeter.save.saveservice.requestHeaders=false",
             "-Jjmeter.save.saveservice.response_data=false","-Jjmeter.save.saveservice.responseHeaders=false"]
        (directory/"perintah.txt").write_text(subprocess.list2cmdline(cmd),encoding="utf-8")
        before=inventory()
        with monitor(directory) as samples, (directory/"konsol.txt").open("w") as log:
            subprocess.run(cmd,env=env,cwd=directory,stdout=log,stderr=subprocess.STDOUT,check=True)
        after=inventory()
        with (directory/"hasil.jtl").open(encoding="utf-8-sig") as f:
            rows=list(csv.DictReader(f))
        result=summary(directory,users,rows,before,after,samples)
        http=[r for r in rows if r["label"] in LABELS+["Logout"]]
        runtime=max(int(r["timeStamp"])+int(r["elapsed"]) for r in http)-min(int(r["timeStamp"]) for r in http)
        result["rentang_sampel_detik"]=runtime/1000
        result["lulus"] &= runtime >= SECONDS*1000 and sum(r["label"]=="Login" for r in http)<count
        print(result,flush=True)
        recap.append(result)
        csvfile(out/"tahap.csv",recap)
        chart(out/"p95.svg",recap,"Apache JMeter")
        if not result["lulus"] and (users>1 or result["error_persen"]>=1 or not result["konsisten"]
                                    or runtime<SECONDS*1000 or result["sukses_201"]<1):
            print("Tahap gagal. Periksa penyebab sebelum menaikkan beban.")
            break
    passed=[r["pengguna"] for r in recap if r["lulus"]]
    print("Pengguna terbanyak yang lulus di antara tahap terukur:", max(passed) if passed else "belum ada")


if __name__=="__main__":
    main()
