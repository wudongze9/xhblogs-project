import { revalidatePath } from 'next/cache';
import { requireAdmin, apiError } from '@/lib/admin-api';
import { contentInputSchema } from '@/lib/cms-schema';
import { createContent, listContent } from '@/lib/cms-store';
import type { ContentKind } from '@/lib/cms-types';

export async function GET(request: Request) {
  const denied=await requireAdmin(); if(denied) return denied;
  const url=new URL(request.url); const kind=url.searchParams.get('kind') as ContentKind|null;
  return Response.json({items:listContent({kind:kind||undefined,includeDrafts:true,trash:url.searchParams.get('trash')==='true'})});
}
export async function POST(request: Request) {
  const denied=await requireAdmin(request,true); if(denied) return denied;
  const parsed=contentInputSchema.safeParse(await request.json().catch(()=>null)); if(!parsed.success) return Response.json({error:parsed.error.issues[0]?.message},{status:400});
  try { const item=createContent(parsed.data); revalidatePath('/','layout'); return Response.json({item},{status:201}); } catch(e){return apiError(e);}
}
