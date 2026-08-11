import { requireAdmin } from '@/lib/admin-api';
import { listGuestbookMessages } from '@/lib/cms-store';
import type { GuestbookStatus } from '@/lib/cms-types';

export async function GET(request:Request){const denied=await requireAdmin();if(denied)return denied;const url=new URL(request.url);const raw=url.searchParams.get('status');const status=(raw==='pending'||raw==='approved'||raw==='rejected'?raw:undefined) as GuestbookStatus|undefined;return Response.json(listGuestbookMessages({status,page:Number(url.searchParams.get('page')||1),limit:12}));}
