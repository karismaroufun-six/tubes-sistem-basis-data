const router = require('express').Router();
const { pasien, obat } = require('../controllers/master');
const aman = f => (req, res, next) => f(req, res).catch(next); // teruskan error async

for (const [nama, c] of [['pasien', pasien], ['obat', obat]]) {
  router.get(`/${nama}`, aman(c.daftar));
  router.post(`/${nama}`, aman(c.tambah));
  router.put(`/${nama}/:id`, aman(c.ubah));
  router.delete(`/${nama}/:id`, aman(c.hapus));
}
router.get('/kunjungan', aman(require('../controllers/kunjungan').cari));
router.post('/resep', aman(require('../controllers/resep').buat));
router.get('/laporan/bulanan', aman(require('../controllers/laporan').bulanan));
module.exports = router;
