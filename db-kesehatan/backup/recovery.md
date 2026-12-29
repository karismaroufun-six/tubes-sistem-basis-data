# Pencadangan dan pemulihan klinik

Pendaftaran pasien dan penyerahan obat perlu tetap bisa dilacak. Tim menargetkan **RPO 15 menit** supaya petugas paling banyak perlu mencocokkan catatan selama satu interval layanan. **RTO 30 menit** memberi waktu untuk memulihkan data, memeriksa stok dan membuka layanan kembali. Ini sasaran untuk latihan. [Hasil pengukuran](../docs/hasil-uji.md) membedakan waktu pemulihan database dari waktu pemulihan aplikasi.

## Rencana satu minggu

| Hari | Full, hot | Inkremental, hot | Penyimpanan |
| --- | --- | --- | --- |
| Senin | 00.05 | Tiap 10 menit | A, B, C |
| Selasa | 00.05 | Tiap 10 menit | A, B, C |
| Rabu | 00.05 | Tiap 10 menit | A, B, C |
| Kamis | 00.05 | Tiap 10 menit | A, B, C |
| Jumat | 00.05 | Tiap 10 menit | A, B, C |
| Sabtu | 00.05 | Tiap 10 menit | A, B, C |
| Minggu | 00.05 | Tiap 10 menit | A, B, C. Uji pemulihan pukul 08.00 |

- **A** menyimpan database aktif di SSD server klinik.
- **B** menyimpan dump dan binlog di HDD cadangan terenkripsi yang berbeda dari A.
- **C** menyimpan salinan terenkripsi dari B di lokasi lain dengan versi berkas. Simpan kunci enkripsi telepon dan kredensial pemulihan secara terpisah.

Tiga salinan, dua jenis media, satu lokasi lain. Alokasikan maksimal 5 menit untuk pengiriman binlog ke C. Pertahankan set sebelumnya sampai full terbaru dan seluruh log pendamping selesai disalin dan diverifikasi. Skrip menangani B. Tim perlu menyiapkan media dan sinkronisasi ke C, memantau keberhasilan tiap job dan menguji pemulihan dari C. Salinan latihan pada satu laptop belum memenuhi topologi 3-2-1.

## Menyiapkan pencadangan

Gunakan Windows PowerShell, MySQL 8.0.26 atau lebih baru dan satu instance lokal khusus klinik. Binlog dapat memuat perubahan seluruh server. Jangan gunakan server bersama untuk simulasi. Jalankan perintah dari `db-kesehatan\backup`.

1. Cek `SELECT VERSION(), @@log_bin, @@binlog_format, @@binlog_expire_logs_seconds;`. Diperlukan `1` dan `ROW`. Simpan log sumber cukup lama untuk melewati penundaan backup, misalnya 8 hari untuk retensi 7 hari. Jika konfigurasi perlu diubah, jadwalkan restart server di luar jam layanan.
2. Buat `%USERPROFILE%\backup-klinik\client.cnf` di luar Git. Batasi akses berkas ke akun Windows yang menjalankan tugas. Isi grup `[client]` dengan `host`, `port`, `user` dan `password` milik akun pencadangan. Akun ini memerlukan hak baca tabel dan view, akses trigger, event dan definisi rutin, serta hak untuk membaca posisi dan merotasi binlog. Akun Windows juga perlu membaca berkas binlog lokal. Pisahkan akun ini dari akun aplikasi.
3. Pastikan lokasi `-Bin` berisi `mysql.exe`, `mysqldump.exe` dan `mysqlbinlog.exe`. Skrip memakai direktori Laragon MySQL 8.0.30 secara bawaan. Sesuaikan lokasi arsip ke media B. Perintah berikut memakai direktori lokal untuk latihan.

```powershell
$cfg = "$HOME\backup-klinik\client.cnf"
$arsip = "$HOME\backup-klinik\arsip"
.\backup.ps1 -Mode Full -Config $cfg -Tujuan $arsip
.\backup.ps1 -Mode Binlog -Config $cfg -Tujuan $arsip
```

`Full` memakai `mysqldump --single-transaction --routines --triggers --events --source-data=2 --hex-blob`. Hindari perubahan struktur tabel selama dump. Setiap folder `full-...` berisi `full.sql` dan `info.json` dengan posisi awal, ukuran, durasi dan SHA-256. Berkas `.partial` menandakan penulisan belum selesai. Rotasi hanya berjalan setelah full baru berhasil dan hanya menyasar set lama yang dikenali pada server yang sama.

`Binlog` menjalankan `FLUSH BINARY LOGS` lalu menyalin log yang sudah ditutup sejak posisi dump. Jika log awal hilang, hentikan penggunaan rantai tersebut dan buat full baru. Selidiki kegagalan tugas sebelumnya. Jangan menghapus binlog sumber secara manual.

