const path = require('node:path');
require('./config/db');
const express = require('express');
const { Galat } = require('./config/util');

const app = express();
app.disable('x-powered-by');
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
}, express.json({ limit: '32kb' }), require('./routes'));
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan.' }));
app.use(express.static(path.join(__dirname, '../frontend')));

const DB_ERROR = {
  ER_DUP_ENTRY: [409, 'Data sudah ada'],
  ER_ROW_IS_REFERENCED_2: [409, 'Data masih dipakai, tidak bisa dihapus'],
  ER_ROW_IS_REFERENCED: [409, 'Data masih dipakai, tidak bisa dihapus'],
  ER_NO_REFERENCED_ROW_2: [400, 'Data rujukan tidak ditemukan'],
  ER_CHECK_CONSTRAINT_VIOLATED: [400, 'Nilai tidak sesuai aturan'],
  ER_DATA_TOO_LONG: [400, 'Teks terlalu panjang'],
  ER_TRUNCATED_WRONG_VALUE: [400, 'Format nilai salah'],
  ER_WARN_DATA_OUT_OF_RANGE: [400, 'Angka di luar batas'],
  ER_BAD_NULL_ERROR: [400, 'Kolom wajib belum diisi'],
  ER_LOCK_DEADLOCK: [409, 'Transaksi bersamaan. Coba lagi.'],
  ER_LOCK_WAIT_TIMEOUT: [409, 'Data sedang dipakai. Coba lagi.'],
};
app.use((err, req, res, next) => {
  if (err instanceof Galat) return res.status(err.status).json({ message: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON tidak valid.' });
  if (err.status === 413) return res.status(413).json({ message: 'Permintaan terlalu besar.' });
  const [status, message] = DB_ERROR[err.code] || [500, 'Kesalahan server'];
  if (status === 500) console.error('Kesalahan API:', err.code || err.name);
  res.status(status).json({ message });
});

const port = Number(process.env.PORT || 3000);
if (require.main === module) {
  app.listen(port, '127.0.0.1', () => console.log(`Klinik berjalan di http://127.0.0.1:${port}`));
}
module.exports = app;
