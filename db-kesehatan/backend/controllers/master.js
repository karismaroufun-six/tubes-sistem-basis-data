const crud = require('./crud');
const { enkripsi, dekripsi } = require('../config/util');

const pasien = crud({
  tabel: 'pasien', cari: 'nama',
  kolom: ['no_rm', 'nama', 'jenis_kelamin', 'tgl_lahir', 'gol_darah', 'alamat', 'kota', 'telepon', 'penjamin', 'tgl_daftar'],
  harus: ['no_rm', 'nama', 'jenis_kelamin', 'tgl_lahir', 'penjamin', 'tgl_daftar'],
  // frontend memakai nama "lahir" dan "telp"
  keDb: ({ lahir, telp, ...b }) => ({
    ...b,
    tgl_lahir: b.tgl_lahir ?? lahir,
    telepon: (telp ?? b.telepon) === undefined ? undefined : enkripsi(telp ?? b.telepon),
  }),
  keApi: ({ telepon, ...r }) => ({ ...r, lahir: r.tgl_lahir, telp: dekripsi(telepon) }),
});

const obat = crud({
  tabel: 'obat', cari: 'nama',
  kolom: ['kode', 'nama', 'golongan', 'produsen', 'no_batch', 'satuan', 'harga', 'stok', 'tgl_kadaluarsa'],
  harus: ['kode', 'nama', 'golongan', 'produsen', 'no_batch', 'satuan', 'harga', 'tgl_kadaluarsa'],
});
module.exports = { pasien, obat };
