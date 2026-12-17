# Frontend Sistem Informasi Klinik (Aulia)

Tanpa build tool. Buka `index.html` langsung di browser, atau jalankan server statis:

    cd db-kesehatan/frontend
    python -m http.server 5500

Akun contoh (mode data contoh): admin/admin123, operator/operator123, manajer/manajer123.

## Menghubungkan ke API
Edit `services/api.js`:

    const CFG={USE_MOCK:false,BASE_URL:"http://localhost:3000/api"};

Endpoint yang diharapkan: POST /auth/login, POST /auth/logout, GET/POST/PUT/DELETE /pasien dan /obat,
GET /kunjungan?q=&status=&page=&size= (respons {total, rows}), POST /resep, GET /laporan/bulanan.
Sepakati format login dengan Hastby dan Aditya sebelum merge.

## Struktur
- pages/ : login/dasbor, pasien, obat, kunjungan, resep, laporan
- components/ : helper tabel, notifikasi, format, aturan menu per peran
- services/ : koneksi ke API (satu-satunya tempat fetch)
