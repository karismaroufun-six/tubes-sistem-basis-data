USE db_kesehatan;

CREATE OR REPLACE VIEW v_pasien_terbatas AS
SELECT
    id,
    CONCAT(LEFT(no_rm, 4), '****', RIGHT(no_rm, 2)) AS no_rm_samaran,
    nama,
    jenis_kelamin,
    TIMESTAMPDIFF(YEAR, tgl_lahir, CURDATE()) AS umur,
    gol_darah,
    kota,
    penjamin,
    tgl_daftar
FROM pasien;

CREATE OR REPLACE VIEW v_dokter_publik AS
SELECT
    id,
    no_str,
    nama,
    spesialis,
    tarif,
    tgl_bergabung
FROM dokter;

CREATE OR REPLACE VIEW v_users_aman AS
SELECT
    id,
    username,
    nama,
    peran,
    aktif,
    dibuat_pada
FROM users;

CREATE OR REPLACE VIEW v_laporan_kunjungan_manajer AS
SELECT
    k.id AS kunjungan_id,
    k.no_kunjungan,
    k.tanggal,
    k.jenis,
    p.jenis_kelamin,
    p.penjamin,
    d.nama AS nama_dokter,
    d.spesialis,
    k.kode_icd,
    k.diagnosa,
    k.biaya,
    k.status
FROM kunjungan k
JOIN pasien p ON k.pasien_id = p.id
JOIN dokter d ON k.dokter_id = d.id;

GRANT SELECT ON db_kesehatan.v_pasien_terbatas TO 'role_operator', 'role_manajer';
GRANT SELECT ON db_kesehatan.v_dokter_publik TO 'role_operator', 'role_manajer';
GRANT SELECT ON db_kesehatan.v_users_aman TO 'role_manajer';
GRANT SELECT ON db_kesehatan.v_laporan_kunjungan_manajer TO 'role_manajer';

FLUSH PRIVILEGES;
