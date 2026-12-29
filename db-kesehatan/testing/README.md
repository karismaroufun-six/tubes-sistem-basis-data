# Pengujian aplikasi dan Apache JMeter

Jalankan dari `db-kesehatan` dengan API aktif pada `127.0.0.1:3000`, hanya terhadap database fiktif milik tim. Matikan klien lain selama pengukuran. Gunakan salinan baru dari baseline satu juta kunjungan bila antrean menipis. Skrip transaksi menyelesaikan kunjungan dan mengurangi stok.

## Menjalankan Apache JMeter

Pasang dependensi backend sesuai [README](../../README.md). `buat-csv.js` mengambil data melalui akun aplikasi. `jalankan.py` mengambil statistik dan memeriksa nilai resep memakai koneksi penyiapan di `database/.env`. Gunakan Java dan [Apache JMeter 5.6.3](https://jmeter.apache.org/download_jmeter.cgi) distribusi binaries. Ekstrak ZIP. Ganti lokasi `$jm` bila diperlukan. Perintah pertama memeriksa XML dan CSV. Perintah kedua menjalankan tahap beban.

```powershell
$py = ".\database\.venv\Scripts\python.exe"
$jm = "$HOME\Downloads\apache-jmeter-5.6.3\bin\jmeter.bat"
& $py .\testing\jmeter\jalankan.py --cek
& $py .\testing\jmeter\jalankan.py --data-latihan --jmeter $jm
```

Skrip memanggil CLI berikut dari subfolder keluaran per tahap. Jalankan melalui skrip agar CSV, variabel lingkungan `KLINIK_PASSWORD_JSON`, pemantauan dan pemeriksaan stok ikut disiapkan. Perintah lengkap disimpan di `perintah.txt`.

```text
jmeter -n -t <lokasi-rencana.jmx> -l hasil.jtl -e -o dashboard -j jmeter.log -Jthreads=1 -Jramp=10 -Jdurasi=130 -Jport=3000 -Jcsv=<lokasi-kunjungan.csv>
```

### Profil dan komposisi

Beban normal satu petugas aktif. Stres bertahap 2, 4, 8, 16 pengguna pada server laptop dengan pool 20 koneksi. Setiap tahap berdiri sendiri, ramp-up 10 detik lalu 120 detik pada target. Gunakan `--threads 16 24 32` bila seluruh tahap awal lolos dan data masih mencukupi. Jika hanya p95 satu pengguna yang meleset, jalankan satu tahap stres untuk pembanding. Selanjutnya hentikan kenaikan saat gagal. Bila tahap tertinggi masih lulus, kapasitas maksimum belum diketahui.

| Controller | Permintaan per iterasi | Pemeriksaan |
| --- | ---: | --- |
| T1 · login | 1 | HTTP 200, admin dan token yang diekstrak |
| T2 · pencarian | 3 | HTTP 200, satu nomor terdaftar, 10 hasil filter dan 10 hasil halaman berikut |
| T3 · laporan | 1 | HTTP 200, 12 bulan dan nilai nonnegatif |
| T4 · resep | 1 | HTTP 201, ID kunjungan, total harga dan status sukses |

Satu sesi pendek memodelkan petugas yang memeriksa beberapa hasil sebelum menyimpan resep. Tiga dari enam permintaan utama membaca daftar. Login, laporan dan penulisan masing-masing satu dari enam. Akun admin latihan dapat melewati keempat skenario. Logout diperiksa terpisah agar token tidak menumpuk. Timer acak 800–1.500 ms per permintaan. Extractor membaca `$.token` dan mengirimkannya di header Bearer. CSV memakai antrean terdaftar dari tabel besar, nomor, tahun, jenis layanan, halaman, akun dan obat layak pakai. Setiap baris dipakai sekali bersama seluruh thread. Kredensial tidak disimpan di CSV.

### Cara membaca keluaran

- `testing/jmeter/hasil-lokal/<waktu>/` berisi versi, spesifikasi mesin, `tahap.csv` dan grafik `p95.svg`. Per tingkat ada CSV, JTL, `dashboard/index.html`, log, `ringkasan.csv`, `monitor.csv` dan `stok.csv`.
- Bandingkan sampel HTTP utama saja agar durasi controller tidak terhitung ganda. Waktu dalam ms, median aritmetika, p95 dan p99 dengan peringkat terdekat. Throughput adalah respons yang lulus per detik dalam rentang sampel. Ringkasan mencakup ramp-up. Lulus bila p95 < 2.000 ms, galat < 1%, semua skenario berjalan, rentang sampel ≥120 detik, CSV cukup dan rekonsiliasi benar.
- Satu resep sukses memakai satu unit. Cocokkan jumlah respons resep 201 yang lulus, baris resep baru, penurunan antrean dan unit stok. Per obat, cocokkan jumlah serta selisih nilai resep dengan harga dikali jumlah terpakai. Laporkan stok minimum dan jumlah obat yang tidak cocok.
- Pemantauan setiap dua detik memakai satu koneksi tambahan. `Max_used_connections` merupakan puncak sejak MySQL menyala. Gunakan selisih `Innodb_row_lock_waits` dan `Slow_queries` per tahap. Catat juga `Threads_connected`, CPU dan RAM seluruh mesin. Lihat [monitoring.sql](../database/monitoring.sql) serta slow query log di instance lokal. Jangan unggah baris log berisi data sensitif.
- Bila p95 memburuk, bandingkan per endpoint, CPU, kueri lambat, waktu tunggu kunci dan koneksi. Uji ulang satu perubahan pada satu waktu di salinan data yang setara. Klien, API dan MySQL pada satu laptop bersaing untuk CPU. Hasilnya hanya mewakili lingkungan tersebut.

## Pemeriksaan tambahan

`testing/uji_api.py --data-latihan` menguji izin, CRUD, rollback dan pengiriman serentak. `testing/ukur_http.py --data-latihan` menggunakan pustaka HTTP Python, jeda yang sama dan 120 detik per tingkat mulai 1, 2, 4, 8 klien tanpa ramp-up. Skrip berhenti bila terjadi ketidakkonsistenan atau galat ≥1%, serta setelah dua klien atau lebih jika ambang terlampaui. Tambahkan `--threads 1 2` untuk mengulang [dua tahap yang diukur pada 29 Desember](../docs/integrasi.md). Konfigurasi klien dibuat satu kali sebelum pengukuran. Hasil di `testing/hasil-lokal` hanya diagnostik. Tahap 4 tetap memerlukan eksekusi JMeter dan dashboard resminya.

[Komponen Apache JMeter](https://jmeter.apache.org/usermanual/component_reference.html) · [Dashboard HTML](https://jmeter.apache.org/usermanual/generating-dashboard.html)
