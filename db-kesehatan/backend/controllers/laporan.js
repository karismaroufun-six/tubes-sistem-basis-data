const { pool } = require('../config/db');
const { angka } = require('../config/util');

// 12 bulan: jumlah kunjungan selesai dan pendapatan (jasa + obat)
exports.bulanan = async (req, res) => {
  let tahun = req.query.tahun;
  if (!tahun) {
    const [[r]] = await pool.execute('SELECT YEAR(MAX(tanggal)) AS t FROM kunjungan');
    tahun = r.t || new Date().getFullYear();
  }
  tahun = angka(tahun, 'tahun');
  const rentang = [`${tahun}-01-01`, `${tahun + 1}-01-01`];
  const filter = "k.status = 'selesai' AND k.tanggal >= ? AND k.tanggal < ?";
  const [jasa] = await pool.execute(
    `SELECT MONTH(k.tanggal) AS bulan, COUNT(*) AS kunjungan, SUM(k.biaya) AS rp
     FROM kunjungan k WHERE ${filter} GROUP BY bulan`, rentang);
  const [obat] = await pool.execute(
    `SELECT MONTH(k.tanggal) AS bulan, SUM(r.jumlah * r.harga_satuan) AS rp
     FROM kunjungan k JOIN resep r ON r.kunjungan_id = k.id WHERE ${filter} GROUP BY bulan`, rentang);

  const hasil = Array.from({ length: 12 }, () => ({ kunjungan: 0, pendapatan: 0 }));
  jasa.forEach(x => { hasil[x.bulan - 1] = { kunjungan: x.kunjungan, pendapatan: Number(x.rp) }; });
  obat.forEach(x => { hasil[x.bulan - 1].pendapatan += Number(x.rp); });
  res.json(hasil);
};
