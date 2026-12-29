const { argon2, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

if (!argon2) throw new Error('Gunakan Node.js 24.7 atau lebih baru untuk Argon2id.');
const derive = promisify(argon2);

// Verifikasi PHC yang dibuat generator.py. Parameter dibatasi pada profil akun latihan.
async function cocok(password, phc) {
  const parts = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$([a-zA-Z0-9+/]{22})\$([a-zA-Z0-9+/]{43})$/.exec(phc);
  if (!parts) return false;
  const tag = await derive('argon2id', {
    message: Buffer.from(password, 'utf8'), nonce: Buffer.from(parts[1], 'base64'),
    parallelism: 1, passes: 2, memory: 19456, tagLength: 32,
  });
  return timingSafeEqual(tag, Buffer.from(parts[2], 'base64'));
}
module.exports = { cocok };
