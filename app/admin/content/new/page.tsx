import { redirect } from 'next/navigation';import ContentEditor from '@/components/admin/ContentEditor';import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
export default async function Page(){if(!await isAdminAuthenticated())redirect('/admin/login');return <ContentEditor/>;}
