"""Generator data uji MySQL 8.x untuk db_kesehatan. Jalankan sesudah schema.sql."""

import os
import random
from datetime import date, datetime, time, timedelta
from itertools import islice
from pathlib import Path
from time import perf_counter

import pymysql
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.argon2 import Argon2id
from dotenv import load_dotenv
from faker import Faker

TARGET = {
    "users": 3_000, "pasien": 10_000, "dokter": 10_000, "obat": 10_000,
    "kunjungan": 1_000_000, "resep": 10_000, "audit_log": 5_000,
}
BATCH = 2_000
DAYS = 8 * 365
SEED = 5
KOTA = ("Surabaya", "Surabaya", "Surabaya", "Sidoarjo", "Gresik", "Malang", "Mojokerto")
LAYANAN = ("Umum", "Umum", "Umum", "Anak", "Penyakit Dalam", "Saraf", "Kulit", "Jantung", "THT")
KASUS = (
    ("Kontrol berkala", "Z09", "Kontrol lanjutan"),
    ("Pemeriksaan rutin", "Z00", "Pemeriksaan umum"),
    ("Demam", "R50", "Demam"),
    ("Sakit kepala", "R51", "Nyeri kepala"),
    ("Batuk", "R05", "Batuk"),
    ("Nyeri perut", "R10", "Nyeri perut"),
)
# Katalog dan petunjuk resep fiktif, hanya untuk simulasi.
KATALOG = (
    ("Nuvora", "Analgesik", "tablet"), ("Veluna", "Vitamin", "kapsul"),
    ("Arvena", "Antibiotik", "kapsul"), ("Orliva", "Antasida", "botol"),
    ("Selura", "Antihistamin", "tablet"), ("Virela", "Analgesik", "tablet"),
    ("Mavira", "Vitamin", "botol"), ("Renora", "Antiseptik", "botol"),
)


def insert_batches(cur, table, columns, rows):
    # Nama tabel dan kolom berasal dari konstanta internal. Nilai dikirim melalui parameter.
    placeholders = ", ".join(["%s"] * len(columns.split(",")))
    sql = f"INSERT INTO {table} ({columns}) VALUES ({placeholders})"
    rows = iter(rows)
    count = 0
    started = perf_counter()
    while batch := list(islice(rows, BATCH)):
        cur.executemany(sql, batch)
        count += len(batch)
        if count % 100_000 == 0:
            print(f"  {table} {count:,}/{TARGET[table]:,}", flush=True)
    if count != TARGET[table]:
        raise RuntimeError(f"Generator {table} menghasilkan {count:,} baris.")
    print(f"{table:12} {count:>10,} baris  {perf_counter() - started:7.2f} detik", flush=True)


def encrypt_phone(cipher, number):
    # Format kedua kolom telepon: nonce 12 byte | ciphertext | tag 16 byte.
    nonce = os.urandom(12)
    return nonce + cipher.encrypt(nonce, number.encode("ascii"), None)


def users(fake, password, operators, start):
    for i in range(1, TARGET["users"] + 1):
        role = "admin" if i % 100 == 1 else "manajer" if i % 20 == 2 else "operator"
        if role == "operator":
            operators.append(i)
        kdf = Argon2id(salt=os.urandom(16), length=32, iterations=2, lanes=1, memory_cost=19456)
        yield i, f"{role}{i:02d}", fake.name()[:100], kdf.derive_phc_encoded(password), role, start
        if i % 500 == 0:
            print(f"  Hash akun {i:,}/{TARGET['users']:,}", flush=True)


def patients(fake, rng, cipher, start):
    for i in range(1, TARGET["pasien"] + 1):
        sex = rng.choice("LP")
        name = fake.name_male() if sex == "L" else fake.name_female()
        registered = start.date() - timedelta(days=rng.randrange(1, 1826))
        born = registered - timedelta(days=int(rng.triangular(365, 75 * 365, 28 * 365)))
        yield (i, f"RM-{i:07d}", name[:100], sex, born,
               rng.choice(("A", "A", "B", "B", "O", "O", "O", "AB", None)),
               fake.street_address()[:150], rng.choice(KOTA),
               encrypt_phone(cipher, f"0810{i:08d}"),
               rng.choice(("Umum", "BPJS", "BPJS", "BPJS", "Asuransi")), registered)


def doctors(fake, rng, cipher, start, fees):
    for i in range(1, TARGET["dokter"] + 1):
        field = rng.choice(LAYANAN)
        fees[i] = rng.randrange(6, 13) * 10_000 if field == "Umum" else rng.randrange(15, 41) * 10_000
        yield (i, f"STR-{i:07d}", fake.name()[:100], field,
               encrypt_phone(cipher, f"0820{i:08d}"), fees[i],
               start.date() - timedelta(days=rng.randrange(1, 3651)))


