import { redirect } from 'next/navigation';
import GuestbookManager from '@/components/admin/GuestbookManager';
import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;
import { listGuestbookMessages, listSiteComments } from '@/lib/cms-store';

export default async function AdminGuestbookPage(){if(!await isAdminAuthenticated())redirect('/admin/login');const comments=listSiteComments({status:'pending',page:1,limit:12});const guestbook=listGuestbookMessages({status:'pending',page:1,limit:12});return <GuestbookManager initialComments={comments} initialGuestbook={guestbook}/>}
