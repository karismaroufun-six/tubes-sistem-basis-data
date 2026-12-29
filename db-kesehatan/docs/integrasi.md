# Integrasi Sistem Informasi Klinik

Pengujian 29 Desember 2026 dilakukan pada salinan MySQL lokal dengan data fiktif. [Petunjuk menjalankan aplikasi](../../README.md) · [Kontrak API](api.md) · [Desain basis data](basis-data.md)

## Bahan presentasi

- [Laporan 17 halaman](Laporan-Kelompok-5.pdf) mencakup desain, distribusi data, indeks, pengujian, pembagian tugas, batas bukti dan referensi.
- [Presentasi PowerPoint](Presentasi-Kelompok-5.pptx) dan [versi PDF](Presentasi-Kelompok-5.pdf) memuat 14 slide.
- [Video demo tanpa suara](Demo-integrasi.mp4) memuat rekaman browser dan penjelasan tertulis. Bagian pemulihan dan kontrol akses menampilkan hasil pengujian yang sudah direkam dalam transkrip. Lihat status JMeter dan bukti yang perlu dilengkapi di bawah.

## Aplikasi

[Generator](../database/generator.py) membuat 1.048.000 baris dalam 719,05 detik, termasuk satu juta kunjungan. Lihat [jumlah, waktu dan ukuran tabel](bukti/generator-integrasi.txt). Pengisian awal dan uji pemulihan tanggal 27 Desember tercatat di [hasil pengujian database](hasil-uji.md).

| Skenario | Hasil dan bukti |
| --- | --- |
| Login dan akses | [Login](bukti/07-login.png) dan [dasbor](bukti/08-dasbor.png). Sandi salah, akses tanpa sesi dan token sesudah logout menghasilkan 401. Aksi terlarang menghasilkan 403. |
| Admin | [Pasien](bukti/09-pasien.png) dan [obat](bukti/10-obat.png) mendukung tambah, baca, ubah dan hapus. Perubahan stok berbasis nilai lama yang sudah berubah ditolak. |
| Operator | [Halaman kedua hasil IGD](bukti/11-kunjungan.png), [form resep](bukti/12-resep.png) dan [hasil penyimpanan](bukti/13-tersimpan.png). |
| Manajer | [Kunjungan tersamar](bukti/14-manajer.png) dan [agregasi bulanan](bukti/15-laporan.png). Sebelum uji tulis, total tahun 2026 di API dan SQL sama, yaitu 117.577 kunjungan selesai dan Rp25.169.877.500. |
| Integritas | [Pengujian serentak](bukti/api.txt) menghasilkan satu HTTP 201 dan satu HTTP 409. Hanya satu resep tersimpan, stok berubah dari 204 ke 202. Pada uji stok tidak cukup, rollback mempertahankan stok 204 serta jumlah resep dan log audit. |
| Akses MySQL | [21 pasang uji izin](bukti/akses.txt) mencakup hak tabel, kolom, view dan pencabutan izin. Lihat [matriks hak akses dan CIA](../security/README.md). |

[Tangkapan layar browser](bukti/11-kunjungan.png) memakai data fiktif. [Transkrip Chromium](bukti/browser.txt) mencatat tiga peran dan nol galat JavaScript. Gambar 01–06 dan 16–19 merupakan ekspor transkrip. Gambar 07–15 diambil dari browser.

## Apache JMeter

[Rencana](../testing/jmeter/rencana.jmx) memuat empat pengendali transaksi, tujuh permintaan beserta pemeriksaan respons, pengambilan token, timer dan sumber CSV. [Pemeriksaan XML dan data](bukti/cek-jmx.txt) menghasilkan 1.444 baris pada antrean awal. [Contoh lima baris CSV](bukti/contoh-csv.txt) hanya berisi data fiktif. Setiap pengujian menyiapkan ulang CSV dari antrean yang tersisa.

**Eksekusi Apache JMeter belum dilakukan.** Mesin uji belum memiliki distribusi JMeter yang lengkap. Belum tersedia hasil JTL, dashboard HTML, titik jenuh atau jumlah pengguna maksimum. Jalankan [prosedur non-GUI](../testing/README.md) pada salinan data lalu sertakan perintah, dashboard, tabel per tahap, grafik serta kesimpulan pada laporan dan demo.

## Diagnostik HTTP tambahan dengan Python

