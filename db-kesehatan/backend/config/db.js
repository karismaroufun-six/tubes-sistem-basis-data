const path = require('node:path');
require('dotenv').config({ path: process.env.KLINIK_CONFIG
  ? path.join(process.env.KLINIK_CONFIG, '.env') : path.join(__dirname, '../../../.env') });
const mysql = require('mysql2/promise');

const user = process.env.DB_USER || 'app_klinik';
if (user !== 'app_klinik' || !process.env.DB_PASSWORD) {
  throw new Error('Siapkan .env aplikasi dengan akun app_klinik. Lihat README.md.');
}
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'db_kesehatan',
  connectionLimit: 20,
  queueLimit: 100,
  dateStrings: true,
  decimalNumbers: true,
});

// Setiap penulisan memakai identitas akun yang lolos autentikasi.
async function transaksi(userId, kerja) {
  if (!Number.isSafeInteger(userId) || userId < 1) throw new Error('Identitas audit tidak valid.');
  const conn = await pool.getConnection();
  try {
    await conn.execute('SET @current_user_id = ?', [userId]);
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
