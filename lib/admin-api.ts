import 'server-only';
import { isAdminAuthenticated, isSameOrigin } from './admin-auth';

export async function requireAdmin(request?: Request, write = false) {
  if (write && request && !isSameOrigin(request)) return Response.json({ error: '请求来源校验失败' }, { status: 403 });
  if (!await isAdminAuthenticated()) return Response.json({ error: '未登录或登录已过期' }, { status: 401 });
  return null;
}
export function apiError(error: unknown) {
  const message = error instanceof Error ? error.message : '操作失败';
  const conflict = /UNIQUE constraint/.test(message);
  return Response.json({ error: conflict ? '标识已存在，请更换 slug 或 ID' : message }, { status: conflict ? 409 : 500 });
}
