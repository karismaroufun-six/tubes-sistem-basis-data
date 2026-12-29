# Basis data Sistem Informasi Klinik

## Studi kasus

Petugas pendaftaran mencari pasien berdasarkan nomor rekam medis, memeriksa penjamin dan mencatat kunjungan ke dokter. Ketika pelayanan selesai, petugas memasukkan obat yang diresepkan dan memeriksa ketersediaan stok. Manajer membutuhkan jumlah kunjungan dan pendapatan per bulan. Administrator mengatur akun dan menelusuri perubahan data.

Rancangan melanjutkan lima tabel proyek pengindeksan Week 1. Dua tabel tambahan menyimpan akun dan jejak perubahan. Tabel `kunjungan` menjadi fokus pengujian karena riwayat terus bertambah, sedangkan halaman pendaftaran hanya perlu menampilkan sebagian kecil data terbaru.

## Desain

[ERD Crow's Foot](ERD_CrowFoot.png) · [ERD Chen](ERD.png) · [PDF kedua diagram](ERD.pdf) · [Sumber draw.io](ERD.drawio) · [Skema MySQL](../database/schema.sql)

![Relasi tujuh tabel klinik](ERD_CrowFoot.png)

| Tabel | Kegunaan | Aturan penting |
| --- | --- | --- |
| `users` | Akun petugas | Username unik. Peran admin, operator atau manajer. |
| `pasien` | Identitas dan penjamin | Nomor rekam medis unik. Tanggal daftar tidak boleh mendahului tanggal lahir. |
| `dokter` | Data dokter | Nomor STR unik. Tarif tidak boleh negatif. |
| `obat` | Katalog dan stok per batch | Kode unik. Harga dan stok tidak boleh negatif. |
| `kunjungan` | Riwayat layanan | Nomor kunjungan unik. Pasien, dokter dan petugas wajib tercatat. |
| `resep` | Rincian obat per kunjungan | Pasangan kunjungan dan obat unik. Jumlah dan lama pemakaian harus positif. |
| `audit_log` | Jejak perubahan | Setiap log merujuk satu pengguna, jenis aksi, tabel dan ID objek. |

Tujuh tabel InnoDB memiliki 62 kolom dan enam foreign key. Seorang pasien dapat memiliki banyak kunjungan. Setiap kunjungan terkait tepat satu pasien, dokter dan petugas. Satu kunjungan dapat memiliki nol atau lebih item resep. Tabel `resep` menghubungkan kunjungan dan obat. Satu pengguna dapat memiliki banyak entri audit.

Kunci asing memakai `RESTRICT` agar penghapusan data master yang masih dirujuk ditolak. Simpan biaya jasa di `kunjungan.biaya` dan harga saat transaksi di `resep.harga_satuan`. Bila laporan menggabungkan keduanya, jumlahkan obat per kunjungan terlebih dahulu supaya biaya jasa tidak terhitung berulang. Sepakati dengan tim apakah pendapatan yang ditampilkan mencakup obat.

## Data dan indeks

[Jalankan generator](../database/README.md) sesudah skema dibuat dan sebelum memasang trigger audit. Nama dan alamat bersifat fiktif. Nomor telepon disimpan sebagai data terenkripsi. Generator memakai distribusi berbobot sehingga pasien berulang, dokter yang lebih sering dipilih, jam sibuk dan jenis layanan tidak terbagi rata. Lima ribu kunjungan mendapat masing-masing dua item obat. Skrip memeriksa stok akhir terhadap jumlah obat yang diresepkan sebelum menyimpan transaksi.

[Pengujian indeks](../database/indexing.sql) membandingkan dua rencana untuk tiap kueri pada data yang sama. Kueri pertama mengabaikan indeks sasaran, lalu MySQL bebas memilih rencana pada kueri kedua. Semua indeks utama sudah tercantum dalam skema. Hasil ini mengukur pengaruh penggunaan indeks pada pembacaan. Biaya pembuatan indeks, ruang disk dan waktu penulisan perlu dipertimbangkan terpisah.

Kueri Q2 menyaring jenis IGD selama 30 hari terakhir di data, mengurutkan kunjungan terbaru dan mengambil 25 baris. Indeks `(jenis, tanggal, id)` mendukung pencarian satu jenis dan rentang tanggal sekaligus. ID membedakan waktu yang sama. Indeks `(tanggal, id)` tetap berguna jika pengguna tidak memilih jenis.

## Pengujian bersama tim

- **API.** Gunakan status `terdaftar`, `selesai` atau `batal` dari skema. Petakan label tampilan seperti “Menunggu” ke nilai database. Akun contoh frontend berbeda dari akun generator. Hubungkan aplikasi dengan akun MySQL terbatas.
- **Uji beban.** Jalankan [monitoring.sql](../database/monitoring.sql) sebelum dan sesudah tiap tingkat beban. Catat CPU dan RAM proses MySQL dari Task Manager selama pengujian. Hubungkan waktu sampel dengan hasil JMeter. `Max_used_connections` merupakan puncak sejak server menyala atau statistik direset. Gunakan selisih penghitung tunggu kunci dan kueri lambat selama uptime yang sama.
- **Stok.** Saat hanya resep yang mengubah persediaan, pengurangan total stok harus sama dengan kenaikan total kuantitas item resep. Cocokkan perubahan jumlah baris resep dan nilai obat dengan respons transaksi sukses. Catat transaksi yang gagal terpisah.
- **Pemulihan.** Ikuti [rencana backup dan PITR](../backup/recovery.md). Simpan kunci telepon terpisah dari arsip data. Setelah pemulihan, cocokkan data, periksa hak akses dan uji aplikasi.

[Hasil pengukuran dan bukti](hasil-uji.md)
