const router = require('express').Router();
const { pasien, obat } = require('../controllers/master');
const { login, logout, cekSesi, izin } = require('../controllers/auth');
const aman = f => (req, res, next) => f(req, res, next).catch(next);
const petugas = izin('admin', 'operator');
const admin = izin('admin');

router.post('/auth/login', aman(login));
router.use(aman(cekSesi));
router.post('/auth/logout', logout);
router.get('/dasbor', aman(require('../controllers/kunjungan').dasbor));

for (const [nama, c] of [['pasien', pasien], ['obat', obat]]) {
  const edit = nama === 'pasien' ? petugas : admin;
  router.get(`/${nama}`, petugas, aman(c.daftar));
  router.post(`/${nama}`, edit, aman(c.tambah));
  router.put(`/${nama}/:id`, edit, aman(c.ubah));
  router.delete(`/${nama}/:id`, admin, aman(c.hapus));
}
router.get('/kunjungan', aman(require('../controllers/kunjungan').cari));
router.post('/resep', petugas, aman(require('../controllers/resep').buat));
router.get('/laporan/bulanan', izin('admin', 'manajer'), aman(require('../controllers/laporan').bulanan));
module.exports = router;
