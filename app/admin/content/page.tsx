import { redirect } from 'next/navigation';import ContentManager from '@/components/admin/ContentManager';import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
export default async function Page(){if(!await isAdminAuthenticated())redirect('/admin/login');return <ContentManager/>;}
