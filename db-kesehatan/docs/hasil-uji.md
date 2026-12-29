# Hasil uji basis data dan pemulihan

Pengukuran pada 27 Desember 2026 memakai MySQL Community Server 8.0.30, InnoDB, Windows dan Python 3.12. Data fiktif dibuat pada instance latihan yang terpisah dari database kerja. Pemulihan dijalankan pada instance kedua di laptop yang sama. Keduanya memakai binlog ROW.

## Skema dan volume data

MySQL mencatat tujuh tabel, 62 kolom dan enam foreign key. Generator menyimpan **1.048.000 baris** dalam **1.795,10 detik (29 menit 55 detik)**. Durasi mencakup pembuatan hash akun, pembuatan data, pengiriman ke MySQL, pemeriksaan dan commit.

| Tabel | Baris | Data (byte) | Indeks (byte) |
| --- | ---: | ---: | ---: |
| kunjungan | 1.000.000 | 111.804.416 | 192.331.776 |
| dokter | 10.000 | 1.589.248 | 786.432 |
| obat | 10.000 | 1.589.248 | 606.208 |
| pasien | 10.000 | 1.589.248 | 720.896 |
| resep | 10.000 | 1.589.248 | 835.584 |
| audit_log | 5.000 | 1.589.248 | 327.680 |
| users | 3.000 | 1.589.248 | 114.688 |

Ukuran berasal dari `information_schema.tables` setelah pembaruan statistik. `COUNT(*)` menghitung baris secara langsung. Pemeriksaan kunjungan, resep dan audit masing-masing menemukan **0 baris yatim**. Pemeriksaan stok per obat di generator berhasil sebelum commit.

Data kunjungan mencakup 720.523 rawat jalan, 179.788 IGD dan 99.689 rawat inap. Dari seluruh kunjungan, 958.501 berstatus selesai. Sebanyak 10.000 item resep pada 5.000 kunjungan menggunakan 39.951 unit obat. Sisa stok minimum 28 unit dan tidak ada stok negatif.

Pembuatan 3.000 akun memakai 1.145,65 detik, sekitar 64% waktu generator. Tiap akun memperoleh hash Argon2id dengan salt acak. Pengisian satu juta kunjungan membutuhkan 622,77 detik. Gunakan kembali salinan hasil pengisian untuk uji berikutnya agar tidak perlu mengulang langkah pembuatan akun.

## Pengaruh indeks

Waktu dalam milidetik diambil dari nilai kedua `actual time` pada simpul teratas `EXPLAIN ANALYZE`. Ini satu kali eksekusi per rencana, sehingga pengaruh cache dan beban laptop tetap ada. Angka nol atau mendekati nol dapat terjadi pada pencarian kunci yang selesai sebelum eksekusi.

| Kueri | Indeks sasaran diabaikan (ms) | Pilihan MySQL (ms) |
| --- | ---: | ---: |
| Q1 · Resep menurut jumlah dan lama pemakaian | 35,347 | 7,814 |
| Q2 · 25 kunjungan IGD terbaru dalam 30 hari | 7.693,530 | 2,600 |
| Q3 · Golongan dan rentang harga obat | 46,949 | 6,186 |
| Q4 · Awalan nomor rekam medis | 49,707 | 0,763 |
| Q5 · Nomor STR tepat | 44,015 | 0,001 |

Q2 menyaring IGD dari 27 November hingga 26 Desember 2026. Saat kedua indeks tanggal diabaikan, MySQL membaca 1.000.000 baris, menyaring 1.876 kunjungan lalu mengurutkan hasil untuk mengambil 25 baris. Dengan `idx_kunjungan_jenis_tanggal`, pembacaan mundur berhenti pada 25 baris. Durasi yang terukur turun dari 7.693,530 ms ke 2,600 ms. Prioritaskan indeks gabungan ini untuk halaman riwayat dengan filter jenis.

Pada Q1, MySQL menemukan 1.270 item lewat indeks gabungan. Q3 dan Q4 menggunakan pemindaian rentang untuk mengembalikan masing-masing 264 obat dan 100 pasien. Pada Q5, nomor STR unik membuat MySQL memperoleh satu dokter sebelum eksekusi utama. Waktu Q5 tidak mencakup seluruh proses pencarian dari sisi aplikasi.

## Backup dan PITR

### Temuan pada percobaan pertama

Pada pemulihan pertama, jumlah 5.000 entri audit tetap sama, tetapi checksum berubah dari 2.232.140.266 ke 3.178.831.376. Pemeriksaan `JSON_TYPE` menunjukkan perubahan tipe `nilai_obat` dari `DECIMAL` menjadi `DOUBLE`. Sebagai contoh, `365000.00` terbaca kembali sebagai `365000.0`. Seluruh entri cocok saat dibandingkan per ID dengan nilai uang dalam dua desimal.

