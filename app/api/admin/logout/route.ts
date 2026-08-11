import { deleteAdminSession, isSameOrigin } from '@/lib/admin-auth';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: '请求来源校验失败' }, { status: 403 });
  }

  await deleteAdminSession();
  return Response.json({ success: true });
}
