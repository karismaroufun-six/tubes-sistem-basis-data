-- Jalankan sekali melalui siapkan.py pada server latihan baru.
USE db_kesehatan;

CREATE ROLE 'role_admin', 'role_operator', 'role_manajer';
CREATE USER 'app_klinik'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'usr_admin'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'usr_operator'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'usr_manajer'@'localhost' IDENTIFIED BY RANDOM PASSWORD;

GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.users TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.pasien TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.dokter TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.obat TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.kunjungan TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.resep TO 'role_admin';
GRANT SELECT ON db_kesehatan.audit_log TO 'role_admin';

GRANT SELECT, INSERT ON db_kesehatan.pasien TO 'role_operator';
GRANT UPDATE (alamat, kota, telepon, penjamin) ON db_kesehatan.pasien TO 'role_operator';
GRANT SELECT ON db_kesehatan.dokter TO 'role_operator';
GRANT SELECT ON db_kesehatan.obat TO 'role_operator';
GRANT UPDATE (stok) ON db_kesehatan.obat TO 'role_operator';
GRANT SELECT, INSERT, UPDATE (diagnosa, keluhan, kode_icd, status) ON db_kesehatan.kunjungan TO 'role_operator';
GRANT SELECT, INSERT ON db_kesehatan.resep TO 'role_operator';

GRANT SELECT ON db_kesehatan.obat TO 'role_manajer';

GRANT SELECT (id, username, password_hash, peran, aktif) ON db_kesehatan.users TO 'app_klinik'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.pasien TO 'app_klinik'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.obat TO 'app_klinik'@'localhost';
GRANT SELECT, UPDATE (status) ON db_kesehatan.kunjungan TO 'app_klinik'@'localhost';
GRANT SELECT (kunjungan_id, jumlah, harga_satuan), INSERT ON db_kesehatan.resep TO 'app_klinik'@'localhost';

GRANT 'role_admin' TO 'usr_admin'@'localhost';
SET DEFAULT ROLE 'role_admin' TO 'usr_admin'@'localhost';
GRANT 'role_operator' TO 'usr_operator'@'localhost';
SET DEFAULT ROLE 'role_operator' TO 'usr_operator'@'localhost';
GRANT 'role_manajer' TO 'usr_manajer'@'localhost';
SET DEFAULT ROLE 'role_manajer' TO 'usr_manajer'@'localhost';
