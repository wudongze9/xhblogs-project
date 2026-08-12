import { redirect } from 'next/navigation';
import ProfileEditor from '@/components/admin/ProfileEditor';
import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
import { getEditableProfile } from '@/lib/site-config-store';
import { AdminPage, PageHeader } from '@/components/admin/AdminUI';

export default async function AdminProfilePage() {
  if (!await isAdminAuthenticated()) redirect('/admin/login');
  const profile = getEditableProfile();

  return <AdminPage><PageHeader eyebrow="Profile CMS" title="个人档案" description="修改后公开页面会立即刷新" /><ProfileEditor initialProfile={profile} /></AdminPage>;
}
