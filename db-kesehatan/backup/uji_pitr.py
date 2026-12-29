"""Uji PITR pada dua server MySQL khusus latihan yang terpisah. Lihat recovery.md."""

import argparse
import hashlib
import json
import secrets
import subprocess
from datetime import datetime
from pathlib import Path
from time import perf_counter

TABEL = ("users", "pasien", "dokter", "obat", "kunjungan", "resep", "audit_log")
HITUNG = " UNION ALL ".join(f"SELECT '{t}', COUNT(*) FROM {t}" for t in TABEL)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lab", type=Path, required=True, help="client.cnf untuk salinan data uji")
    parser.add_argument("--restore", type=Path, required=True, help="client.cnf untuk server kosong")
    parser.add_argument("--bin", type=Path, default=Path("C:/laragon/bin/mysql/mysql-8.0.30-winx64/bin"))
    parser.add_argument("--arsip", type=Path, default=Path.home() / "backup-klinik" / "latihan")
    args = parser.parse_args()
    lab, tujuan = args.lab.resolve(strict=True), args.restore.resolve(strict=True)
    arsip = args.arsip.resolve() / datetime.now().strftime("%Y%m%d-%H%M%S-%f")

    def mysql(config, *options, **kwargs):
        return subprocess.run([args.bin / "mysql.exe", f"--defaults-file={config}", "--batch",
                               "--raw", "--skip-column-names", *options], check=True, **kwargs)

    def query(config, sql):
        return mysql(config, "-e", sql, stdout=subprocess.PIPE).stdout.decode().strip()

    def backup(mode):
        subprocess.run(["powershell.exe", "-NoProfile", "-File", Path(__file__).with_name("backup.ps1"),
                        "-Config", lab, "-Tujuan", arsip, "-Bin", args.bin, "-Mode", mode], check=True)

    def verifikasi(config):
        sql = "USE db_kesehatan; " + HITUNG + "; CHECKSUM TABLE " + ", ".join(TABEL)
        hasil = query(config, sql).splitlines()
        hitung = dict(baris.split("\t") for baris in hasil[:len(TABEL)])
        checksum = dict(baris.split("\t") for baris in hasil[len(TABEL):])
        print("Tabel             COUNT(*)    CHECKSUM TABLE")
        for tabel in TABEL:
            nilai = checksum["db_kesehatan." + tabel]
            if not nilai.isdigit():
                raise RuntimeError(f"Checksum {tabel} tidak tersedia.")
            print(f"{tabel:12} {hitung[tabel]:>13} {nilai:>17}")
        return hitung, checksum

    server = query(lab, "SELECT @@server_uuid")
    if server == query(tujuan, "SELECT @@server_uuid"):
        raise SystemExit("Server lab dan tujuan harus berbeda.")
    if query(tujuan, "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='db_kesehatan'") != "0":
        raise SystemExit("Server tujuan sudah berisi db_kesehatan. Gunakan server uji kosong.")
    jumlah = int(query(lab, "SELECT COUNT(*) FROM db_kesehatan.kunjungan"))
    if jumlah < 1_000_000:
        raise SystemExit("Siapkan minimal satu juta kunjungan di server lab.")

    print(f"Full backup | kunjungan awal = {jumlah}", flush=True)
    backup("Full")
    folder, = (arsip / server).glob("full-*")
    info = json.loads((folder / "info.json").read_text(encoding="utf-8-sig"))
    dump = folder / "full.sql"
    with dump.open("rb") as handle:
        if hashlib.file_digest(handle, "sha256").hexdigest() != info["sha256"].lower():
            raise RuntimeError("SHA-256 dump berbeda.")
    print("SHA-256 full.sql cocok.", flush=True)
    # Tutup log pertama agar pengujian juga mencakup perpindahan file binlog.
    backup("Binlog")
    nomor = "PITR-" + secrets.token_hex(8)
    penanda = f"SELECT COUNT(*) FROM db_kesehatan.kunjungan WHERE no_kunjungan='{nomor}'"
    tambah = f"""USE db_kesehatan;
        INSERT INTO kunjungan (no_kunjungan, pasien_id, dokter_id, petugas_id, tanggal, jenis, biaya, status)
        SELECT '{nomor}', pasien_id, dokter_id, petugas_id, NOW(), jenis, biaya, 'terdaftar'
        FROM kunjungan ORDER BY id LIMIT 1;
        SELECT LAST_INSERT_ID(), NOW(6);"""
    id_baru, waktu = query(lab, tambah).split("\t")
    if not id_baru.isdigit() or query(lab, penanda) != "1":
        raise RuntimeError("Baris simulasi tidak ditemukan.")
    print(f"INSERT {nomor} | id {id_baru} | {waktu}")
    print("Sebelum simulasi")
    sebelum = verifikasi(lab)
    status = "SHOW MASTER STATUS" if query(lab, "SELECT VERSION()").startswith("8.0.") else "SHOW BINARY LOG STATUS"
    akhir, posisi = query(lab, status).split("\t")[:2]
    # Hanya hapus baris yang baru dibuat sendiri, dengan kedua kunci unik.
    hapus = f"DELETE FROM db_kesehatan.kunjungan WHERE id={id_baru} AND no_kunjungan='{nomor}'"
    n, waktu = query(lab, hapus + "; SELECT ROW_COUNT(), NOW(6)").split("\t")
    if n != "1" or query(lab, penanda) != "0":
        raise RuntimeError("Simulasi penghapusan gagal.")
    print(f"{hapus}\n{waktu} | {n} baris terhapus | batas {akhir} posisi {posisi}", flush=True)
    mulai = perf_counter()
    backup("Binlog")

    def muat(path):
        with path.open("rb") as handle:
            mysql(tujuan, "--binary-mode", stdin=handle)

    t0 = perf_counter()
    muat(dump)
    print(f"Restore full.sql = {perf_counter() - t0:.3f} detik", flush=True)
    if query(tujuan, penanda) != "0":
        raise RuntimeError("Baris penanda sudah ada di full backup.")
    nama, awal = info["file"].rsplit(".", 1)
    prefix, akhir_log = akhir.rsplit(".", 1)
    if nama != prefix or int(akhir_log) < int(awal):
        raise RuntimeError("Urutan binlog tidak valid.")
    logs = [folder / f"{nama}.{i:06d}" for i in range(int(awal), int(akhir_log) + 1)]
    t0 = perf_counter()
    replay = folder / "replay.sql"
    print(f"mysqlbinlog --start-position={info['posisi']} --stop-position={posisi} " +
          " ".join(log.name for log in logs), flush=True)
    subprocess.run([args.bin / "mysqlbinlog.exe", "--no-defaults", "--verify-binlog-checksum",
                    "--skip-gtids", "--database=db_kesehatan", f"--start-position={info['posisi']}",
                    f"--stop-position={posisi}", f"--result-file={replay}", *logs], check=True)
    muat(replay)
    print(f"Replay = {perf_counter() - t0:.3f} detik")
    print("Setelah PITR")
    sesudah = verifikasi(tujuan)
    if sebelum != sesudah or query(tujuan, penanda) != "1":
        raise RuntimeError("Data sebelum insiden dan setelah pemulihan berbeda.")
    print(f"7 tabel cocok | {nomor} kembali | 0 transaksi sah hilang")
    print(f"RTO termasuk arsip log dan verifikasi = {perf_counter() - mulai:.3f} detik")


if __name__ == "__main__":
    main()
