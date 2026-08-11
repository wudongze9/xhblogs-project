import { z } from 'zod';
import {
  createAdminSession,
  isSameOrigin,
  verifyAdminPassword,
} from '@/lib/admin-auth';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(512),
});

const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function clientAddress(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

function isRateLimited(address: string) {
  const now = Date.now();
  const current = attempts.get(address);
  if (!current || current.resetAt <= now) {
    attempts.set(address, { count: 0, resetAt: now + WINDOW_MS });
    return false;
  }
  return current.count >= MAX_ATTEMPTS;
}

function recordFailure(address: string) {
  const current = attempts.get(address) || {
    count: 0,
    resetAt: Date.now() + WINDOW_MS,
  };
  attempts.set(address, { ...current, count: current.count + 1 });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: '请求来源校验失败' }, { status: 403 });
  }

  const address = clientAddress(request);
  if (isRateLimited(address)) {
    return Response.json({ error: '尝试次数过多，请稍后再试' }, { status: 429 });
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: '请输入用户名和密码' }, { status: 400 });
  }

  if (!verifyAdminPassword(parsed.data.username, parsed.data.password)) {
    recordFailure(address);
    return Response.json({ error: '用户名或密码错误' }, { status: 401 });
  }

  attempts.delete(address);
  await createAdminSession();
  return Response.json({ success: true });
}