def medicines(rng, today, prices, stocks):
    for i in range(1, TARGET["obat"] + 1):
        brand, category, unit = rng.choice(KATALOG)
        prices[i] = rng.randrange(3, 121) * 500
        stocks[i] = rng.randint(50, 500)
        yield (i, f"OBT-{i:06d}", f"{brand} Seri {rng.randint(1, 25)}", category,
               f"Farmasi Nusantara {rng.randint(1, 15)}", f"B-{i:06d}",
               unit, prices[i], stocks[i], today + timedelta(days=rng.randint(30, 1095)))


def visits(rng, start, operators, fees, rx_visits):
    for i in range(1, TARGET["kunjungan"] + 1):
        # Pasien berulang dan dokter populer lebih sering dipilih.
        patient = rng.randint(1, TARGET["pasien"] // 4 if rng.random() < 0.3 else TARGET["pasien"])
        doctor = rng.randint(1, TARGET["dokter"] // 5 if rng.random() < 0.45 else TARGET["dokter"])
        chance = rng.random()
        kind = "Rawat Jalan" if chance < 0.72 else "IGD" if chance < 0.9 else "Rawat Inap"
        hour = rng.randrange(24) if kind == "IGD" else rng.choice((8, 9, 9, 10, 10, 11, 13, 14, 15, 17))
        # Urutan ID mengikuti hari. Tujuh hari terakhir juga memuat antrean aktif.
        day = (i - 1) * DAYS // TARGET["kunjungan"]
        stamp = start + timedelta(days=day, hours=hour, seconds=rng.randrange(3600))
        status = "batal" if rng.random() < 0.04 else "selesai"
        if i in rx_visits or (day >= DAYS - 7 and rng.random() < 0.6):
            status = "terdaftar"
        complaint, icd, diagnosis = rng.choice(KASUS)
        if status != "selesai" and i not in rx_visits:
            icd = diagnosis = None
        yield (i, f"KJ-{i:07d}", patient, doctor, rng.choice(operators), stamp, kind,
               complaint, icd, diagnosis, fees[doctor], status)


def prescriptions(rng, rx_visits, prices, stocks):
    for visit in sorted(rx_visits):
        # Dua batch berbeda per kunjungan. Stok di memori dicocokkan lagi setelah UPDATE.
        for drug in rng.sample(range(1, TARGET["obat"] + 1), 2):
            qty = rng.choice((1, 2, 3, 3, 5, 10))
            if stocks[drug] < qty:
                raise RuntimeError(f"Stok simulasi obat {drug} tidak cukup.")
            stocks[drug] -= qty
            yield (visit, drug, qty, f"Dosis uji {rng.choice('ABC')}",
                   f"Petunjuk uji {rng.randint(1, 4)}", rng.choice((1, 3, 3, 5, 7)), prices[drug])


def finish_prescriptions(cur):
    cur.execute("""
        UPDATE obat o
        JOIN (SELECT obat_id, SUM(jumlah) qty FROM resep GROUP BY obat_id) r
          ON o.id = r.obat_id
        SET o.stok = o.stok - r.qty
    """)
    # Pertahankan dua desimal di JSON saat dump SQL dibaca kembali oleh MySQL.
    cur.execute("""
        INSERT INTO audit_log (user_id, waktu, aksi, nama_tabel, record_id, perubahan)
        SELECT k.petugas_id, k.tanggal + INTERVAL 15 MINUTE, 'UPDATE', 'kunjungan', k.id,
               JSON_OBJECT('status_lama', k.status, 'status_baru', 'selesai',
                           'jumlah_item', r.item, 'nilai_obat', CAST(r.nilai AS CHAR))
        FROM (SELECT kunjungan_id, COUNT(*) item, SUM(jumlah * harga_satuan) nilai
              FROM resep GROUP BY kunjungan_id) r
        JOIN kunjungan k ON k.id = r.kunjungan_id
        WHERE k.status = 'terdaftar'
    """)
    cur.execute("""
        UPDATE kunjungan k JOIN audit_log a ON a.record_id = k.id AND a.nama_tabel = 'kunjungan'
        SET k.status = 'selesai' WHERE k.status = 'terdaftar'
    """)
    if cur.rowcount != TARGET["audit_log"]:
        raise RuntimeError("Jumlah kunjungan yang diselesaikan tidak sesuai.")


def seed(cur, fake, rng, cipher, password):
    for table in TARGET:
        cur.execute(f"SELECT 1 FROM {table} LIMIT 1")
        if cur.fetchone():
            raise RuntimeError(f"Tabel {table} sudah berisi data. Gunakan skema kosong.")
    today = date.today()
    start = datetime.combine(today - timedelta(days=DAYS), time.min)
    operators, fees, prices, stocks = [], {}, {}, {}
    print("Membuat akun dan hash Argon2id. Proses ini dapat memakan beberapa menit.", flush=True)
    insert_batches(cur, "users", "id, username, nama, password_hash, peran, dibuat_pada",
                   users(fake, password, operators, start))
    insert_batches(cur, "pasien", "id, no_rm, nama, jenis_kelamin, tgl_lahir, gol_darah, "
                   "alamat, kota, telepon, penjamin, tgl_daftar", patients(fake, rng, cipher, start))
    insert_batches(cur, "dokter", "id, no_str, nama, spesialis, telepon, tarif, tgl_bergabung",
                   doctors(fake, rng, cipher, start, fees))
    insert_batches(cur, "obat", "id, kode, nama, golongan, produsen, no_batch, satuan, "
                   "harga, stok, tgl_kadaluarsa", medicines(rng, today, prices, stocks))
    rx_visits = set(rng.sample(range(1, TARGET["kunjungan"] + 1), TARGET["audit_log"]))
    insert_batches(cur, "kunjungan", "id, no_kunjungan, pasien_id, dokter_id, petugas_id, "
                   "tanggal, jenis, keluhan, kode_icd, diagnosa, biaya, status",
                   visits(rng, start, operators, fees, rx_visits))
    insert_batches(cur, "resep", "kunjungan_id, obat_id, jumlah, dosis, aturan_pakai, "
                   "lama_hari, harga_satuan", prescriptions(rng, rx_visits, prices, stocks))
    finish_prescriptions(cur)
    cur.execute("SELECT id, stok FROM obat")
    if dict(cur.fetchall()) != stocks:
        raise RuntimeError("Stok akhir berbeda dari perhitungan resep.")
    for table, expected in TARGET.items():
        cur.execute(f"SELECT COUNT(*) FROM {table}")
        actual = cur.fetchone()[0]
        if actual != expected:
            raise RuntimeError(f"Jumlah {table} salah, diperoleh {actual} dari target {expected}.")


def main():
    load_dotenv(Path(__file__).with_name(".env"), interpolate=False)
    key = bytes.fromhex(os.getenv("PHONE_KEY_HEX", ""))
    password = os.getenv("SEED_PASSWORD", "")
    if len(key) != 32 or len(password) < 12:
        raise ValueError("Isi PHONE_KEY_HEX (64 digit heksadesimal) dan SEED_PASSWORD (min. 12 karakter) di .env.")
    if not os.getenv("DB_USER"):
        raise ValueError("Isi DB_USER di .env dengan nama akun MySQL lokal.")
    cipher = AESGCM(key)
    fake = Faker("id_ID")
    fake.seed_instance(SEED)
    db = os.getenv("DB_NAME", "db_kesehatan")
    host = os.getenv("DB_HOST", "127.0.0.1")
    print(f"Tujuan {host} / {db}", flush=True)
    with pymysql.connect(host=host, port=int(os.getenv("DB_PORT", "3306")),
                         user=os.environ["DB_USER"], password=os.environ["DB_PASSWORD"],
                         database=db, charset="utf8mb4", binary_prefix=True, autocommit=False) as conn:
        start = perf_counter()
        with conn.cursor() as cur:
            cur.execute("SELECT VERSION(), @@SESSION.foreign_key_checks")
            version, checks = cur.fetchone()
            if not version.startswith("8.") or checks != 1:
                raise RuntimeError("Gunakan MySQL 8.x dengan foreign_key_checks aktif.")
            try:
                seed(cur, fake, random.Random(SEED), cipher, password.encode())
                conn.commit()
            except BaseException:
                conn.rollback()
                raise
            print(f"COMMIT berhasil. Total {sum(TARGET.values()):,} baris dalam {perf_counter()-start:.2f} detik.")
            # Perbarui statistik setelah commit agar ukuran tabel baru tidak memakai nilai lama.
            cur.execute("ANALYZE TABLE " + ", ".join(TARGET))
            cur.fetchall()
            cur.execute("SET SESSION information_schema_stats_expiry = 0")
            cur.execute("""
                SELECT TABLE_NAME, DATA_LENGTH, INDEX_LENGTH FROM information_schema.TABLES
                WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME
            """)
            print("Tabel             Baris       Data (byte)    Indeks (byte)")
            for name, size, idx in cur.fetchall():
                if name in TARGET:
                    print(f"{name:12} {TARGET[name]:>10,} {size:>17,} {idx:>16,}")


if __name__ == "__main__":
    try:
        main()
    except (KeyError, ValueError, RuntimeError, pymysql.MySQLError) as error:
        raise SystemExit(f"Generator dihentikan. {error}") from None
