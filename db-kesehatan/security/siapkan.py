"""Pasang konfigurasi latihan satu kali sesudah generator selesai."""
import json
import os
from pathlib import Path

import pymysql
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dotenv import dotenv_values

HERE = Path(__file__).resolve().parent
LOCAL = Path(os.getenv("KLINIK_CONFIG", HERE.parent)).resolve()
CONFIG = dotenv_values(LOCAL / "database/.env", interpolate=False)
APP = (LOCAL if os.getenv("KLINIK_CONFIG") else HERE.parents[1]) / ".env"
AKSES = LOCAL / "security/.akses.json"


def connect(user=None, password=None):
    if CONFIG.get("DB_NAME") != "db_kesehatan" or CONFIG.get("DB_HOST") not in ("localhost", "127.0.0.1"):
        raise SystemExit("Gunakan database latihan lokal db_kesehatan.")
    return pymysql.connect(host=CONFIG["DB_HOST"], port=int(CONFIG["DB_PORT"]),
                           database=CONFIG["DB_NAME"], user=user or CONFIG["DB_USER"],
                           password=CONFIG["DB_PASSWORD"] if password is None else password, charset="utf8mb4")


def statements(path):
    delimiter, lines = ";", []
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if not line.strip() or line.lstrip().startswith("--"):
            continue
        if line.startswith("DELIMITER "):
            delimiter = line.split()[1]
            continue
        lines.append(line)
        if line.rstrip().endswith(delimiter):
            yield "\n".join(lines).rstrip()[:-len(delimiter)]
            lines.clear()
    if lines:
        raise ValueError(f"Pernyataan tidak lengkap di {path.name}")


def install():
    if APP.exists() or AKSES.exists():
        raise SystemExit("Konfigurasi sudah ada. Tidak ada sandi yang ditimpa.")
    key = bytes.fromhex(CONFIG.get("PHONE_KEY_HEX", ""))
    if len(key) != 32:
        raise SystemExit("Gunakan kunci yang sama dengan generator.")
    AKSES.parent.mkdir(parents=True, exist_ok=True)
    passwords = {}
    with connect() as db, db.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM kunjungan")
        if cur.fetchone()[0] < 1_000_000:
            raise SystemExit("Isi data latihan lebih dahulu.")
        cur.execute("SELECT telepon FROM pasien WHERE telepon IS NOT NULL LIMIT 1")
        phone = cur.fetchone()[0]
        AESGCM(key).decrypt(phone[:12], phone[12:], None)
        cur.execute("""SELECT COUNT(*) FROM mysql.user WHERE user IN
          ('app_klinik','usr_admin','usr_operator','usr_manajer','role_admin','role_operator','role_manajer')""")
        if cur.fetchone()[0]:
            raise SystemExit("Sudah ada akun atau role klinik. Tidak ada akun yang dihapus.")
        cur.execute("SHOW INDEX FROM kunjungan WHERE Key_name='idx_status_tanggal_biaya'")
        scripts = [] if cur.fetchall() else [HERE.parent/"database/indeks-status.sql"]
        for path in scripts + [HERE/"rbac.sql", HERE/"views.sql", HERE/"audit.sql"]:
            for stmt in statements(path):
                cur.execute(stmt)
                if stmt.startswith("CREATE USER"):
                    user, _, pwd, *_ = cur.fetchone()
                    passwords[user] = pwd
                    AKSES.write_text(json.dumps(passwords), encoding="utf-8")
            print(path.name, "OK")
    values = {k:CONFIG[k] for k in ("DB_HOST","DB_PORT","DB_NAME")}
    values.update(DB_USER="app_klinik", DB_PASSWORD=passwords["app_klinik"],
                  PHONE_ENCRYPTION_KEY=key.hex(), PORT="3000")
    with APP.open("x", encoding="utf-8") as file:
        for name,value in values.items():
            # dotenv menerima tiga macam kutipan. Jangan ubah simbol dalam sandi acak MySQL.
            quote = next(q for q in ("'",chr(96),'"') if q not in value)
            file.write(f"{name}={quote}{value}{quote}\n")
    print("Konfigurasi lokal dibuat. Simpan .env dan .akses.json di luar Git.")


if __name__ == "__main__":
    install()
