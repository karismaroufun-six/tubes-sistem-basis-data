const { pool } = require('../config/db');
const { angka, awalan, Galat } = require('../config/util');

const STATUS = new Map([['Selesai', 'selesai'], ['Menunggu', 'terdaftar'], ['Batal', 'batal']]);
const JENIS = ['', 'Rawat Jalan', 'Rawat Inap', 'IGD'];

// Aplikasi hanya mengubah status. Empat total per jenis tetap stabil saat menyimpan resep.
// Perubahan jenis dari luar aplikasi bisa tertunda dua menit pada angka total.
const totals = new Map();
async function hitung(where, args, jenis) {
  const cached = totals.get(jenis);
  if (cached && cached.until > Date.now()) return cached.promise;
  const promise = pool.execute('SELECT COUNT(*) AS total FROM kunjungan k' + where, args)
    .then(([[row]]) => row.total);
  if (jenis !== null) {
    totals.set(jenis, { promise, until: Date.now() + 120000 });
    promise.catch(() => totals.delete(jenis));
  }
  return promise;
}

exports.cari = async (req, res) => {
  const page = angka(req.query.page || 1, 'page');
  const size = Math.min(angka(req.query.size || 10, 'size'), 100);
  const q = String(req.query.q || '').trim();
  const jenis = String(req.query.jenis || '');
  const status = STATUS.get(req.query.status) || String(req.query.status || '');
  if (!JENIS.includes(jenis) || !['', ...STATUS.values()].includes(status) || q.length > 100) {
    throw new Galat(400, 'Filter kunjungan tidak valid.');
  }
  const manager = req.user.role === 'manajer';
  const syarat = [], nilai = [];
  if (status) { syarat.push('k.status = ?'); nilai.push(status); }
  if (jenis) { syarat.push('k.jenis = ?'); nilai.push(jenis); }
  if (/^\d+$/.test(q)) { syarat.push('k.id = ?'); nilai.push(angka(q)); }
  else if (/^KJ-/i.test(q) || (manager && q)) {
    syarat.push("k.no_kunjungan LIKE ? ESCAPE '='");
    nilai.push(awalan(q));
  } else if (q) {
    syarat.push("k.pasien_id IN (SELECT id FROM pasien WHERE nama LIKE ? ESCAPE '=')");
    nilai.push(awalan(q));
  }

  const where = syarat.length ? ' WHERE ' + syarat.join(' AND ') : '';
  const total = await hitung(where, nilai, !q && !status ? jenis : null);
  const pasien = manager ? "'Disamarkan'" : '(SELECT nama FROM pasien p WHERE p.id = k.pasien_id)';
  const [rows] = await pool.execute(
    `SELECT k.id, k.no_kunjungan, DATE(k.tanggal) AS tgl, ${pasien} AS pasien, k.jenis, k.biaya,
       CASE k.status WHEN 'terdaftar' THEN 'Menunggu' WHEN 'selesai' THEN 'Selesai' ELSE 'Batal' END AS status
     FROM kunjungan k${where} ORDER BY k.tanggal DESC, k.id DESC LIMIT ${size} OFFSET ${(page - 1) * size}`, nilai);
  res.json({ total, rows });
};

exports.dasbor = async (req, res) => {
  const [[stats]] = await pool.execute(`SELECT
    (SELECT COUNT(*) FROM pasien) AS pasien,
    (SELECT COUNT(*) FROM kunjungan WHERE tanggal >= MAKEDATE(YEAR(CURDATE()),1)
      AND tanggal < MAKEDATE(YEAR(CURDATE())+1,1)) AS kunjungan,
    (SELECT COUNT(*) FROM obat) AS obat,
    (SELECT COUNT(*) FROM obat WHERE stok < 20) AS kritis`);
  const [rendah] = await pool.execute('SELECT nama, stok FROM obat WHERE stok < 20 ORDER BY stok, id LIMIT 20');
  res.json({ ...stats, rendah });
};
