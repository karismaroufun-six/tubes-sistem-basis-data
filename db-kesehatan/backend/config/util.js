const crypto = require('node:crypto');

class Galat extends Error {
  constructor(status, pesan) { super(pesan); this.status = status; }
}
const wajib = (body, kolom) => {
  const kosong = kolom.filter(k => body[k] == null || String(body[k]).trim() === '');
  if (kosong.length) throw new Galat(400, 'Kolom wajib diisi: ' + kosong.join(', '));
};
const angka = (v, nama = 'id') => {
  if (!['string', 'number'].includes(typeof v) || !/^\d+$/.test(v) ||
      !Number.isSafeInteger(+v) || +v < 1 || +v > 4294967295) {
    throw new Galat(400, nama + ' harus bilangan bulat positif');
  }
  return +v;
};
const awalan = v => String(v || '').trim().replace(/[=%_]/g, '=$&') + '%';

// Format generator.py dan kolom telepon pasien/dokter: nonce | ciphertext | tag.
const kunci = () => {
  const hex = process.env.PHONE_ENCRYPTION_KEY;
  if (!/^[a-f0-9]{64}$/i.test(hex || '')) throw new Error('Kunci telepon harus 64 karakter hex.');
  return Buffer.from(hex, 'hex');
};
const enkripsi = teks => {
  if (!teks) return null;
  if (typeof teks !== 'string' || !/^\+?[0-9]{8,15}$/.test(teks)) throw new Galat(400, 'Periksa nomor telepon.');
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', kunci(), iv);
  return Buffer.concat([iv, c.update(teks, 'utf8'), c.final(), c.getAuthTag()]);
};
const dekripsi = buf => {
  if (buf == null) return null;
  const d = crypto.createDecipheriv('aes-256-gcm', kunci(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(-16));
  return Buffer.concat([d.update(buf.subarray(12, -16)), d.final()]).toString('utf8');
};
module.exports = { Galat, wajib, angka, awalan, enkripsi, dekripsi };
