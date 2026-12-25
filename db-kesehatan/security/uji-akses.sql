SELECT CURRENT_USER(), CURRENT_ROLE();
SELECT * FROM v_pasien_terbatas LIMIT 5;
UPDATE pasien SET kota = 'Surabaya' WHERE id = 1;
UPDATE pasien SET no_rm = 'RM-PALSU-001' WHERE id = 1;
DELETE FROM pasien WHERE id = 1;
SELECT * FROM users;

SELECT CURRENT_USER(), CURRENT_ROLE();
SELECT * FROM v_laporan_kunjungan_manajer LIMIT 5;
SELECT * FROM audit_log ORDER BY waktu DESC LIMIT 5;
SELECT * FROM pasien LIMIT 5;
UPDATE obat SET stok = 999 WHERE id = 1;

SELECT CURRENT_USER(), CURRENT_ROLE();
SELECT id, username, peran, aktif FROM users;
SELECT * FROM audit_log ORDER BY waktu DESC LIMIT 10;
