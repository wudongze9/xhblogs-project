import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-api';
import { commonSettingsSchema } from '@/lib/cms-schema';
import { getRuntimeSiteConfig, updateCommonSiteSettings } from '@/lib/site-config-store';

function pick() {
  const config = getRuntimeSiteConfig();
  return {
    useGradient: config.useGradient,
    themeColors: config.themeColors,
    bgImages: config.bgImages,
    defaultPostCover: config.defaultPostCover,
    photoWallImage: config.photoWallImage,
    photoWallImages: config.photoWallImages,
    cloudMusicIds: config.cloudMusicIds,
    danmakuList: config.danmakuList,
    chatterTitle: config.chatterTitle,
    chatterDescription: config.chatterDescription,
    friendLinkApplyFormat: config.friendLinkApplyFormat,
    buildDate: config.buildDate,
    icpConfig: config.icpConfig,
    enableLevelSystem: config.enableLevelSystem,
    interactionModeration: config.interactionModeration,
    weatherLocation: config.weatherLocation,
  };
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return Response.json({ settings: pick() });
}

export async function PUT(request: Request) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  const parsed = commonSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  updateCommonSiteSettings(parsed.data);
  revalidatePath('/', 'layout');
  return Response.json({ settings: pick() });
}
