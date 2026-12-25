USE db_kesehatan;

INSERT IGNORE INTO users (id, username, nama, password_hash, peran, aktif)
VALUES (1, 'system_admin', 'Administrator Sistem', '$2b$12$ContohHashDefaultSistemKlinik2026', 'admin', 1);

DROP TRIGGER IF EXISTS trg_audit_pasien_insert;
DROP TRIGGER IF EXISTS trg_audit_pasien_update;
DROP TRIGGER IF EXISTS trg_audit_pasien_delete;
DROP TRIGGER IF EXISTS trg_audit_obat_update;
DROP TRIGGER IF EXISTS trg_audit_kunjungan_update;
DROP TRIGGER IF EXISTS trg_audit_users_update;

DELIMITER $$

CREATE TRIGGER trg_audit_pasien_insert
AFTER INSERT ON pasien
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, aksi, nama_tabel, record_id, perubahan)
    VALUES (
        COALESCE(@current_user_id, 1),
        'INSERT',
        'pasien',
        NEW.id,
        JSON_OBJECT(
            'no_rm', NEW.no_rm,
            'nama', NEW.nama,
            'penjamin', NEW.penjamin,
            'keterangan', 'Registrasi pasien baru'
        )
    );
END$$

CREATE TRIGGER trg_audit_pasien_update
AFTER UPDATE ON pasien
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, aksi, nama_tabel, record_id, perubahan)
    VALUES (
        COALESCE(@current_user_id, 1),
        'UPDATE',
        'pasien',
        NEW.id,
        JSON_OBJECT(
            'no_rm', NEW.no_rm,
            'penjamin_lama', OLD.penjamin,
            'penjamin_baru', NEW.penjamin,
            'kota_lama', OLD.kota,
            'kota_baru', NEW.kota,
            'telepon_diubah', IF(OLD.telepon <=> NEW.telepon, 'TIDAK', 'YA')
        )
    );
END$$

CREATE TRIGGER trg_audit_pasien_delete
AFTER DELETE ON pasien
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, aksi, nama_tabel, record_id, perubahan)
    VALUES (
        COALESCE(@current_user_id, 1),
        'DELETE',
        'pasien',
        OLD.id,
        JSON_OBJECT(
            'no_rm', OLD.no_rm,
            'nama', OLD.nama,
            'keterangan', 'Data pasien dihapus'
        )
    );
END$$

CREATE TRIGGER trg_audit_obat_update
AFTER UPDATE ON obat
FOR EACH ROW
BEGIN
    IF OLD.stok <> NEW.stok OR OLD.harga <> NEW.harga THEN
        INSERT INTO audit_log (user_id, aksi, nama_tabel, record_id, perubahan)
        VALUES (
            COALESCE(@current_user_id, 1),
            'UPDATE',
            'obat',
            NEW.id,
            JSON_OBJECT(
                'kode_obat', NEW.kode,
                'stok_lama', OLD.stok,
                'stok_baru', NEW.stok,
                'harga_lama', OLD.harga,
                'harga_baru', NEW.harga
            )
        );
    END IF;
END$$

CREATE TRIGGER trg_audit_kunjungan_update
AFTER UPDATE ON kunjungan
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, aksi, nama_tabel, record_id, perubahan)
    VALUES (
        COALESCE(@current_user_id, 1),
        'UPDATE',
        'kunjungan',
        NEW.id,
        JSON_OBJECT(
            'no_kunjungan', NEW.no_kunjungan,
            'status_lama', OLD.status,
            'status_baru', NEW.status,
            'diagnosa_baru', NEW.diagnosa
        )
    );
END$$

CREATE TRIGGER trg_audit_users_update
AFTER UPDATE ON users
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, aksi, nama_tabel, record_id, perubahan)
    VALUES (
        COALESCE(@current_user_id, 1),
        'UPDATE',
        'users',
        NEW.id,
        JSON_OBJECT(
            'username', NEW.username,
            'peran_lama', OLD.peran,
            'peran_baru', NEW.peran,
            'aktif_lama', OLD.aktif,
            'aktif_baru', NEW.aktif,
            'password_diubah', IF(OLD.password_hash <> NEW.password_hash, 'YA', 'TIDAK')
        )
    );
END$$

DELIMITER ;
