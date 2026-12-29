// Buat data uji dari database. Jalankan dari folder backend: node ../testing/jmeter/buat-csv.js
const path = require('path');
const fs = require('fs');
const { pool } = require('../../backend/config/db');
(async () => {
  const [p] = await pool.query('SELECT nama FROM pasien ORDER BY id LIMIT 200');
  const [k] = await pool.query(`SELECT id FROM kunjungan k WHERE status <> 'batal'
    AND NOT EXISTS (SELECT 1 FROM resep r WHERE r.kunjungan_id = k.id) LIMIT 2000`);
  const [o] = await pool.query('SELECT id FROM obat WHERE stok >= 100 LIMIT 50');
  if (!p.length || !k.length || !o.length) throw new Error('Data belum cukup');
  const tulis = (f, b) => fs.writeFileSync(path.join(__dirname, f), b.join('\n') + '\n');
  tulis('data-uji.csv', p.map(x => x.nama.split(' ')[0].replace(/[",]/g, '')));
  tulis('resep.csv', k.map((x, i) => `${x.id},${o[i % o.length].id}`));
  await pool.end();
})();
