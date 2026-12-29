const { pool } = require('../config/db');
const { angka } = require('../config/util');

// istilah di layar -> istilah di database
const STATUS = { Selesai: 'selesai', Menunggu: 'terdaftar', Batal: 'batal' };

exports.cari = async (req, res) => {
  const page = angka(req.query.page || 1, 'page');
  const size = Math.min(angka(req.query.size || 10, 'size'), 100);
  const q = String(req.query.q || '').trim();
  const status = String(req.query.status || '');
  const syarat = [], nilai = [];

  if (status) { syarat.push('k.status = ?'); nilai.push(STATUS[status] || status); }
  if (/^\d+$/.test(q)) { syarat.push('k.id = ?'); nilai.push(q); }
  else if (q) { syarat.push('(p.nama LIKE ? OR k.jenis LIKE ?)'); nilai.push(q + '%', q + '%'); }

  const dari = 'FROM kunjungan k JOIN pasien p ON p.id = k.pasien_id' +
    (syarat.length ? ' WHERE ' + syarat.join(' AND ') : '');
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total ${dari}`, nilai);
  // size dan page sudah dipastikan bilangan bulat, jadi aman disisipkan
  const [rows] = await pool.execute(
    `SELECT k.id, DATE(k.tanggal) AS tgl, p.nama AS pasien, k.jenis, k.biaya,
       CASE k.status WHEN 'terdaftar' THEN 'Menunggu' WHEN 'selesai' THEN 'Selesai' ELSE 'Batal' END AS status
     ${dari} ORDER BY k.tanggal DESC, k.id DESC LIMIT ${size} OFFSET ${(page - 1) * size}`, nilai);
  res.json({ total, rows });
};
