// CRUD generik untuk pasien dan obat
const { pool, transaksi } = require('../config/db');
const { Galat, wajib, angka } = require('../config/util');

module.exports = ({ tabel, kolom, harus, cari, keDb = x => x, keApi = x => x }) => {
  const pilih = body => {
    const data = keDb({ ...body });
    return Object.fromEntries(kolom.filter(k => data[k] !== undefined).map(k => [k, data[k]]));
  };
  return {
    async daftar(req, res) {
      const q = String(req.query.q || '');
      const [rows] = await pool.execute(
        `SELECT * FROM ${tabel} WHERE ${cari} LIKE ? ORDER BY id DESC LIMIT 100`, [q + '%']);
      res.json(rows.map(keApi));
    },
    async tambah(req, res) {
      const data = pilih(req.body);
      wajib(data, harus);
      const k = Object.keys(data);
      const id = await transaksi(req.user?.id, async c => {
        const [r] = await c.execute(
          `INSERT INTO ${tabel} (${k}) VALUES (${k.map(() => '?')})`, Object.values(data));
        return r.insertId;
      });
      res.status(201).json({ id });
    },
    async ubah(req, res) {
      const id = angka(req.params.id);
      const data = pilih(req.body);
      const k = Object.keys(data);
      if (!k.length) throw new Galat(400, 'Tidak ada data yang diubah');
      await transaksi(req.user?.id, async c => {
        const [r] = await c.execute(
          `UPDATE ${tabel} SET ${k.map(x => x + ' = ?')} WHERE id = ?`, [...Object.values(data), id]);
        if (!r.affectedRows) throw new Galat(404, 'Data tidak ditemukan');
      });
      res.json({ id });
    },
    async hapus(req, res) {
      const id = angka(req.params.id);
      await transaksi(req.user?.id, async c => {
        const [r] = await c.execute(`DELETE FROM ${tabel} WHERE id = ?`, [id]);
        if (!r.affectedRows) throw new Galat(404, 'Data tidak ditemukan');
      });
      res.json({ id });
    },
  };
};
