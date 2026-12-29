-- Setiap bagian dijalankan dengan akun yang tertulis. uji_akses.py menguji otomatis.
USE db_kesehatan;
SELECT CURRENT_USER(), CURRENT_ROLE();

-- usr_operator. Dua perintah terakhir harus ditolak dengan 1143 dan 1142.
START TRANSACTION;
SET @current_user_id = 3;
SELECT no_rm_samaran, umur FROM v_pasien_terbatas LIMIT 1;
UPDATE pasien SET kota = 'Surabaya' WHERE id = 1;
ROLLBACK;
UPDATE pasien SET no_rm = no_rm WHERE id = 1;
SELECT username FROM users LIMIT 1;

-- usr_manajer. Akses hanya ke laporan dan view yang diizinkan.
SELECT * FROM v_laporan_kunjungan_manajer LIMIT 1;
SELECT id FROM pasien LIMIT 1;
UPDATE obat SET stok = stok WHERE id = 1;

-- usr_admin. Log audit hanya boleh dibaca.
SELECT id, username, peran, aktif FROM users LIMIT 1;
SELECT id, waktu, aksi FROM audit_log ORDER BY id DESC LIMIT 1;
DELETE FROM audit_log WHERE 1 = 0;
