# Antarmuka Sistem Informasi Klinik

Ikuti [petunjuk instalasi](../../README.md). Jalankan server lalu buka http://127.0.0.1:3000/. Halaman dilayani Express agar permintaan `/api` berasal dari alamat yang sama. Membuka `index.html` langsung hanya menampilkan kerangka login.

| Alur | Peran | Pemeriksaan |
| --- | --- | --- |
| Login dan dasbor | Semua | Kartu total pasien, kunjungan tahun berjalan, obat serta stok rendah |
| Pasien | Admin, operator | Cari awalan nama atau nomor RM. Operator hanya mengedit kota, telepon dan penjamin. Admin boleh menghapus data yang tidak terikat kunjungan. |
| Obat | Admin, operator | Admin mengelola batch, harga, stok dan kedaluwarsa. Operator hanya melihat data. |
| Kunjungan | Semua | Filter status dan jenis layanan, pindah halaman. Pencarian nama pasien tersedia bagi petugas. Manajer mencari nomor dan melihat identitas tersamar. |
| Resep | Admin, operator | Cari kunjungan terdaftar dan obat, pilih jumlah, dosis, aturan dan hari. Konfirmasi total sesudah berhasil. |
| Laporan | Admin, manajer | Pilih tahun. Tinggi batang menunjukkan pendapatan jasa dan obat, angka menunjukkan jumlah kunjungan selesai. |

`services/api.js` mengirim token dari memori. `components/daftar.js` memakai paling banyak sepuluh baris untuk setiap tampilan tabel. Pilihan resep mengambil maksimal 30 hasil teratas per pencarian. Ketik awalan kode bila data belum muncul. Semua operasi tulis melewati validasi server.
