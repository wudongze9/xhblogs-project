import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { isSameOrigin } from '@/lib/admin-auth';
import { guestbookInputSchema } from '@/lib/cms-schema';
import { createGuestbookMessage, listGuestbookMessages } from '@/lib/cms-store';

function visitorHash(request: Request) {
  const forwarded=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const address=forwarded||request.headers.get('x-real-ip')||'unknown';
  const agent=request.headers.get('user-agent')||'unknown';
  const salt=process.env.GUESTBOOK_HASH_SALT||process.env.ADMIN_PASSWORD_HASH||'xhblogs-guestbook';
  return createHash('sha256').update(`${salt}|${address}|${agent}`).digest('hex');
}

export async function GET(request: Request) {
  const url=new URL(request.url);const page=Number(url.searchParams.get('page')||1);const limit=Number(url.searchParams.get('limit')||20);
  return Response.json(listGuestbookMessages({status:'approved',page:Number.isFinite(page)?page:1,limit:Number.isFinite(limit)?limit:20}),{headers:{'Cache-Control':'no-store'}});
}

export async function POST(request: Request) {
  if(!isSameOrigin(request)) return Response.json({error:'请求来源校验失败'},{status:403});
  const parsed=guestbookInputSchema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success) return Response.json({error:parsed.error.issues[0]?.message||'留言格式不正确'},{status:400});
  if(parsed.data.website) return Response.json({success:true,message:'留言已提交，审核后展示'},{status:202});
  try{
    const item=createGuestbookMessage({author:parsed.data.author,content:parsed.data.content,submitterHash:visitorHash(request)});
    if(item.status==='approved'){revalidatePath('/guestbook');revalidatePath('/');return Response.json({success:true,item,message:'留言已自动公开'},{status:201});}
    if(item.status==='pending')return Response.json({success:true,message:'留言已提交，系统认为需要审核，通过后会出现在留言墙上'},{status:202});
    return Response.json({success:true,message:'留言已提交'},{status:202});
  }catch(error){return Response.json({error:error instanceof Error?error.message:'提交失败，请稍后再试'},{status:429});}
}
