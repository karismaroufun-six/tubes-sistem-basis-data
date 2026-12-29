// CRUD generik untuk pasien dan obat. Nama tabel dan kolom hanya berasal dari master.js.
const { pool, transaksi } = require('../config/db');
const { Galat, wajib, angka, awalan } = require('../config/util');

module.exports = ({ tabel, kode, kolom, harus, keDb, keApi = x => x }) => {
  const pilih = (body, baru) => {
    const data = keDb({ ...body }, baru);
    const hasil = Object.fromEntries(kolom.filter(k => data[k] !== undefined).map(k => [k, data[k]]));
    wajib(hasil, baru ? harus : harus.filter(k => k in hasil));
    return hasil;
  };
  return {
    async daftar(req, res) {
      const q = String(req.query.q || '').trim();
      const paged = req.query.page != null || req.query.size != null;
      const size = Math.min(100, angka(req.query.size || (paged ? 10 : 100), 'size'));
      const page = angka(req.query.page || 1, 'page');
      const where = q ? ` WHERE nama LIKE ? ESCAPE '=' OR ${kode} LIKE ? ESCAPE '='` : '';
      const args = q ? [awalan(q), awalan(q)] : [];
      const [rows] = await pool.execute(
        `SELECT * FROM ${tabel}${where} ORDER BY id DESC LIMIT ${size} OFFSET ${(page - 1) * size}`, args);
      if (!paged) return res.json(rows.map(keApi));
      const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM ${tabel}${where}`, args);
      res.json({ total, rows: rows.map(keApi) });
    },
    async tambah(req, res) {
      const data = pilih(req.body, true);
      const k = Object.keys(data);
      const id = await transaksi(req.user.id, async c => {
        const [r] = await c.execute(
          `INSERT INTO ${tabel} (${k}) VALUES (${k.map(() => '?')})`, Object.values(data));
        return r.insertId;
      });
      res.status(201).json({ id });
    },
    async ubah(req, res) {
      const id = angka(req.params.id);
      const data = pilih(req.body, false);
      const k = Object.keys(data);
      if (!k.length) throw new Galat(400, 'Tidak ada data yang diubah');
      if (req.user.role === 'operator' && k.some(x => !['alamat','kota','telepon','penjamin'].includes(x))) {
        throw new Galat(403, 'Operator hanya dapat mengubah kontak dan penjamin.');
      }
      await transaksi(req.user.id, async c => {
        if (tabel === 'obat' && 'stok' in data) {
          const [[old]] = await c.execute('SELECT stok FROM obat WHERE id=? FOR UPDATE', [id]);
          if (!old) throw new Galat(404, 'Obat tidak ditemukan');
          if (old.stok !== req.body.stokSebelum) {
            throw new Galat(409, 'Stok berubah atau stokSebelum belum diisi. Muat ulang data.');
          }
        }
        const [r] = await c.execute(
          `UPDATE ${tabel} SET ${k.map(x => x + ' = ?')} WHERE id = ?`, [...Object.values(data), id]);
        if (!r.affectedRows) throw new Galat(404, 'Data tidak ditemukan');
      });
      res.json({ id });
    },
    async hapus(req, res) {
      const id = angka(req.params.id);
      await transaksi(req.user.id, async c => {
        const [r] = await c.execute(`DELETE FROM ${tabel} WHERE id = ?`, [id]);
        if (!r.affectedRows) throw new Galat(404, 'Data tidak ditemukan');
      });
      res.json({ id });
    },
  };
};
