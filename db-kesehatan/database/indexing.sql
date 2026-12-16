USE db_kesehatan;

-- cek jumlah baris dan ukuran tabel
SET @expiry_awal = @@SESSION.information_schema_stats_expiry;
SET SESSION information_schema_stats_expiry = 0;

WITH jumlah AS (
    SELECT 'users' AS nama, COUNT(*) AS baris FROM users
    UNION ALL SELECT 'pasien', COUNT(*) FROM pasien
    UNION ALL SELECT 'dokter', COUNT(*) FROM dokter
    UNION ALL SELECT 'obat', COUNT(*) FROM obat
    UNION ALL SELECT 'kunjungan', COUNT(*) FROM kunjungan
    UNION ALL SELECT 'resep', COUNT(*) FROM resep
    UNION ALL SELECT 'audit_log', COUNT(*) FROM audit_log
)
SELECT j.nama, j.baris, t.data_length AS data_byte, t.index_length AS indeks_byte,
       ROUND((t.data_length + t.index_length) / 1048576, 2) AS total_mib
FROM jumlah AS j
JOIN information_schema.tables AS t
  ON t.table_schema = DATABASE() AND t.table_name = j.nama
ORDER BY j.baris DESC, j.nama;

-- buat indeks resep
SET @ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'resep'
      AND index_name = 'idx_resep_jumlah_lama'
), 'DO 0', 'CREATE INDEX idx_resep_jumlah_lama ON resep (jumlah, lama_hari)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- buat indeks jenis dan tanggal kunjungan
SET @ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'kunjungan'
      AND index_name = 'idx_kunjungan_jenis_tanggal'
), 'DO 0', 'CREATE INDEX idx_kunjungan_jenis_tanggal ON kunjungan (jenis, tanggal, id)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- buat indeks tanggal kunjungan
SET @ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'kunjungan'
      AND index_name = 'idx_kunjungan_tanggal'
), 'DO 0', 'CREATE INDEX idx_kunjungan_tanggal ON kunjungan (tanggal, id)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- buat indeks obat
SET @ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'obat'
      AND index_name = 'idx_obat_golongan_harga'
), 'DO 0', 'CREATE INDEX idx_obat_golongan_harga ON obat (golongan, harga)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- tampilkan daftar indeks
SELECT table_name AS tabel, index_name AS indeks,
       GROUP_CONCAT(column_name ORDER BY seq_in_index SEPARATOR ', ') AS kolom,
       IF(non_unique = 0, 'Ya', 'Tidak') AS unik, is_visible AS terlihat
FROM information_schema.statistics
WHERE table_schema = DATABASE()
GROUP BY table_name, index_name, non_unique, is_visible
ORDER BY table_name, index_name;

SET SESSION information_schema_stats_expiry = @expiry_awal;

-- uji indeks resep
SELECT 'Q1 | Resep berdasarkan jumlah dan lama hari' AS pengujian;
EXPLAIN /*!80018 ANALYZE */ SELECT id, kunjungan_id, obat_id
FROM resep IGNORE INDEX (idx_resep_jumlah_lama)
WHERE jumlah = 3 AND lama_hari = 3;
EXPLAIN /*!80018 ANALYZE */ SELECT id, kunjungan_id, obat_id
FROM resep
WHERE jumlah = 3 AND lama_hari = 3;

-- uji indeks kunjungan
SELECT 'Q2 | Halaman pertama kunjungan IGD selama 30 hari terakhir dalam data' AS pengujian;
SET @akhir = (SELECT DATE(MAX(tanggal)) + INTERVAL 1 DAY FROM kunjungan);
SET @awal = @akhir - INTERVAL 30 DAY;
EXPLAIN /*!80018 ANALYZE */ SELECT id, no_kunjungan, tanggal, biaya, status
FROM kunjungan IGNORE INDEX (idx_kunjungan_jenis_tanggal, idx_kunjungan_tanggal)
WHERE jenis = 'IGD' AND tanggal >= @awal AND tanggal < @akhir
ORDER BY tanggal DESC, id DESC LIMIT 25;
EXPLAIN /*!80018 ANALYZE */ SELECT id, no_kunjungan, tanggal, biaya, status
FROM kunjungan
WHERE jenis = 'IGD' AND tanggal >= @awal AND tanggal < @akhir
ORDER BY tanggal DESC, id DESC LIMIT 25;

-- uji indeks obat
SELECT 'Q3 | Katalog obat berdasarkan golongan dan harga' AS pengujian;
EXPLAIN /*!80018 ANALYZE */ SELECT id, nama, harga
FROM obat IGNORE INDEX (idx_obat_golongan_harga)
WHERE golongan = 'Antibiotik' AND harga < 15000;
EXPLAIN /*!80018 ANALYZE */ SELECT id, nama, harga
FROM obat
WHERE golongan = 'Antibiotik' AND harga < 15000;

-- uji indeks pasien
SELECT 'Q4 | Awalan nomor rekam medis' AS pengujian;
EXPLAIN /*!80018 ANALYZE */ SELECT id, no_rm, nama
FROM pasien IGNORE INDEX (uq_pasien_no_rm)
WHERE no_rm LIKE 'RM-00050%';
EXPLAIN /*!80018 ANALYZE */ SELECT id, no_rm, nama
FROM pasien
WHERE no_rm LIKE 'RM-00050%';

-- uji indeks dokter
SELECT 'Q5 | Pencarian tepat nomor STR' AS pengujian;
EXPLAIN /*!80018 ANALYZE */ SELECT id, no_str, nama
FROM dokter IGNORE INDEX (uq_dokter_no_str)
WHERE no_str = 'STR-0005000';
EXPLAIN /*!80018 ANALYZE */ SELECT id, no_str, nama
FROM dokter
WHERE no_str = 'STR-0005000';

-- cek sebaran kunjungan
SELECT jenis, status, COUNT(*) AS jumlah
FROM kunjungan GROUP BY jenis, status ORDER BY jenis, status;

-- cek relasi kunjungan
SELECT COUNT(*) AS kunjungan_yatim
FROM kunjungan k
LEFT JOIN pasien p ON p.id = k.pasien_id
LEFT JOIN dokter d ON d.id = k.dokter_id
LEFT JOIN users u ON u.id = k.petugas_id
WHERE p.id IS NULL OR d.id IS NULL OR u.id IS NULL;

-- cek relasi resep
SELECT COUNT(*) AS resep_yatim
FROM resep r
LEFT JOIN kunjungan k ON k.id = r.kunjungan_id
LEFT JOIN obat o ON o.id = r.obat_id
WHERE k.id IS NULL OR o.id IS NULL;

-- cek relasi audit_log
SELECT COUNT(*) AS audit_yatim
FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
WHERE u.id IS NULL;
