const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { cocok } = require('../config/sandi');
const { enkripsi, dekripsi, awalan, angka } = require('../config/util');

test('Format telepon generator memakai nonce, ciphertext dan tag', () => {
  const key = crypto.randomBytes(32);
  process.env.PHONE_ENCRYPTION_KEY = key.toString('hex');
  const nomor = '081000000001';
  const data = enkripsi(nomor);
  assert.equal(data.length, nomor.length + 28);
  assert.notDeepEqual(data, enkripsi(nomor));
  const d = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  d.setAuthTag(data.subarray(-16));
  assert.equal(Buffer.concat([d.update(data.subarray(12, -16)),d.final()]).toString(), nomor);
  assert.equal(dekripsi(data), nomor);
  assert.throws(() => enkripsi('nomor tidak valid'));
});

test('Argon2id cocok dengan parameter PHC pada generator', async () => {
  const pass = crypto.randomBytes(20).toString('hex');
  const nonce = crypto.randomBytes(16);
  const data = crypto.argon2Sync('argon2id', {
    message: Buffer.from(pass), nonce, parallelism: 1, passes: 2, memory: 19456, tagLength: 32,
  });
  const b64 = b => b.toString('base64').replace(/=+$/, '');
  const phc = '$argon2id$v=19$m=19456,t=2,p=1$' + b64(nonce) + '$' + b64(data);
  assert.equal(await cocok(pass, phc), true);
  assert.equal(await cocok(pass + 'x', phc), false);
  assert.equal(await cocok(pass, ''), false);
});

test('Pencarian memperlakukan tanda khusus secara literal dan menolak ID tidak sah', () => {
  assert.equal(awalan('  A_1%  '), 'A=_1=%%');
  for (const v of [true, -1, 0, '1.2', null, '1e3', {}]) assert.throws(() => angka(v));
  assert.equal(angka('45'),45);
});
