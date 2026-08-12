import { redirect } from 'next/navigation';
import MusicManager from '@/components/admin/MusicManager';
import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
import { getRuntimeSiteConfig } from '@/lib/site-config-store';

export default async function AdminMusicPage() {
  if (!await isAdminAuthenticated()) redirect('/admin/login');
  return <MusicManager initialIds={getRuntimeSiteConfig().cloudMusicIds} />;
}
