# Hak akses dan keamanan klinik

Role, view dan trigger diadaptasi dari pekerjaan Aditya pada cabang `feature/security` (e368a34). Konfigurasi ini memakai akun terbatas dan sandi yang dihasilkan MySQL. Server Express memeriksa sesi dan hak akses aplikasi.

`siapkan.py` memeriksa skema, volume, akun yang sudah ada, dan format kunci sebelum memasang indeks, role, view dan trigger. Gunakan satu kali di MySQL 8 lokal sesudah generator. Untuk pengulangan tes, jalankan `.\database\.venv\Scripts\python.exe .\security\uji_akses.py`. Akun MySQL `usr_*` dipakai untuk demonstrasi terpisah dari akun web di tabel `users`.

## Matriks subjek, hak, dan objek

| Subjek | Hak | Objek dan batas |
| --- | --- | --- |
| role_admin | SELECT, INSERT, UPDATE, DELETE | users, pasien, dokter, obat, kunjungan, resep |
| role_admin | SELECT | audit_log, v_users_aman |
| role_operator | SELECT, INSERT | pasien |
| role_operator | UPDATE | pasien.alamat, kota, telepon, penjamin |
| role_operator | SELECT | dokter, obat |
| role_operator | UPDATE | obat.stok |
| role_operator | SELECT, INSERT | kunjungan, resep |
| role_operator | UPDATE | kunjungan.diagnosa, keluhan, kode_icd, status |
| role_operator | SELECT | v_pasien_terbatas, v_dokter_publik |
| role_manajer | SELECT | obat, v_dokter_publik, v_laporan_kunjungan_manajer |
| app_klinik | SELECT | users.id, username, password_hash, peran, aktif |
| app_klinik | SELECT, INSERT, UPDATE, DELETE | pasien dan obat |
| app_klinik | SELECT, UPDATE(status) | kunjungan |
| app_klinik | INSERT, SELECT terbatas | resep. Hanya kunjungan_id, jumlah dan harga_satuan yang bisa dibaca untuk laporan dan CSV. |
| usr_admin | SELECT WITH GRANT OPTION sementara | v_dokter_publik, dicabut sesudah pengujian |

`rbac.sql` memasang role default dan memberi hak per objek. `views.sql` membatasi kolom. View manajer menghilangkan nama pasien, nomor rekam medis, telepon, keluhan dan diagnosis. Nomor rekam medis operator disamarkan pada view terbatas. Tugas pendaftaran tetap memerlukan akses operator ke tabel pasien. `app_klinik` tidak menerima hak DDL, pengelolaan akun atau penulisan log audit. Trigger menggunakan hak pembuatnya. Pastikan akun pembuat view dan trigger tersedia juga sesudah pemulihan.

### Batas aplikasi

- Endpoint memeriksa token, peran dan status aktif akun. Sesi berakhir setelah satu jam atau saat logout. Menutup atau memuat ulang tab menghilangkan token di browser. Jalankan satu proses API karena sesi berada di memori.
- Admin web mengelola pasien dan obat. Operator mendaftarkan pasien, mengubah kontak dan penjamin, membaca obat dan memproses resep. Manajer hanya membuka dasbor, daftar kunjungan tersamar dan laporan. Hak MySQL `usr_admin` untuk praktikum lebih luas dari menu admin web.
- Telepon disimpan sebagai nonce acak 12 byte, ciphertext dan tag autentikasi AES-256-GCM. Hash Argon2id memakai salt acak per akun, dua iterasi, memori 19.456 KiB, paralelisme satu. Kata sandi bersama hanya untuk akun latihan generator.
- Setiap transaksi mengisi `@current_user_id` dari token dan memeriksa ulang peran. Enam trigger mencatat aksi pasien, perubahan harga atau stok, perubahan kunjungan dan akun. Nilai telepon serta sandi tidak ditulis ke audit. Variabel sesi hanya dipercaya di jalur aplikasi. DBA yang memiliki akses SQL langsung perlu diawasi terpisah.

## Tiga ancaman CIA

| Risiko | Dampak pada klinik | Pengendalian dan bukti |
| --- | --- | --- |
| Kerahasiaan · akses laporan berlebih | Identitas dan nomor pasien dapat terbaca oleh pemakai laporan | View, penolakan API 403, pemeriksaan hak tabel, enkripsi dan penyimpanan kunci terpisah |
| Integritas · dua petugas menyimpan resep yang sama | Stok berkurang ganda dan riwayat obat salah | Kunci baris, status, batas unik, rollback, audit dan uji serentak |
| Ketersediaan · koneksi penuh atau data terhapus | Pendaftaran dan pemberian obat terhenti | Pool terbatas, tenggat tunggu, monitoring, backup penuh dan PITR |

## Pemeriksaan parameter masukan

`uji_akses.py` membandingkan penulisan literal nama fiktif `O'Neil` yang salah dengan `PREPARE` dan `EXECUTE ... USING`. Periksa kode 1064 pada kasus pertama dan nilai utuh pada kasus kedua. `uji_api.py` menguji nama berapostrof lewat formulir, penyimpanan dan pencarian. Pengujian ini memeriksa pemisahan data dan sintaks. Demonstrasi eksploitasi SQL injection yang diminta di panduan masih belum dibuktikan.

Backend memakai `mysql2.execute` dengan placeholder `?` untuk nilai. Nama tabel dan kolom berasal dari daftar internal. LIKE memakai escape eksplisit. Page dan size divalidasi sebelum digunakan dalam LIMIT dan OFFSET. Skrip pengujian membandingkan literal berapostrof dengan PREPARE dan EXECUTE USING di MySQL.

[Dokumentasi role MySQL](https://dev.mysql.com/doc/refman/8.0/en/roles.html) · [Pedoman parameter SQL OWASP](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)
