# API Sistem Informasi Klinik

Basis URL `http://127.0.0.1:3000/api`. Kirim JSON. Setelah login, semua endpoint lain memerlukan header `Authorization: Bearer <token>`. Sesi berlaku paling lama satu jam dan berakhir saat logout atau server dimulai ulang. Galat dikirim sebagai `{"message":"..." }`.

| Metode dan jalur | Isi permintaan | Hasil |
|---|---|---|
| POST /auth/login | username, password | token dan user berisi id, username, role |
| POST /auth/logout | Token aktif | ok |
| GET /dasbor | Token aktif | Total pasien, kunjungan tahun ini, jumlah obat, stok rendah dan 20 obat yang paling sedikit |
| GET /pasien atau /obat | q, page, size | total dan rows. Tanpa page dan size respons lama berupa daftar hingga 100 data tetap tersedia. |
| POST /pasien | nama, jenis_kelamin (L/P), lahir, penjamin. Opsional telp, kota, alamat, gol_darah, no_rm dan tgl_daftar. | 201 dan id. Nomor RM dan tanggal daftar otomatis jika kosong dari permintaan. |
| POST /obat | nama, golongan, produsen, no_batch, satuan, harga, tgl_kadaluarsa. Opsional kode, stok. | 201 dan id. Kode otomatis jika tidak dikirim. |
| PUT /pasien/{id} atau /obat/{id} | Kolom yang diubah. Sertakan stokSebelum berupa angka saat mengubah stok. | id |
| DELETE /pasien/{id} atau /obat/{id} | Admin saja | id |
| GET /kunjungan | q, jenis, status, page, size | total dan rows. Manajer menerima nama tersamar. |
| POST /resep | kunjunganId dan items | 201, ok, kunjunganId dan total obat dengan dua desimal |
| GET /laporan/bulanan | tahun | 12 bulan berisi jumlah kunjungan selesai dan pendapatan jasa ditambah nilai obatnya |

Pencarian kunjungan menerima ID, awalan nomor KJ- atau awalan nama pasien bagi petugas. Status tersedia dalam bentuk terdaftar, selesai dan batal. Label lama Menunggu, Selesai dan Batal juga diterima. Jenis layanan meliputi IGD, Rawat Jalan dan Rawat Inap. Halaman dimulai dari 1 dengan maksimum 100 baris. Server menyimpan empat hitungan total kunjungan paling lama 120 detik saat filter hanya berupa jenis atau kosong. Perubahan jenis atau penambahan data melalui SQL langsung dapat menunda pembaruan angka total. Isi halaman, status dan laporan selalu dibaca dari database.

### Contoh resep simulasi

Ganti kedua ID dengan ID kunjungan terdaftar dan obat yang tersedia.

```json
{"kunjunganId":1,"items":[{"obatId":2,"jumlah":1,"dosis":"contoh","aturanPakai":"latihan","lamaHari":1}]}
```

Server mengunci kunjungan dan membaca status dengan `FOR UPDATE`. Setiap obat dikunci menurut urutan ID. Harga diambil dari MySQL. Server menolak obat duplikat, kedaluwarsa dan stok tidak cukup. Penyimpanan item, pengurangan stok, perubahan status menjadi selesai dan log berjalan dalam satu transaksi. Jika terjadi kegagalan, seluruh perubahan dibatalkan.

HTTP 400 untuk masukan salah, 401 jika sesi tidak valid, 403 jika hak tidak memadai, 404 untuk data yang tidak ditemukan dan 409 untuk konflik data atau stok. [Panduan menjalankan aplikasi](../../README.md) · [Uji API dan JMeter](../testing/README.md)
