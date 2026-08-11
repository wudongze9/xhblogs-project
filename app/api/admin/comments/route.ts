import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-api';
import { getSiteComment, createSiteComment, listSiteComments } from '@/lib/cms-store';
import type { GuestbookStatus } from '@/lib/cms-types';

export async function GET(request:Request){const denied=await requireAdmin();if(denied)return denied;const url=new URL(request.url);const raw=url.searchParams.get('status');const status=(raw==='pending'||raw==='approved'||raw==='rejected'?raw:undefined) as GuestbookStatus|undefined;return Response.json(listSiteComments({status,page:Number(url.searchParams.get('page')||1),limit:12}));}

export async function POST(request:Request){const denied=await requireAdmin(request,true);if(denied)return denied;const body=await request.json().catch(()=>null) as {parentId?:string;content?:string}|null;const parent=body?.parentId?getSiteComment(body.parentId):null;const content=body?.content?.trim()||'';if(!parent)return Response.json({error:'要回复的评论不存在'},{status:404});if(content.length<2||content.length>1000)return Response.json({error:'回复需要 2–1000 个字'},{status:400});const item=createSiteComment({targetType:parent.targetType,targetId:parent.targetId,parentId:parent.id,author:'林序',content,submitterHash:'admin',authorTokenHash:'',isAdmin:true});revalidatePath(parent.targetId);return Response.json({success:true,item},{status:201});}
