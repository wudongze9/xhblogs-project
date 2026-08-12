import { notFound,redirect } from 'next/navigation';import ContentEditor from '@/components/admin/ContentEditor';import { isAdminAuthenticated } from '@/lib/admin-auth';import { getContentById } from '@/lib/cms-store';
export const instant = false;
export default async function Page({params}:{params:Promise<{id:string}>}){if(!await isAdminAuthenticated())redirect('/admin/login');const item=getContentById((await params).id,true);if(!item)notFound();return <ContentEditor initial={item}/>;}
