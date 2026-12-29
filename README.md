# Sistem Informasi Klinik · Kelompok 5

Aplikasi menggunakan Node.js, Express, MySQL 8 dan antarmuka HTML/JavaScript pada satu alamat lokal. Seluruh data latihan dibuat dengan generator Python. [Repositori tim](https://github.com/karismaroufun-six/tubes-sistem-basis-data)

## Instalasi Windows

Gunakan [Node.js 24 LTS](https://nodejs.org/docs/latest-v24.x/api/crypto.html) minimal 24.7 untuk Argon2id, npm, Python 3.12 dan satu instance **MySQL 8.0.30 khusus latihan**. Siapkan database kosong dengan nama `db_kesehatan`. Gunakan akun penyiapan MySQL lokal yang boleh membuat tabel, indeks, role, pengguna, view dan trigger serta mengatur hak akses. Aplikasi memakai akun terbatas sendiri.

### 1. Pasang paket

Jalankan PowerShell dari akar repo, yaitu folder yang berisi README ini.

```powershell
Set-Location .\db-kesehatan
npm.cmd --prefix .\backend ci
npm.cmd --prefix .\backend test
$python = "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe"
if (!(Test-Path .\database\.venv\Scripts\python.exe)) { & $python -m venv .\database\.venv }
$py = ".\database\.venv\Scripts\python.exe"
& $py -m pip install -r .\database\requirements.txt
if (!(Test-Path .\database\.env)) { Copy-Item .\database\.env.example .\database\.env }
```

### 2. Siapkan MySQL

1. Jika data satu juta kunjungan sudah tersedia, pertahankan kunci dan sandi generator yang sesuai. Lewati pembuatan skema dan pengisian ulang. Bila belum ada data, jalankan [schema.sql](db-kesehatan/database/schema.sql) melalui MySQL Workbench atau HeidiSQL pada instance kosong.
2. Isi `database/.env`. Masukkan `DB_HOST=127.0.0.1`, port, nama database serta akun penyiapan. Tentukan `SEED_PASSWORD` khusus latihan sepanjang 12–256 karakter. Buat `PHONE_KEY_HEX` sekali dengan `& $py -c "import secrets; print(secrets.token_hex(32))"`. Simpan kunci dan sandi secara terpisah dari Git.
3. Jalankan generator hanya pada tabel kosong, sebelum trigger dipasang. Tunggu sampai COMMIT berhasil.

```powershell
& $py .\database\generator.py
```

### 3. Pasang kontrol akses lalu jalankan

Jalankan `siapkan.py` sekali pada instance latihan baru. Skrip memeriksa jumlah kunjungan dan kunci, lalu membuat indeks tambahan, akun, role, view, dan trigger. Skrip menghasilkan `.env` di akar repo dan `security/.akses.json`. Contoh konfigurasi aplikasi ada di [.env.example](.env.example). Jika akun atau konfigurasi tersebut sudah ada, installer berhenti untuk melindungi data lama. Gunakan instalasi yang sudah disiapkan atau instance kosong lain bila perlu.

```powershell
& $py .\security\siapkan.py
& $py .\security\uji_akses.py
npm.cmd --prefix .\backend start
```

Buka **http://127.0.0.1:3000/**. Sandi akun contoh sama dengan `SEED_PASSWORD` pada waktu generator dijalankan. Jalankan satu proses Node karena token disimpan di memori. Untuk penggunaan berikutnya cukup nyalakan MySQL dan jalankan `npm.cmd --prefix .\db-kesehatan\backend start` dari akar repo.

| Pengguna | Akses aplikasi |
| --- | --- |
| admin01 | Pasien, obat, kunjungan, resep, laporan dan dasbor |
| operator03 | Daftar pasien, ubah kontak dan penjamin, lihat obat, kunjungan, resep dan dasbor |
| manajer02 | Dasbor, kunjungan dengan identitas tersamar dan laporan |

### 4. Uji integrasi

Di terminal kedua dari `db-kesehatan`, gunakan salinan data latihan yang boleh berubah. Uji API menyelesaikan satu kunjungan, mengurangi stok dan meninggalkan jejak audit. Pengujian JMeter resmi memerlukan program JMeter terpasang.

```powershell
$py = ".\database\.venv\Scripts\python.exe"
& $py .\testing\uji_api.py --data-latihan
& $py .\testing\jmeter\jalankan.py --cek
```

## Modul dan bukti

| Penanggung jawab | Berkas |
| --- | --- |
| Karisma | [ERD dan desain](db-kesehatan/docs/basis-data.md) · [Generator](db-kesehatan/database/README.md) · [Hasil indeks dan PITR](db-kesehatan/docs/hasil-uji.md) · [Backup](db-kesehatan/backup/recovery.md) |
| Aulia | [Antarmuka](db-kesehatan/frontend/README.md) · [Arsitektur](db-kesehatan/docs/arsitektur.png) |
| Hastby | [API](db-kesehatan/docs/api.md) · [Uji beban dan JMeter](db-kesehatan/testing/README.md) |
| Aditya | [Autentikasi, role, CIA dan audit](db-kesehatan/security/README.md) · [Uji akses](db-kesehatan/security/uji_akses.py) |
| Kelompok | [Hasil integrasi dan lampiran](db-kesehatan/docs/integrasi.md) |

Jangan commit `.env`, `.akses.json`, salinan dump penuh, kata sandi, CSV sumber uji atau token. Gunakan data fiktif dan jalankan uji beban hanya di server milik tim.
