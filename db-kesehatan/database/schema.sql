-- create database
CREATE DATABASE IF NOT EXISTS db_kesehatan
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE db_kesehatan;

-- create table users
CREATE TABLE users (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username        VARCHAR(50) NOT NULL,
    nama            VARCHAR(100) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL COMMENT 'Hash Argon2id atau bcrypt dari backend',
    peran           VARCHAR(15) NOT NULL,
    aktif           TINYINT UNSIGNED NOT NULL DEFAULT 1,
    dibuat_pada     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT ck_users_peran CHECK (peran IN ('admin', 'operator', 'manajer')),
    CONSTRAINT ck_users_aktif CHECK (aktif IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- create table pasien
CREATE TABLE pasien (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    no_rm           VARCHAR(20) NOT NULL,
    nama            VARCHAR(100) NOT NULL,
    jenis_kelamin   CHAR(1) NOT NULL,
    tgl_lahir       DATE NOT NULL,
    gol_darah       VARCHAR(3),
    alamat          VARCHAR(150),
    kota            VARCHAR(50),
    telepon         VARBINARY(255) COMMENT 'Hasil enkripsi oleh backend',
    penjamin        VARCHAR(30) NOT NULL,
    tgl_daftar      DATE NOT NULL,

    CONSTRAINT uq_pasien_no_rm UNIQUE (no_rm),
    CONSTRAINT ck_pasien_jenis_kelamin CHECK (jenis_kelamin IN ('L', 'P')),
    CONSTRAINT ck_pasien_gol_darah CHECK (gol_darah IN ('A', 'B', 'AB', 'O')),
    CONSTRAINT ck_pasien_tanggal CHECK (tgl_daftar >= tgl_lahir),
    INDEX idx_pasien_nama (nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- create table dokter
CREATE TABLE dokter (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    no_str          VARCHAR(20) NOT NULL,
    nama            VARCHAR(100) NOT NULL,
    spesialis       VARCHAR(50) NOT NULL,
    telepon         VARBINARY(255) COMMENT 'Hasil enkripsi oleh backend',
    tarif           DECIMAL(12,2) NOT NULL,
    tgl_bergabung   DATE NOT NULL,

    CONSTRAINT uq_dokter_no_str UNIQUE (no_str),
    CONSTRAINT ck_dokter_tarif CHECK (tarif >= 0),
    INDEX idx_dokter_spesialis_nama (spesialis, nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- create table obat
CREATE TABLE obat (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kode            VARCHAR(20) NOT NULL,
    nama            VARCHAR(100) NOT NULL,
    golongan        VARCHAR(50) NOT NULL,
    produsen        VARCHAR(60) NOT NULL,
    no_batch        VARCHAR(20) NOT NULL,
    satuan          VARCHAR(20) NOT NULL,
    harga           DECIMAL(12,2) NOT NULL,
    stok            INT UNSIGNED NOT NULL DEFAULT 0,
    tgl_kadaluarsa  DATE NOT NULL,

    CONSTRAINT uq_obat_kode UNIQUE (kode),
    CONSTRAINT ck_obat_harga CHECK (harga >= 0),
    INDEX idx_obat_golongan_harga (golongan, harga)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- create table kunjungan
CREATE TABLE kunjungan (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    no_kunjungan    VARCHAR(30) NOT NULL,
    pasien_id       INT UNSIGNED NOT NULL,
    dokter_id       INT UNSIGNED NOT NULL,
    petugas_id      INT UNSIGNED NOT NULL,
    tanggal         DATETIME NOT NULL,
    jenis           VARCHAR(20) NOT NULL,
    keluhan         VARCHAR(100),
    kode_icd        VARCHAR(10),
    diagnosa        VARCHAR(100),
    biaya           DECIMAL(12,2) NOT NULL COMMENT 'Biaya jasa tanpa obat',
    status          VARCHAR(20) NOT NULL DEFAULT 'terdaftar',

    CONSTRAINT uq_kunjungan_nomor UNIQUE (no_kunjungan),
    CONSTRAINT ck_kunjungan_jenis CHECK (jenis IN ('Rawat Jalan', 'Rawat Inap', 'IGD')),
    CONSTRAINT ck_kunjungan_biaya CHECK (biaya >= 0),
    CONSTRAINT ck_kunjungan_status CHECK (status IN ('terdaftar', 'selesai', 'batal')),
    INDEX idx_kunjungan_tanggal (tanggal, id),
    INDEX idx_kunjungan_jenis_tanggal (jenis, tanggal, id),
    INDEX idx_kunjungan_pasien_tanggal (pasien_id, tanggal),
    INDEX idx_kunjungan_dokter (dokter_id),
    INDEX idx_kunjungan_petugas (petugas_id),
    CONSTRAINT fk_kunjungan_pasien FOREIGN KEY (pasien_id)
        REFERENCES pasien (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_kunjungan_dokter FOREIGN KEY (dokter_id)
        REFERENCES dokter (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_kunjungan_petugas FOREIGN KEY (petugas_id)
        REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- create table resep
CREATE TABLE resep (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kunjungan_id    INT UNSIGNED NOT NULL,
    obat_id         INT UNSIGNED NOT NULL,
    jumlah          INT UNSIGNED NOT NULL,
    dosis           VARCHAR(20) NOT NULL,
    aturan_pakai    VARCHAR(30) NOT NULL,
    lama_hari       SMALLINT UNSIGNED NOT NULL,
    harga_satuan    DECIMAL(12,2) NOT NULL,

    CONSTRAINT uq_resep_kunjungan_obat UNIQUE (kunjungan_id, obat_id),
    CONSTRAINT ck_resep_jumlah CHECK (jumlah > 0),
    CONSTRAINT ck_resep_lama_hari CHECK (lama_hari > 0),
    CONSTRAINT ck_resep_harga CHECK (harga_satuan >= 0),
    INDEX idx_resep_obat (obat_id),
    INDEX idx_resep_jumlah_lama (jumlah, lama_hari),
    CONSTRAINT fk_resep_kunjungan FOREIGN KEY (kunjungan_id)
        REFERENCES kunjungan (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_resep_obat FOREIGN KEY (obat_id)
        REFERENCES obat (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- create table audit_log
CREATE TABLE audit_log (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id         INT UNSIGNED NOT NULL,
    waktu           DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    aksi            VARCHAR(10) NOT NULL,
    nama_tabel      VARCHAR(30) NOT NULL,
    record_id       INT UNSIGNED NOT NULL,
    perubahan       JSON NOT NULL COMMENT 'Ringkasan perubahan tanpa data sensitif',

    CONSTRAINT ck_audit_aksi CHECK (aksi IN ('INSERT', 'UPDATE', 'DELETE')),
    CONSTRAINT ck_audit_tabel CHECK (nama_tabel IN
        ('pasien', 'dokter', 'obat', 'kunjungan', 'resep', 'users')),
    INDEX idx_audit_user_waktu (user_id, waktu),
    INDEX idx_audit_objek_waktu (nama_tabel, record_id, waktu),
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
