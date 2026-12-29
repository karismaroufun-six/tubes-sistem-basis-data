const crypto = require('crypto');

class Galat extends Error {
  constructor(status, pesan) { super(pesan); this.status = status; }
}
const wajib = (body, kolom) => {
  const kosong = kolom.filter(k => body[k] === undefined || body[k] === null || body[k] === '');
  if (kosong.length) throw new Galat(400, 'Kolom wajib diisi: ' + kosong.join(', '));
};
const angka = (v, nama = 'id') => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new Galat(400, nama + ' harus bilangan bulat positif');
  return n;
};
// Enkripsi nomor telepon (AES-256-GCM). Samakan dengan Aditya.
const kunci = () => {
  const k = Buffer.from(process.env.PHONE_ENCRYPTION_KEY || '', 'hex');
  if (k.length !== 32) throw new Error('PHONE_ENCRYPTION_KEY harus 64 karakter hex');
  return k;
};
const enkripsi = teks => {
  if (!teks) return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', kunci(), iv);
  const isi = Buffer.concat([c.update(String(teks), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), isi]);
};
const dekripsi = buf => {
  if (!buf) return null;
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', kunci(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
  } catch { return null; } // data lama/dummy yang formatnya berbeda
};
module.exports = { Galat, wajib, angka, enkripsi, dekripsi };
