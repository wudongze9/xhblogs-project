import { redirect } from 'next/navigation';import ResourceManager from '@/components/admin/ResourceManager';import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
export default async function Page(){if(!await isAdminAuthenticated())redirect('/admin/login');return <ResourceManager/>;}