Generator kini menggunakan `CAST(r.nilai AS CHAR)` untuk ringkasan nominal di JSON. Harga pada tabel resep tetap `DECIMAL(12,2)`. Waktu pembuatan data di atas berasal dari pengisian awal. Untuk menguji koreksi, kueri generator dijalankan kembali khusus untuk 5.000 log dari resep yang sama dan dibandingkan dengan hasil pembacaan ulang JSON. Kedua checksum bernilai 3.994.855.141. Setelah memperbarui format nilai pada salinan latihan, pengujian dilanjutkan dengan full backup dan pemulihan baru ke instance kosong. [Keluaran diagnosis](bukti/diagnosis-json.txt) mencatat percobaan pertama dan pemeriksaan format.

### Hasil setelah perbaikan

Full backup memuat 1.000.000 kunjungan. Setelah itu skrip menyisipkan satu kunjungan penanda. Pada 2026-12-27 11:38:40.985516 waktu server, skrip menghapus tepat satu baris penanda. Batas pemulihan berada di `klinik-bin.000011 posisi 564`. Full backup saja belum memuat penanda tersebut. Setelah replay, jumlah kunjungan menjadi **1.000.001** dan penanda kembali.

| Pengukuran | Hasil |
| --- | ---: |
| Ukuran full.sql | 130.259.925 byte |
| Waktu pembuatan dump | 29,713 detik |
| Restore full | 405,515 detik |
| Replay binlog | 0,337 detik |
| RTO sampai selesai verifikasi | 417,273 detik |
| Kehilangan transaksi sah | 0 |

**RPO** ditargetkan 15 menit. Dalam simulasi, seluruh transaksi sah kembali sampai tepat sebelum penghapusan. Kehilangan teramati 0 detik karena log sumber masih bisa diarsipkan setelah insiden. Kegagalan total media dan pengiriman ke lokasi lain belum disimulasikan.

**RTO** ditargetkan 30 menit atau 1.800 detik. Pemulihan database memenuhi target pada server tujuan yang sudah disiapkan. Pengukuran mencakup pengarsipan log terakhir, restore, replay dan verifikasi. Penyediaan server dan waktu menghubungkan kembali aplikasi berada di luar pengukuran.

### Pemeriksaan setelah pemulihan

| Tabel | Baris sebelum | Baris pulih | Checksum sebelum | Checksum pulih |
| --- | ---: | ---: | ---: | ---: |
| users | 3.000 | 3.000 | 2546390638 | 2546390638 |
| pasien | 10.000 | 10.000 | 2257932812 | 2257932812 |
| dokter | 10.000 | 10.000 | 3563979799 | 3563979799 |
| obat | 10.000 | 10.000 | 804965166 | 804965166 |
| kunjungan | 1.000.001 | 1.000.001 | 3200982794 | 3200982794 |
| resep | 10.000 | 10.000 | 2977516144 | 2977516144 |
| audit_log | 5.000 | 5.000 | 3994855141 | 3994855141 |

Nilai `CHECKSUM TABLE` dan jumlah baris ketujuh tabel sama pada kedua instance. [Transkrip pemulihan](bukti/pemulihan.txt) memuat kedua keluaran lengkap.

## Pemeriksaan bersama modul lain

Pada salinan hasil pemulihan, skrip audit dari `origin/feature/security` commit `e368a34` diuji secara lokal. Perubahan stok obat ID 1 oleh pengguna ID 3 menghasilkan satu catatan UPDATE. Setelah `ROLLBACK`, log kembali berjumlah 5.000. [Keluaran uji audit](bukti/audit.txt) mencatat jumlah trigger, identitas, aksi, tabel, ID objek dan jumlah log setelah rollback.

[Sampel monitoring](bukti/monitoring.txt) diambil sebelum ada beban aplikasi. Lihat [hasil integrasi Node.js](integrasi.md) untuk pengujian lanjutan setelah backend terhubung. Pengukuran Apache JMeter resmi dicatat terpisah.

## Bukti pengujian

Gambar berikut menampilkan ekspor transkrip pengujian lokal. Berkas teks di bawahnya memuat keluaran yang bisa diperiksa terpisah. Untuk laporan akhir, sertakan juga tangkapan layar langsung saat tim menjalankan perintah di lingkungan presentasi.

| Tahap | Tampilan hasil |
| --- | --- |
| Desain | [Tabel dan relasi](bukti/01-skema.png) |
| Data | [Proses generator](bukti/02-generator.png) · [Jumlah baris dan integritas](bukti/03-jumlah.png) |
| Indeks | [Rencana eksekusi kunjungan](bukti/04-indeks.png) |
| Pemulihan | [Backup dan simulasi](bukti/05-backup.png) · [Hasil PITR](bukti/06-pitr.png) |

[Skema](bukti/skema.txt) · [Generator](bukti/generator.txt) · [Indeks dan integritas](bukti/indeks.txt) · [Backup dan PITR](bukti/pemulihan.txt)

[Panduan pengisian data](../database/README.md) · [Prosedur pemulihan](../backup/recovery.md) · [Desain basis data](basis-data.md)
