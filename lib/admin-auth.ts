import 'server-only';

import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { cookies } from 'next/headers';
import {
  createAdminSessionRecord,
  deleteAdminSessionRecord,
  getAdminSessionRecord,
} from './site-config-store';

const SESSION_COOKIE = 'xhblogs_admin_session';
const SESSION_LIFETIME_SECONDS = 60 * 60 * 12;

function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function verifyAdminPassword(username: string, password: string) {
  const expectedUsername = process.env.ADMIN_USERNAME?.trim() || 'admin';
  const encodedHash = process.env.ADMIN_PASSWORD_HASH?.trim();

  if (!encodedHash || username !== expectedUsername) return false;

  const [algorithm, nValue, rValue, pValue, saltValue, hashValue] = encodedHash.split('$');
  if (algorithm !== 'scrypt' || !nValue || !rValue || !pValue || !saltValue || !hashValue) {
    return false;
  }

  try {
    const expected = Buffer.from(hashValue, 'base64');
    const actual = scryptSync(password, Buffer.from(saltValue, 'base64'), expected.length, {
      N: Number(nValue),
      r: Number(rValue),
      p: Number(pValue),
      maxmem: 64 * 1024 * 1024,
    });
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export async function createAdminSession() {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_LIFETIME_SECONDS * 1000;
  createAdminSessionRecord(hashSessionToken(token), expiresAt);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.ADMIN_COOKIE_SECURE === 'true',
    sameSite: 'strict',
    maxAge: SESSION_LIFETIME_SECONDS,
    path: '/',
    priority: 'high',
  });
}

export async function isAdminAuthenticated() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return false;
  return Boolean(getAdminSessionRecord(hashSessionToken(token)));
}

export async function deleteAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) deleteAdminSessionRecord(hashSessionToken(token));
  cookieStore.delete(SESSION_COOKIE);
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;

  try {
    const originUrl = new URL(origin);
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const protocol = request.headers.get('x-forwarded-proto') || new URL(request.url).protocol.replace(':', '');
    return originUrl.host === host && originUrl.protocol === `${protocol}:`;
  } catch {
    return false;
  }
}
