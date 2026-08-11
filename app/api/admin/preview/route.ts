import { requireAdmin } from '@/lib/admin-api';
import { renderMarkdown } from '@/lib/markdown';
export async function POST(request:Request){const denied=await requireAdmin(request,true);if(denied)return denied;const body=await request.json().catch(()=>null);if(typeof body?.content!=='string'||body.content.length>1_000_000)return Response.json({error:'内容无效'},{status:400});return Response.json(await renderMarkdown(body.content));}
