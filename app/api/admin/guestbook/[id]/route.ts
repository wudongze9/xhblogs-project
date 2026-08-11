import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-api';
import { reviewGuestbookMessage, trashGuestbookMessage } from '@/lib/cms-store';
import type { GuestbookStatus } from '@/lib/cms-types';

export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){const denied=await requireAdmin(request,true);if(denied)return denied;const body=await request.json().catch(()=>null);const status=body?.status as GuestbookStatus;if(!['pending','approved','rejected'].includes(status))return Response.json({error:'状态不正确'},{status:400});const {id}=await params;if(!reviewGuestbookMessage(id,status))return Response.json({error:'留言不存在'},{status:404});revalidatePath('/guestbook');revalidatePath('/');return Response.json({success:true});}
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){const denied=await requireAdmin(request,true);if(denied)return denied;const {id}=await params;if(!trashGuestbookMessage(id))return Response.json({error:'留言不存在'},{status:404});revalidatePath('/guestbook');revalidatePath('/');return Response.json({success:true});}
