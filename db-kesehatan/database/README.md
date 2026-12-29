# Data uji db_kesehatan

Untuk tugas besar Kelompok 5. Jalankan dari folder `db-kesehatan/database` menggunakan Python 3.12 dan MySQL 8.x dengan InnoDB. Gunakan MySQL 8.0.18 atau lebih baru jika ingin waktu aktual di EXPLAIN ANALYZE.

## 1. Siapkan database kosong

Jalankan `schema.sql` di HeidiSQL atau MySQL Workbench pada server MySQL lokal. Jika database Week 1 masih dipakai, pilih nama baru di perintah CREATE DATABASE dan USE pada `schema.sql`, di `DB_NAME` dalam `.env`, dan di USE pada `indexing.sql`.

Jalankan generator setelah membuat skema kosong dan sebelum memasang trigger dari `security/audit.sql`. Skrip audit menambah pengguna dan mencatat perubahan sehingga jumlah awal bisa berbeda. Generator memerlukan izin SELECT, INSERT, dan UPDATE pada tabel proyek. Jika salah satu tabel sudah berisi data, proses berhenti tanpa menghapus isinya.

## 2. Siapkan Python

Di CMD Windows, buka folder database dan jalankan langkah ini sekali.

```bat
cd /d "%USERPROFILE%\tubes-sistem-basis-data\db-kesehatan\database"
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
if not exist .env copy .env.example .env
```

Jika launcher `py` tidak menemukan Python 3.12, gunakan jalur instalasi Python untuk membuat lingkungan virtual.

```bat
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" -m venv .venv
```

| Paket | Kegunaan |
| --- | --- |
| Faker | Membuat nama dan alamat fiktif dengan lokal Indonesia. |
| PyMySQL | Mengirim data ke MySQL dalam batch, menjalankan transaksi, dan memeriksa hasil. |
| cryptography | Mengenkripsi telepon dengan AES-256-GCM dan membuat hash Argon2id dengan salt acak per akun. |
| python-dotenv | Membaca konfigurasi lokal dari file `.env`. |

## 3. Isi .env

Isi DB_HOST, DB_PORT, DB_NAME, DB_USER, dan DB_PASSWORD sesuai koneksi MySQL. Buat kunci telepon dengan perintah berikut, lalu salin hasilnya ke PHONE_KEY_HEX.

```bat
.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
```

Isi SEED_PASSWORD dengan kata sandi khusus simulasi sepanjang minimal 12 karakter. Semua akun fiktif memakai kata sandi uji ini. Contoh akun yang tersedia adalah `admin01`, `manajer02`, dan `operator03`. Gunakan hanya di lingkungan uji lokal. Simpan kunci telepon untuk backend dan pemulihan data. Jangan unggah `.env` ke GitHub.

## 4. Isi data

```bat
.venv\Scripts\python.exe generator.py
```

Pembuatan hash 3.000 akun dapat memakan beberapa menit. Data dikirim per 2.000 baris dalam satu transaksi. Generator memeriksa jumlah baris dan sisa stok sebelum commit. Jika pengisian gagal, perubahan transaksi dibatalkan. Tunggu pesan `COMMIT berhasil` dan simpan tangkapan layar durasi serta ukuran tabel.

| Tabel | Jumlah baris |
| --- | ---: |
| users | 3.000 |
| pasien | 10.000 |
| dokter | 10.000 |
| obat | 10.000 |
| kunjungan | 1.000.000 |
| resep | 10.000 |
| audit_log | 5.000 |
| **Total** | **1.048.000** |

Pemilihan pasien, dokter, jenis kunjungan, dan jam layanan menggunakan bobot yang berbeda. Masing-masing dari 5.000 kunjungan terpilih mendapat dua item resep dari batch yang berbeda. Stok berkurang sesuai jumlah resep. Setiap kunjungan tersebut menghasilkan satu log perubahan status. Harga resep dan biaya jasa disalin dari data master.

Harga untuk perhitungan tetap bertipe `DECIMAL`. Di ringkasan JSON pada `audit_log.perubahan`, generator menyimpan `nilai_obat` sebagai teks dengan dua desimal agar representasinya tetap sama setelah dump dan restore. Untuk menjumlahkan nilai obat gunakan `SUM(resep.jumlah * resep.harga_satuan)`.

## 5. Periksa indeks dan integritas

Jalankan `indexing.sql` di HeidiSQL atau MySQL Workbench setelah generator selesai. File memeriksa ukuran dan indeks, lalu membuat indeks uji yang belum ada jika diperlukan. Pembuatan indeks memerlukan izin INDEX. Skema bawaan sudah menyediakan keempat indeks uji tersebut.

Untuk setiap Q1 sampai Q5, bandingkan hasil pertama yang mengabaikan indeks sasaran dengan hasil kedua yang membiarkan MySQL memilih indeks. Catat baris yang dibaca dan durasi aktual dalam milidetik. Periksa distribusi kunjungan serta tiga hasil hitungan baris yatim. Semuanya harus nol untuk pemeriksaan baris yatim.

Lanjutkan ke [uji pemulihan](../backup/recovery.md). Lihat [hasil pengujian lokal](../docs/hasil-uji.md) untuk membandingkan jumlah, ukuran dan durasi. [Kueri monitoring](monitoring.sql) dipakai bersama tim saat uji JMeter.

Referensi teknis meliputi [EXPLAIN MySQL](https://dev.mysql.com/doc/refman/8.0/en/explain.html), [AES-GCM](https://cryptography.io/en/latest/hazmat/primitives/aead/), dan [Argon2id](https://cryptography.io/en/latest/hazmat/primitives/key-derivation-functions/).
