const { transaksi } = require('../config/db');
const { Galat, wajib, angka } = require('../config/util');

exports.buat = async (req, res) => {
  const kunjunganId = angka(req.body?.kunjunganId, 'kunjunganId');
  const items = req.body.items;
  if (!Array.isArray(items) || !items.length || items.length > 20) throw new Galat(400, 'Isi 1 sampai 20 obat.');
  const seen = new Set();
  for (const it of items) {
    wajib(it || {}, ['obatId', 'jumlah', 'dosis', 'aturanPakai', 'lamaHari']);
    it.obatId = angka(it.obatId, 'obatId');
    it.jumlah = angka(it.jumlah, 'jumlah');
    it.lamaHari = angka(it.lamaHari, 'lamaHari');
    if (seen.has(it.obatId)) throw new Galat(400, 'Obat yang sama hanya boleh muncul sekali.');
    seen.add(it.obatId);
    if (it.lamaHari > 65535 || typeof it.dosis !== 'string' || typeof it.aturanPakai !== 'string' ||
        it.dosis.length > 20 || it.aturanPakai.length > 30) throw new Galat(400, 'Periksa detail resep.');
  }
  items.sort((a, b) => a.obatId - b.obatId);

  const total = await transaksi(req.user.id, async c => {
    const [[kunjungan]] = await c.execute(
      'SELECT status FROM kunjungan WHERE id = ? FOR UPDATE', [kunjunganId]);
    if (!kunjungan) throw new Galat(404, 'Kunjungan tidak ditemukan');
    if (kunjungan.status !== 'terdaftar') throw new Galat(409, 'Kunjungan sudah selesai atau batal.');

    let jumlahSen = 0n;
    for (const it of items) {
      const [[obat]] = await c.execute(
        'SELECT nama, stok, harga, tgl_kadaluarsa < CURDATE() AS kedaluwarsa FROM obat WHERE id = ? FOR UPDATE',
        [it.obatId]);
      if (!obat) throw new Galat(404, 'Obat tidak ditemukan');
      if (obat.kedaluwarsa) throw new Galat(409, 'Obat kedaluwarsa. Resep dibatalkan.');
      if (obat.stok < it.jumlah)
        throw new Galat(409, `Stok ${obat.nama} tidak cukup (sisa ${obat.stok})`);
      await c.execute('UPDATE obat SET stok = stok - ? WHERE id = ?', [it.jumlah, it.obatId]);
      await c.execute(
        `INSERT INTO resep (kunjungan_id, obat_id, jumlah, dosis, aturan_pakai, lama_hari, harga_satuan)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [kunjunganId, it.obatId, it.jumlah, it.dosis, it.aturanPakai, it.lamaHari, obat.harga]);
      jumlahSen += BigInt(Math.round(obat.harga * 100)) * BigInt(it.jumlah);
    }
    await c.execute("UPDATE kunjungan SET status='selesai' WHERE id=?", [kunjunganId]);
    return `${jumlahSen / 100n}.${String(jumlahSen % 100n).padStart(2, '0')}`;
  });
  res.status(201).json({ ok: true, kunjunganId, total });
};
