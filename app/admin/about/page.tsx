import { redirect } from 'next/navigation';
import AboutPageEditor from '@/components/admin/AboutPageEditor';
import { AdminPage, PageHeader } from '@/components/admin/AdminUI';
import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
import { getContentBySlug } from '@/lib/cms-store';

export default async function AdminAboutPage() {
  if (!await isAdminAuthenticated()) redirect('/admin/login');
  // The canonical About entry may still exist in the recycle bin. Keep using
  // that row so saving can restore it instead of colliding with its unique slug.
  const about = getContentBySlug('about', 'about', true, true);
  return <AdminPage narrow><PageHeader eyebrow="About CMS" title="关于页面" description="编辑公开关于页面的信息、顶部背景和自我介绍" /><AboutPageEditor initial={about} /></AdminPage>;
}
