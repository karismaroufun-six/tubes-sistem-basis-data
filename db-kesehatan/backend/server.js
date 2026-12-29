require('./config/db');
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors(), express.json());
// TODO: pasang login dan middleware hak akses dari Aditya DI SINI, sebelum routes
app.use('/api', require('./routes'));

const DB_ERROR = {
  ER_DUP_ENTRY: [409, 'Data sudah ada'],
  ER_ROW_IS_REFERENCED_2: [409, 'Data masih dipakai, tidak bisa dihapus'],
  ER_ROW_IS_REFERENCED: [409, 'Data masih dipakai, tidak bisa dihapus'],
  ER_NO_REFERENCED_ROW_2: [400, 'Data rujukan tidak ditemukan'],
  ER_CHECK_CONSTRAINT_VIOLATED: [400, 'Nilai tidak sesuai aturan'],
  ER_DATA_TOO_LONG: [400, 'Teks terlalu panjang'],
  ER_TRUNCATED_WRONG_VALUE: [400, 'Format nilai salah'],
  ER_WARN_DATA_OUT_OF_RANGE: [400, 'Angka di luar batas'],
};
app.use((err, req, res, next) => {
  const [status, message] = DB_ERROR[err.code] || [err.status || 500, err.message];
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? 'Kesalahan server' : message });
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`API jalan di http://localhost:${port}/api`));
