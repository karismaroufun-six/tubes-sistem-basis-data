const { randomBytes } = require('node:crypto');
const crud = require('./crud');
const { enkripsi, dekripsi, Galat } = require('../config/util');

function cekTanggal(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new Galat(400, 'Tanggal tidak valid.');
  }
}

const pasien = crud({
  tabel: 'pasien', kode: 'no_rm',
  kolom: ['no_rm', 'nama', 'jenis_kelamin', 'tgl_lahir', 'gol_darah', 'alamat', 'kota', 'telepon', 'penjamin', 'tgl_daftar'],
  harus: ['no_rm', 'nama', 'jenis_kelamin', 'tgl_lahir', 'penjamin', 'tgl_daftar'],
  keDb: ({ lahir, telp, ...b }, baru) => {
    if (baru) {
      b.no_rm ??= 'RM-' + randomBytes(8).toString('hex');
      b.tgl_daftar ??= new Date().toLocaleDateString('sv-SE');
    }
    b.tgl_lahir ??= lahir;
    if (b.tgl_lahir !== undefined) cekTanggal(b.tgl_lahir);
    if (b.tgl_daftar !== undefined) cekTanggal(b.tgl_daftar);
    if (b.jenis_kelamin !== undefined && !['L', 'P'].includes(b.jenis_kelamin)) {
      throw new Galat(400, 'Jenis kelamin tidak valid.');
    }
    if (telp !== undefined || b.telepon !== undefined) b.telepon = enkripsi(telp ?? b.telepon);
    return b;
  },
  keApi: ({ telepon, ...r }) => ({ ...r, lahir: r.tgl_lahir, telp: dekripsi(telepon) }),
});

const obat = crud({
  tabel: 'obat', kode: 'kode',
  kolom: ['kode', 'nama', 'golongan', 'produsen', 'no_batch', 'satuan', 'harga', 'stok', 'tgl_kadaluarsa'],
  harus: ['kode', 'nama', 'golongan', 'produsen', 'no_batch', 'satuan', 'harga', 'tgl_kadaluarsa'],
  keDb: (b, baru) => {
    if (baru) b.kode ??= 'OBT-' + randomBytes(8).toString('hex');
    if (b.tgl_kadaluarsa !== undefined) cekTanggal(b.tgl_kadaluarsa);
    if (b.stok !== undefined && (!Number.isInteger(b.stok) || b.stok < 0 || b.stok > 4294967295)) {
      throw new Galat(400, 'Stok harus bilangan bulat nonnegatif.');
    }
    if (b.harga !== undefined && !/^\d{1,10}(\.\d{1,2})?$/.test(b.harga)) {
      throw new Galat(400, 'Periksa harga obat.');
    }
    return b;
  },
});
module.exports = { pasien, obat };
