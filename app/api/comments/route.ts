import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { isSameOrigin } from '@/lib/admin-auth';
import { commentTargetSchema, siteCommentInputSchema } from '@/lib/cms-schema';
import { createSiteComment, listSiteComments } from '@/lib/cms-store';

function visitorHash(request:Request){const forwarded=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();const address=forwarded||request.headers.get('x-real-ip')||'unknown';const agent=request.headers.get('user-agent')||'unknown';const salt=process.env.GUESTBOOK_HASH_SALT||process.env.ADMIN_PASSWORD_HASH||'xhblogs-comments';return createHash('sha256').update(`${salt}|${address}|${agent}`).digest('hex');}
function tokenHash(token:string){return createHash('sha256').update(token).digest('hex');}

export async function GET(request:Request){const url=new URL(request.url);const parsed=commentTargetSchema.safeParse({targetType:url.searchParams.get('targetType'),targetId:url.searchParams.get('targetId')});if(!parsed.success)return Response.json({error:'评论目标不正确'},{status:400});return Response.json(listSiteComments({...parsed.data,status:'approved',limit:100}),{headers:{'Cache-Control':'no-store'}});}

export async function POST(request:Request){if(!isSameOrigin(request))return Response.json({error:'请求来源校验失败'},{status:403});const parsed=siteCommentInputSchema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return Response.json({error:parsed.error.issues[0]?.message||'评论格式不正确'},{status:400});if(parsed.data.website)return Response.json({success:true,message:'评论已提交'},{status:202});try{const authorToken=randomBytes(24).toString('base64url');const item=createSiteComment({...parsed.data,submitterHash:visitorHash(request),authorTokenHash:tokenHash(authorToken)});if(item.status==='approved'){revalidatePath(parsed.data.targetId);return Response.json({success:true,item,authorToken,message:'评论已自动公开'},{status:201});}if(item.status==='pending')return Response.json({success:true,item,authorToken,message:'评论已提交，系统认为需要审核，通过后会显示在这里'},{status:202});return Response.json({success:true,message:'评论已提交'},{status:202});}catch(error){return Response.json({error:error instanceof Error?error.message:'提交失败，请稍后再试'},{status:429});}}
