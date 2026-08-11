import { randomBytes, scryptSync } from 'node:crypto';

const password = randomBytes(18).toString('base64url');
const salt = randomBytes(16);
const N = 16384;
const r = 8;
const p = 1;
const derived = scryptSync(password, salt, 64, {
  N,
  r,
  p,
  maxmem: 64 * 1024 * 1024,
});

process.stdout.write(JSON.stringify({
  username: 'admin',
  password,
  passwordHash: `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${derived.toString('base64')}`,
}, null, 2));