Mulai dari folder `db-kesehatan` dengan salinan latihan. Klien mengakses API Node.js dan menyimpan resep.

```powershell
& .\database\.venv\Scripts\python.exe .\testing\ukur_http.py --data-latihan --threads 1 2
```

Kedua tahap berjalan 120 detik per tahap tanpa ramp-up. Jeda acak 800–1.500 ms per permintaan utama. Pengukuran mencakup login, pencarian nomor, filter, perpindahan halaman, laporan dan resep. Logout tidak masuk perhitungan. Ambang p95 di bawah 2.000 ms dan galat di bawah 1%.

| Klien | HTTP | Galat | Rerata (ms) | Median (ms) | p95 (ms) | p99 (ms) | Sukses/dtk | Resep | CPU rerata | RAM puncak |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 95 | 0 | 128,6 | 19 | 535 | 794 | 0,799 | 15 | 70,4 | 9,94 |
| 2 | 195 | 0 | 104,86 | 17 | 502 | 596 | 1,623 | 32 | 56,3 | 10,09 |

Uji ulang mencatat **290 permintaan utama, 0 galat dan 47 resep**. Kedua tahap memenuhi batas p95 dan galat. Jumlah kunjungan yang selesai, baris resep dan unit terpakai sama dengan jumlah respons 201 yang lulus. Semua nilai obat sesuai harga dikalikan jumlah. Stok minimum 28 unit.

Pada dua klien, p95 tertinggi tercatat pada **Laporan** sebesar 575 ms. Koneksi terpantau mencapai 3 termasuk koneksi pemantau, dengan tambahan 0 tunggu kunci dan 0 kueri lambat pada kedua tahap. CPU dalam persen dan RAM dalam GiB mencakup seluruh laptop. Klien, API dan database berbagi sumber daya. Pisahkan mesin klien saat menguji kapasitas.

[Data per tahap](bukti/http-ulang/tahap.csv) · [Grafik p95](bukti/http-ulang/p95.svg) · [Satu klien](bukti/http-ulang/1/) · [Dua klien](bukti/http-ulang/2/) · [Konfigurasi server](bukti/http-ulang/mesin.json)

### Koreksi metode pengukuran

Pada [pengukuran awal](bukti/http-node/tahap.csv), konfigurasi klien HTTP dibuat ulang pada setiap permintaan. Waktu itu ikut terhitung dalam p95 sebesar 2.772 ms dan 3.382 ms. Dalam pemeriksaan terpisah, lima kali pembuatan konfigurasi memerlukan 287–505 ms per kali. Sepuluh pencarian nomor setelah konfigurasi siap masing-masing memerlukan 8–11 ms. Uji ulang membuat konfigurasi sekali sebelum pengukuran. Beban laptop dan cache juga dapat memengaruhi hasil kedua putaran.

## Lingkungan dan batas bukti

- Windows 11, Ryzen 3 3250U, empat prosesor logis, RAM 13,95 GiB dan SSD NVMe. MySQL 8.0.30 dengan buffer InnoDB 512 MiB, batas 151 koneksi dan slow query log aktif pada ambang dua detik. Pool aplikasi berisi hingga 20 koneksi.
- Node.js 24.22.0 dan paket yang tersedia lokal, yaitu Express 5.3.0, mysql2 3.24.4 serta dotenv 18.0.8. Akses ke registri npm terhalang. Ulangi `npm ci` dan uji integrasi dengan versi persis di `package-lock.json` sebelum presentasi.
- Port uji API 3041 dan MySQL 35469. Pengaturan bawaan 3000 dan 3306. Angka total kunjungan tanpa filter status atau kata kunci disimpan hingga dua menit. Perubahan dari luar aplikasi dapat muncul terlambat pada total ini.
- Bukti pemulihan berasal dari simulasi 27 Desember. Tujuh checksum sama dan waktu pemulihan 417,273 detik. Jadwal dan salinan ke lokasi lain masih berupa rencana. [Rincian PITR](hasil-uji.md#backup-dan-pitr).
- Uji parameter nama berapostrof dan penolakan akses tersedia. Bukti eksploitasi pada versi rentan belum tersedia. Untuk kelengkapan tugas, sertakan tangkapan layar langsung perintah dan hasil saat demonstrasi tim.
- Kode keamanan diadaptasi dari `feature/security` pada `e368a34`. Periksa riwayat kontribusi semua anggota yang akan disertakan saat pengumpulan.
