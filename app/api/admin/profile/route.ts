import { revalidatePath } from 'next/cache';
import { isAdminAuthenticated, isSameOrigin } from '@/lib/admin-auth';
import { editableProfileSchema } from '@/lib/profile-schema';
import {
  getEditableProfile,
  updateEditableProfile,
} from '@/lib/site-config-store';

export async function GET() {
  if (!await isAdminAuthenticated()) {
    return Response.json({ error: '未登录' }, { status: 401 });
  }

  return Response.json({ profile: getEditableProfile() });
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: '请求来源校验失败' }, { status: 403 });
  }
  if (!await isAdminAuthenticated()) {
    return Response.json({ error: '登录已过期' }, { status: 401 });
  }

  const parsed = editableProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({
      error: parsed.error.issues[0]?.message || '档案内容格式不正确',
    }, { status: 400 });
  }

  const profile = updateEditableProfile(parsed.data);
  revalidatePath('/', 'layout');
  return Response.json({ success: true, profile });
}
