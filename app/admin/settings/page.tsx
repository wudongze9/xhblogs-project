import { redirect } from 'next/navigation';
import SettingsEditor from '@/components/admin/SettingsEditor';
import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
import { getAssistantSecretStatus, getRuntimeSiteConfig } from '@/lib/site-config-store';

export default async function Page() {
  if (!await isAdminAuthenticated()) redirect('/admin/login');
  const config = getRuntimeSiteConfig();
  const settings = {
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
  return <SettingsEditor
    initial={settings}
    initialAssistant={getAssistantSecretStatus()}
  />;
}
