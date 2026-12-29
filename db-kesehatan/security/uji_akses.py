"""Uji izin positif dan negatif tanpa menyimpan perubahan pada data klinik."""
import json
import pymysql
from siapkan import AKSES, connect


def uji(user, statements):
    with connect(user, passwords[user]) as db, db.cursor() as cur:
        cur.execute("SELECT CURRENT_ROLE()")
        print(user, cur.fetchone()[0])
        cur.execute("SET @current_user_id=3")
        for permit, sql in statements:
            try:
                cur.execute(sql)
                cur.fetchall()
            except pymysql.MySQLError as error:
                if permit or error.args[0] not in (1142, 1143):
                    raise
                print("DITOLAK", sql, "|", error.args[0], error.args[1])
            else:
                if not permit:
                    raise AssertionError("Izin terlalu luas untuk " + sql)
                print("DIIZINKAN", sql)
            finally:
                db.rollback()


def delegasi():
    with connect() as db, db.cursor() as cur:
        cur.execute("GRANT SELECT ON db_kesehatan.v_dokter_publik TO 'usr_admin'@'localhost' WITH GRANT OPTION")
        try:
            cur.execute("SHOW GRANTS FOR 'usr_admin'@'localhost'")
            assert any("WITH GRANT OPTION" in row[0] for row in cur.fetchall())
            print("GRANT OPTION sementara untuk v_dokter_publik berhasil.")
            uji("usr_admin", [(True,"SELECT id FROM v_dokter_publik LIMIT 1")])
        finally:
            cur.execute("REVOKE GRANT OPTION ON db_kesehatan.v_dokter_publik FROM 'usr_admin'@'localhost'")
            cur.execute("REVOKE SELECT ON db_kesehatan.v_dokter_publik FROM 'usr_admin'@'localhost'")
        cur.execute("SHOW GRANTS FOR 'usr_admin'@'localhost'")
        assert all("WITH GRANT OPTION" not in row[0] for row in cur.fetchall())
        print("REVOKE berhasil.")
        uji("usr_admin", [(False,"SELECT id FROM v_dokter_publik LIMIT 1")])


if __name__ == "__main__":
    passwords = json.loads(AKSES.read_text(encoding="utf-8"))
    uji("usr_admin", [
        (True,"SELECT username FROM users LIMIT 1"), (True,"SELECT aksi FROM audit_log LIMIT 1"),
        (True,"DELETE FROM obat WHERE 1=0"), (False,"DELETE FROM audit_log WHERE 1=0")])
    uji("usr_operator", [
        (True,"SELECT no_rm_samaran FROM v_pasien_terbatas LIMIT 1"),
        (True,"UPDATE pasien SET kota='Surabaya' WHERE id=1"),
        (True,"UPDATE obat SET stok=stok WHERE id=1"),
        (False,"UPDATE pasien SET no_rm=no_rm WHERE id=1"),
        (False,"SELECT username FROM users LIMIT 1"), (False,"DELETE FROM pasien WHERE 1=0"),
        (False,"UPDATE obat SET harga=harga WHERE 1=0")])
    uji("usr_manajer", [
        (True,"SELECT biaya FROM v_laporan_kunjungan_manajer LIMIT 1"),
        (True,"SELECT stok FROM obat LIMIT 1"), (False,"SELECT id FROM pasien LIMIT 1"),
        (False,"SELECT id FROM kunjungan LIMIT 1"), (False,"UPDATE obat SET stok=stok WHERE 1=0")])
    uji("app_klinik", [
        (True,"SELECT username FROM users LIMIT 1"), (True,"UPDATE kunjungan SET status=status WHERE 1=0"),
        (False,"UPDATE users SET aktif=0 WHERE 1=0"), (False,"DELETE FROM audit_log WHERE 1=0"),
        (False,"SELECT nama FROM users LIMIT 1")])
    # Uji dua arah per objek. Kondisi kosong tidak menyentuh baris pasien.
    pairs = [
        ("usr_admin","usr_operator","SELECT id FROM v_users_aman LIMIT 1"),
        ("usr_admin","usr_manajer","SELECT id FROM users LIMIT 1"),
        ("usr_admin","usr_operator","DELETE FROM pasien WHERE 1=0"),
        ("usr_admin","usr_operator","UPDATE dokter SET tarif=tarif WHERE 1=0"),
        ("usr_admin","usr_operator","UPDATE obat SET harga=harga WHERE 1=0"),
        ("usr_admin","usr_operator","DELETE FROM kunjungan WHERE 1=0"),
        ("usr_admin","usr_operator","DELETE FROM resep WHERE 1=0"),
        ("usr_admin","usr_operator","SELECT id FROM audit_log LIMIT 1"),
        ("usr_operator","usr_manajer","SELECT no_rm_samaran FROM v_pasien_terbatas LIMIT 1"),
        ("usr_operator","usr_manajer","UPDATE pasien SET kota='Solo' WHERE 1=0"),
        ("usr_operator","usr_manajer","SELECT nama FROM dokter LIMIT 1"),
        ("usr_operator","usr_manajer","UPDATE obat SET stok=stok WHERE 1=0"),
        ("usr_operator","usr_manajer","UPDATE kunjungan SET status=status WHERE 1=0"),
        ("usr_operator","usr_manajer","SELECT jumlah FROM resep LIMIT 1"),
        ("usr_manajer","usr_operator","SELECT biaya FROM v_laporan_kunjungan_manajer LIMIT 1"),
        ("usr_manajer","app_klinik","SELECT nama FROM v_dokter_publik LIMIT 1"),
        ("app_klinik","usr_manajer","SELECT username,peran FROM users LIMIT 1"),
        ("app_klinik","usr_manajer","UPDATE kunjungan SET status=status WHERE 1=0"),
        ("app_klinik","usr_manajer","DELETE FROM obat WHERE 1=0"),
        ("app_klinik","usr_manajer","SELECT no_rm FROM pasien LIMIT 1"),
        ("app_klinik","usr_manajer","INSERT INTO resep (kunjungan_id,obat_id,jumlah,dosis,aturan_pakai,lama_hari,harga_satuan) SELECT 1,1,1,'uji','uji',1,0 WHERE 1=0"),
    ]
    for positive,negative,sql in pairs:
        uji(positive,[(True,sql)])
        uji(negative,[(False,sql)])
    print(len(pairs),"pasangan izin berhasil diperiksa.")
    delegasi()
    # Nama dengan apostrof pada data contoh menguji pemisahan nilai dan sintaks.
    with connect("app_klinik",passwords["app_klinik"]) as db, db.cursor() as cur:
        contoh = "O'Neil"
        try:
            cur.execute("SELECT 'O'Neil' AS nama")
        except pymysql.MySQLError as error:
            assert error.args[0] == 1064
            print("Literal tanpa parameter ditolak dengan kode", error.args[0])
        else:
            raise AssertionError("Literal seharusnya tidak valid.")
        cur.execute("PREPARE cek_nama FROM 'SELECT ? AS nama'")
        cur.execute("SET @nama = %s", (contoh,))
        cur.execute("EXECUTE cek_nama USING @nama")
        assert cur.fetchone()[0] == contoh
        cur.execute("DEALLOCATE PREPARE cek_nama")
        print("Prepared statement mempertahankan nama dengan apostrof.")
