import { z } from 'zod';
import {
  createAdminSession,
  isSameOrigin,
  verifyAdminPassword,
} from '@/lib/admin-auth';
import { checkLoginRateLimit, clearLoginFailures, recordLoginFailure } from '@/lib/site-config-store';
import { createHash } from 'node:crypto';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(512),
});

function clientAddress(request: Request) {
  const address=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
  const salt=process.env.GUESTBOOK_HASH_SALT||process.env.ADMIN_PASSWORD_HASH||'development';
  return createHash('sha256').update(`${salt}|${address}`).digest('hex');
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: '请求来源校验失败' }, { status: 403 });
  }

  const address = clientAddress(request);
  if (checkLoginRateLimit(address)) {
    return Response.json({ error: '尝试次数过多，请稍后再试' }, { status: 429 });
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: '请输入用户名和密码' }, { status: 400 });
  }

  if (!verifyAdminPassword(parsed.data.username, parsed.data.password)) {
    recordLoginFailure(address);
    return Response.json({ error: '用户名或密码错误' }, { status: 401 });
  }

  clearLoginFailures(address);
  await createAdminSession();
  return Response.json({ success: true });
}
