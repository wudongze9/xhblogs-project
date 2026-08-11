import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-api';
import { musicSettingsSchema } from '@/lib/cms-schema';
import { getRuntimeSiteConfig, updateCommonSiteSettings } from '@/lib/site-config-store';

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return Response.json({ ids: getRuntimeSiteConfig().cloudMusicIds });
}

export async function PUT(request: Request) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  const parsed = musicSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message || '歌单格式错误' }, { status: 400 });
  updateCommonSiteSettings({ cloudMusicIds: parsed.data.ids });
  revalidatePath('/', 'layout');
  return Response.json({ ids: parsed.data.ids });
}
