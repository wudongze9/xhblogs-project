import { createHash, randomUUID } from 'node:crypto';

export function requestId(request?: Request) {
  const supplied = request?.headers.get('x-request-id')?.trim();
  return supplied && /^[a-zA-Z0-9._-]{8,100}$/.test(supplied) ? supplied : randomUUID();
}

export function visitorFingerprint(request: Request) {
  const address = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')?.trim()
    || 'unknown';
  const agent = request.headers.get('user-agent') || 'unknown';
  const salt = process.env.GUESTBOOK_HASH_SALT || process.env.ADMIN_PASSWORD_HASH || 'xhblogs-development-only';
  return createHash('sha256').update(`${salt}|${address}|${agent}`).digest('hex');
}

export async function readLimitedJson(request: Request, maxBytes = 8 * 1024) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
  const text = await request.text();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
  return JSON.parse(text) as unknown;
}
