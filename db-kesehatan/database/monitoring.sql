-- Jalankan sebelum dan sesudah setiap tingkat beban JMeter pada server uji.
USE db_kesehatan;
SELECT NOW(3) AS waktu, VERSION() AS versi_mysql, @@max_connections AS batas_koneksi,
       @@slow_query_log AS log_lambat, @@long_query_time AS ambang_detik;

SHOW GLOBAL STATUS WHERE Variable_name IN
    ('Uptime', 'Threads_connected', 'Threads_running', 'Max_used_connections',
     'Innodb_row_lock_waits', 'Innodb_row_lock_time', 'Slow_queries');

-- Bandingkan dua hasil setelah semua transaksi pada tahap tersebut selesai.
-- Berlaku saat hanya penjualan resep yang mengubah stok dan harga tetap.
SELECT NOW(3) AS waktu, SUM(stok) AS total_stok, MIN(stok) AS stok_terendah,
       SUM(stok < 0) AS stok_negatif FROM obat;
SELECT COUNT(*) AS baris_resep, COUNT(DISTINCT kunjungan_id) AS kunjungan_dengan_resep,
       SUM(jumlah) AS jumlah_obat, SUM(jumlah * harga_satuan) AS nilai_obat FROM resep;
SELECT COUNT(*) AS jumlah_kunjungan, SUM(status='selesai') AS selesai,
       SUM(CASE WHEN status='selesai' THEN biaya ELSE 0 END) AS total_jasa FROM kunjungan;
