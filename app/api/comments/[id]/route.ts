import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { isSameOrigin } from '@/lib/admin-auth';
import { deleteOwnSiteComment, getSiteComment } from '@/lib/cms-store';

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){if(!isSameOrigin(request))return Response.json({error:'请求来源校验失败'},{status:403});const {id}=await params;const item=getSiteComment(id);if(!item)return Response.json({error:'评论不存在'},{status:404});const token=request.headers.get('x-comment-token')||'';const hash=token?createHash('sha256').update(token).digest('hex'):'';if(!deleteOwnSiteComment(id,hash))return Response.json({error:'只能删除自己提交的评论'},{status:403});revalidatePath(item.targetId);return Response.json({success:true});}
