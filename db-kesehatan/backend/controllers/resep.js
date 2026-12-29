const { transaksi } = require('../config/db');
const { Galat, wajib, angka } = require('../config/util');

// Simpan resep + kurangi stok dalam SATU transaksi: semua berhasil atau semua batal
exports.buat = async (req, res) => {
  const kunjunganId = angka(req.body.kunjunganId, 'kunjunganId');
  const items = req.body.items;
  if (!Array.isArray(items) || !items.length) throw new Galat(400, 'items tidak boleh kosong');
  for (const it of items) {
    wajib(it || {}, ['obatId', 'jumlah', 'dosis', 'aturanPakai', 'lamaHari']);
    it.obatId = angka(it.obatId, 'obatId');
    it.jumlah = angka(it.jumlah, 'jumlah');
    it.lamaHari = angka(it.lamaHari, 'lamaHari');
  }
  items.sort((a, b) => a.obatId - b.obatId); // urutan kunci sama -> mencegah deadlock

  const total = await transaksi(req.user?.id, async c => {
    const [[kunjungan]] = await c.execute(
      'SELECT status FROM kunjungan WHERE id = ? FOR SHARE', [kunjunganId]);
    if (!kunjungan) throw new Galat(404, 'Kunjungan tidak ditemukan');
    if (kunjungan.status === 'batal') throw new Galat(409, 'Kunjungan sudah dibatalkan');

    let jumlahRp = 0;
    for (const it of items) {
      const [[obat]] = await c.execute(
        'SELECT nama, stok, harga FROM obat WHERE id = ? FOR UPDATE', [it.obatId]); // kunci baris
      if (!obat) throw new Galat(404, 'Obat tidak ditemukan');
      if (obat.stok < it.jumlah)
        throw new Galat(409, `Stok ${obat.nama} tidak cukup (sisa ${obat.stok})`);
      await c.execute('UPDATE obat SET stok = stok - ? WHERE id = ?', [it.jumlah, it.obatId]);
      await c.execute(
        `INSERT INTO resep (kunjungan_id, obat_id, jumlah, dosis, aturan_pakai, lama_hari, harga_satuan)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [kunjunganId, it.obatId, it.jumlah, it.dosis, it.aturanPakai, it.lamaHari, obat.harga]);
      jumlahRp += obat.harga * it.jumlah;
    }
    return jumlahRp;
  });
  res.status(201).json({ total });
};
