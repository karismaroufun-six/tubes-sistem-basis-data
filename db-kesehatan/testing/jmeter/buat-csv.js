// Satu baris unik untuk setiap iterasi JMeter. Jalankan di data latihan lokal.
const path = require('node:path');
const fs = require('node:fs');
const { pool } = require('../../backend/config/db');

async function buat() {
  if (!['127.0.0.1','localhost'].includes(process.env.DB_HOST || '127.0.0.1')) {
    throw new Error('Gunakan database latihan lokal.');
  }
  const [[{ total }]] = await pool.execute('SELECT COUNT(*) AS total FROM kunjungan');
  if (total < 1000000) throw new Error('Siapkan minimal satu juta kunjungan.');
  const [akun] = await pool.execute("SELECT username FROM users WHERE peran='admin' AND aktif=1 ORDER BY id");
  const [kunjungan] = await pool.execute(`SELECT id,no_kunjungan,jenis,YEAR(tanggal) AS tahun FROM kunjungan k
    WHERE status='terdaftar' AND NOT EXISTS (SELECT 1 FROM resep r WHERE r.kunjungan_id=k.id)
    ORDER BY tanggal DESC,id DESC LIMIT 10000`);
  const [obat] = await pool.execute('SELECT id,harga FROM obat WHERE stok>0 AND tgl_kadaluarsa>=CURDATE() ORDER BY id LIMIT 10000');
  if (!akun.length || !kunjungan.length || !obat.length) throw new Error('Periksa akun admin, antrean dan stok.');
  const csv = ['username,kunjungan,nomor,jenis,layanan,tahun,halaman,berikut,obat,harga'];
  for (let i = 0; i < Math.min(kunjungan.length, obat.length); i++) {
    const item = kunjungan[i], halaman = i % 10 + 1;
    const user = akun[i % akun.length].username;
    if (!/^admin\d+$/.test(user) || !/^KJ-\d+$/.test(item.no_kunjungan)) {
      throw new Error('Gunakan akun dan nomor kunjungan fiktif generator.');
    }
    csv.push([user, item.id, item.no_kunjungan, item.jenis, encodeURIComponent(item.jenis),
      item.tahun, halaman, halaman + 1, obat[i].id, obat[i].harga.toFixed(2)].join(','));
  }
  const folder = process.argv[2] || path.join(__dirname,'hasil-lokal');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder,'kunjungan.csv'), csv.join('\n') + '\n');
  console.log(csv.length - 1, 'baris kunjungan.csv');
}

buat().catch(e => {
  console.error(e.code || e.message);
  process.exitCode = 1;
}).finally(() => pool.end());
