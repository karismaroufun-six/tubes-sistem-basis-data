const { randomBytes } = require('node:crypto');
const { pool } = require('../config/db');
const { cocok } = require('../config/sandi');
const { Galat } = require('../config/util');

const sessions = new Map();
const tokenDari = req => /^Bearer ([\w-]+)$/.exec(req.get('Authorization') || '')?.[1];

exports.login = async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !username.trim() || username.length > 50 ||
      typeof password !== 'string' || !password || password.length > 256) {
    throw new Galat(400, 'Periksa nama pengguna dan kata sandi.');
  }
  const [[account]] = await pool.execute(
    'SELECT id, username, peran AS role, password_hash FROM users WHERE username=? AND aktif=1',
    [username.trim()]);
  if (!account || !await cocok(password, account.password_hash)) {
    throw new Galat(401, 'Nama pengguna atau kata sandi salah.');
  }
  const now = Date.now();
  for (const [key, session] of sessions) if (session.until <= now) sessions.delete(key);
  if (sessions.size >= 2048) throw new Galat(503, 'Batas sesi tercapai.');
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, { id: account.id, until: now + 3600000 });
  const { id, username: name, role } = account;
  res.json({ token, user: { id, username: name, role } });
};

exports.logout = (req, res) => {
  sessions.delete(tokenDari(req));
  res.json({ ok: true });
};

exports.cekSesi = async (req, res, next) => {
  const token = tokenDari(req);
  const session = sessions.get(token);
  if (!session || session.until <= Date.now()) {
    sessions.delete(token);
    throw new Galat(401, 'Silakan masuk lagi.');
  }
  const [[user]] = await pool.execute(
    'SELECT id, peran AS role FROM users WHERE id=? AND aktif=1', [session.id]);
  if (!user) {
    sessions.delete(token);
    throw new Galat(401, 'Sesi tidak aktif.');
  }
  req.user = user;
  next();
};

exports.izin = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return next(new Galat(403, 'Akun ini tidak memiliki izin.'));
  next();
};