## Menjadwalkan di Task Scheduler

Buat dua tugas yang menjalankan `powershell.exe` dengan akun Windows yang sama. Pilih **Run whether user is logged on or not** dan atur pengulangan saat gagal setelah satu menit. Gunakan lokasi skrip yang sebenarnya. Contoh argumen jika folder proyek ada di `C:\Proyek` dan B di drive `E:`.

| Pemicu | Argumen |
| --- | --- |
| Setiap hari 00.05 | `-NoProfile -File "C:\Proyek\tubes-sistem-basis-data\db-kesehatan\backup\backup.ps1" -Mode Full -Tujuan "E:\Klinik\arsip" -RetensiHari 7` |
| Mulai 00.10, ulang tiap 10 menit tanpa batas | `-NoProfile -File "C:\Proyek\tubes-sistem-basis-data\db-kesehatan\backup\backup.ps1" -Mode Binlog -Tujuan "E:\Klinik\arsip"` |

Kedua tugas harus memakai lokasi dan konfigurasi yang sama. Periksa **Last Run Result**, umur salinan di C, dan kapasitas penyimpanan. Jika tugas bertabrakan, penguncian arsip membuat tugas kedua gagal agar tidak ada dua proses yang menulis bersamaan. Ulangi segera. Jika umur salinan melebihi 15 menit, catat pelanggaran RPO.

## Latihan pemulihan sampai sebelum penghapusan

Gunakan dua instance MySQL khusus latihan. Sumber berisi data fiktif dari [generator](../database/README.md). Server pemulihan harus berbeda dan belum memiliki `db_kesehatan`. Hentikan penulisan lain ke sumber selama latihan. Berikan dua berkas opsi klien terpisah dan pastikan keduanya menunjuk ke server yang benar. Pengguna di tujuan memerlukan hak membuat database, mengimpor dump dan menerapkan peristiwa binlog. Sediakan ruang untuk data server kedua, dump dan log.

```powershell
$python = '..\database\.venv\Scripts\python.exe'
& $python -u .\uji_pitr.py --lab "$HOME\backup-klinik\lab.cnf" --restore "$HOME\backup-klinik\restore.cnf"
```

Gunakan Python 3.12. `uji_pitr.py` hanya memakai pustaka standar. Skrip menambah dan menghapus satu baris penanda unik di salinan latihan. Sesudah uji, database di server pemulihan tetap tersedia untuk diperiksa. Untuk mengulang, siapkan tujuan kosong yang baru.

1. Periksa UUID kedua server, ketiadaan database tujuan dan jumlah kunjungan. Buat full backup dan cocokkan SHA-256.
2. Tutup log pertama. Tambahkan satu kunjungan dengan nomor `PITR-...` menggunakan kunci pasien, dokter dan petugas yang sudah ada.
3. Simpan `COUNT(*)` dan `CHECKSUM TABLE` ketujuh tabel. Catat berkas dan posisi binlog tepat sebelum penghapusan lewat `SHOW MASTER STATUS` pada MySQL 8.0.
4. Hapus hanya baris penanda dengan ID dan nomor yang baru dibuat. Catat waktu dan pastikan tepat satu baris hilang. Tutup dan arsipkan binlog.
5. Pulihkan `full.sql` di server kosong. Pada titik ini penanda belum ada. Jalankan `mysqlbinlog --verify-binlog-checksum --skip-gtids --database=db_kesehatan --start-position=N --stop-position=M` pada urutan berkas log lengkap. N berasal dari dump pertama dan M dari posisi sebelum penghapusan pada log terakhir. Terapkan keluaran ke server tujuan. Skrip mengalirkan byte langsung ke `mysql --binary-mode` agar PowerShell tidak mengubah encoding.
6. Terima hasil hanya bila penanda kembali dan tujuh pasang jumlah serta checksum sama. RTO yang dicatat meliputi pengarsipan akhir, restore, replay dan verifikasi. Uji akses, kunci enkripsi, stok, dan login aplikasi sebelum memindahkan layanan.

Untuk insiden nyata hentikan penulisan dan amankan seluruh log yang tersedia. Identifikasi awal transaksi keliru menggunakan `mysqlbinlog --base64-output=DECODE-ROWS -vv`. Gunakan hasil dekode untuk pemeriksaan saja. Pulihkan dari set bersih di server baru, lalu jalankan replay tanpa opsi dekode hingga batas transaksi itu. Jangan menjalankan simulasi pada server yang mengalami insiden.

Rujukan MySQL mencakup [opsi mysqldump](https://dev.mysql.com/doc/refman/8.0/en/mysqldump.html), [pemulihan berdasarkan posisi](https://dev.mysql.com/doc/refman/8.0/en/point-in-time-recovery-positions.html) dan [mysqlbinlog](https://dev.mysql.com/doc/refman/8.0/en/mysqlbinlog.html).
