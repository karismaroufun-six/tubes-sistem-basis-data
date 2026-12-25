USE db_kesehatan;

DROP USER IF EXISTS 'app_klinik'@'localhost';
DROP USER IF EXISTS 'usr_admin'@'localhost';
DROP USER IF EXISTS 'usr_operator'@'localhost';
DROP USER IF EXISTS 'usr_manajer'@'localhost';

DROP ROLE IF EXISTS 'role_admin', 'role_operator', 'role_manajer';

CREATE ROLE 'role_admin', 'role_operator', 'role_manajer';

GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.users TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.pasien TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.dokter TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.obat TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.kunjungan TO 'role_admin';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.resep TO 'role_admin';
GRANT SELECT, INSERT ON db_kesehatan.audit_log TO 'role_admin';

GRANT SELECT, INSERT ON db_kesehatan.pasien TO 'role_operator';
GRANT UPDATE (alamat, kota, telepon, penjamin) ON db_kesehatan.pasien TO 'role_operator';
GRANT SELECT ON db_kesehatan.dokter TO 'role_operator';
GRANT SELECT ON db_kesehatan.obat TO 'role_operator';
GRANT UPDATE (stok) ON db_kesehatan.obat TO 'role_operator';
GRANT SELECT, INSERT, UPDATE (diagnosa, keluhan, kode_icd, status) ON db_kesehatan.kunjungan TO 'role_operator';
GRANT SELECT, INSERT ON db_kesehatan.resep TO 'role_operator';
GRANT INSERT ON db_kesehatan.audit_log TO 'role_operator';

GRANT SELECT ON db_kesehatan.kunjungan TO 'role_manajer';
GRANT SELECT ON db_kesehatan.resep TO 'role_manajer';
GRANT SELECT ON db_kesehatan.obat TO 'role_manajer';
GRANT SELECT ON db_kesehatan.audit_log TO 'role_manajer';

CREATE USER 'app_klinik'@'localhost' IDENTIFIED BY 'AppKlinik#2026!';
CREATE USER 'usr_admin'@'localhost' IDENTIFIED BY 'AdminKlinik#2026!';
CREATE USER 'usr_operator'@'localhost' IDENTIFIED BY 'OperatorKlinik#2026!';
CREATE USER 'usr_manajer'@'localhost' IDENTIFIED BY 'ManajerKlinik#2026!';

GRANT SELECT, INSERT, UPDATE, DELETE ON db_kesehatan.* TO 'app_klinik'@'localhost' WITH GRANT OPTION;

GRANT 'role_admin' TO 'usr_admin'@'localhost';
SET DEFAULT ROLE 'role_admin' TO 'usr_admin'@'localhost';

GRANT 'role_operator' TO 'usr_operator'@'localhost';
SET DEFAULT ROLE 'role_operator' TO 'usr_operator'@'localhost';

GRANT 'role_manajer' TO 'usr_manajer'@'localhost';
SET DEFAULT ROLE 'role_manajer' TO 'usr_manajer'@'localhost';

REVOKE GRANT OPTION ON db_kesehatan.* FROM 'app_klinik'@'localhost';

FLUSH PRIVILEGES;
