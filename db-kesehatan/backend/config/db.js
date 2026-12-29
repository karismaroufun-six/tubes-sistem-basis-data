const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../../.env') });
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'app_klinik',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'db_kesehatan',
  connectionLimit: 20,
  // MySQL 8 lokal tanpa TLS butuh ini; jangan aktif untuk server jarak jauh
  allowPublicKeyRetrieval: ['127.0.0.1', 'localhost'].includes(process.env.DB_HOST || '127.0.0.1'),
  dateStrings: true,
  decimalNumbers: true,
});

// Jalankan beberapa query sebagai satu transaksi
async function transaksi(userId, kerja) {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET @current_user_id = ?', [userId || 1]); // dipakai trigger audit
    await conn.beginTransaction();
    const hasil = await kerja(conn);
    await conn.commit();
    return hasil;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
module.exports = { pool, transaksi };
