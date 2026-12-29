# API Sistem Informasi Klinik (backend)

Basis URL: `http://localhost:3000/api`. Galat dikirim sebagai `{ "message": "..." }`.

| Metode | Endpoint | Isi permintaan | Respons |
|---|---|---|---|
| GET | /pasien?q=awalan_nama | - | daftar (maks. 100) |
| POST | /pasien | no_rm, nama, jenis_kelamin (L/P), lahir, penjamin, tgl_daftar; opsional telp, alamat, kota, gol_darah | 201 `{id}` |
| PUT / DELETE | /pasien/:id | kolom yang diubah | `{id}` |
| GET | /obat?q=awalan_nama | - | daftar (maks. 100) |
| POST | /obat | kode, nama, golongan, produsen, no_batch, satuan, harga, tgl_kadaluarsa, stok | 201 `{id}` |
| PUT / DELETE | /obat/:id | kolom yang diubah | `{id}` |
| GET | /kunjungan?q=&status=&page=&size= | status: Selesai, Menunggu, Batal | `{total, rows}` |
| POST | /resep | `{kunjunganId, items:[{obatId, jumlah, dosis, aturanPakai, lamaHari}]}` | 201 `{total}`; 409 jika stok kurang |
| GET | /laporan/bulanan?tahun= | - | 12 bulan `{kunjungan, pendapatan}` |

## Menjalankan
1. Salin `.env.example` menjadi `.env` di folder utama repositori, isi nilainya (nilai yang mengandung `#` diapit tanda kutip).
2. `cd db-kesehatan/backend`, lalu `npm install` dan `npm start`.

## Uji beban (dari folder utama repositori)
1. `cd db-kesehatan/backend` lalu `node ../testing/jmeter/buat-csv.js`
2. `cd ../testing/jmeter`
3. `jmeter -n -t rencana.jmx -Jusers=10 -l hasil/normal.jtl -e -o hasil/normal`
4. Bertahap: ulangi dengan `-Jusers=50` dan `-Jusers=100` (nama hasil berbeda).

Login di rencana.jmx masih nonaktif sampai API Aditya tersedia. Buat ulang resep.csv sebelum tiap pengujian.
