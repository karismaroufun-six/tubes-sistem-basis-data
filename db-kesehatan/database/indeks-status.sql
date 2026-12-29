-- Untuk antrean dan laporan kunjungan per tahun pada aplikasi.
USE db_kesehatan;
CREATE INDEX idx_status_tanggal_biaya ON kunjungan (status, tanggal, id, biaya);
