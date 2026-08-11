import { redirect } from 'next/navigation';import MediaLibrary from '@/components/admin/MediaLibrary';import { isAdminAuthenticated } from '@/lib/admin-auth';
export default async function Page(){if(!await isAdminAuthenticated())redirect('/admin/login');return <MediaLibrary/>;}
