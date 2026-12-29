const { pool } = require('../config/db');
const { angka, Galat } = require('../config/util');

// Hitung jasa dan obat pada satu snapshot. Satu kunjungan bisa memiliki beberapa item.
exports.bulanan = async (req, res) => {
  let tahun = req.query.tahun;
  if (!tahun) {
    const [[r]] = await pool.execute('SELECT YEAR(MAX(tanggal)) AS t FROM kunjungan');
    tahun = r.t || new Date().getFullYear();
  }
  tahun = angka(tahun, 'tahun');
  if (tahun < 1900 || tahun > 9998) throw new Galat(400, 'Tahun tidak valid.');
  const rentang = [`${tahun}-01-01`, `${tahun + 1}-01-01`];
  const filter = "k.status = 'selesai' AND k.tanggal >= ? AND k.tanggal < ?";
  const [rows] = await pool.execute(
    `SELECT bulan, SUM(n) AS kunjungan, SUM(rp) AS pendapatan FROM (
       SELECT MONTH(k.tanggal) AS bulan, COUNT(*) AS n, SUM(k.biaya) AS rp
         FROM kunjungan k WHERE ${filter} GROUP BY bulan
       UNION ALL
       SELECT MONTH(k.tanggal) AS bulan, 0 AS n, SUM(r.jumlah * r.harga_satuan) AS rp
         FROM resep r JOIN kunjungan k ON k.id = r.kunjungan_id WHERE ${filter} GROUP BY bulan
     ) per_bulan GROUP BY bulan`, [...rentang, ...rentang]);
  const hasil = Array.from({ length: 12 }, () => ({ kunjungan: 0, pendapatan: 0 }));
  rows.forEach(x => { hasil[x.bulan - 1] = { kunjungan: Number(x.kunjungan), pendapatan: Number(x.pendapatan) }; });
  res.json(hasil);
};
