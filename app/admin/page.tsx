import { redirect } from 'next/navigation';
import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;

export default async function AdminPage() {
  if (!await isAdminAuthenticated()) redirect('/admin/login');
  redirect('/admin/content');
}
