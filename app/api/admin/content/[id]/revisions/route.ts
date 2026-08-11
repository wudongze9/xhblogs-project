import { requireAdmin } from '@/lib/admin-api';
import { listRevisions, restoreRevision } from '@/lib/cms-store';
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){const denied=await requireAdmin();if(denied)return denied;const {id}=await params;return Response.json({items:listRevisions(id)});}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){const denied=await requireAdmin(request,true);if(denied)return denied;const {id}=await params;const body=await request.json().catch(()=>null);const item=typeof body?.revisionId==='string'?restoreRevision(id,body.revisionId):null;return item?Response.json({item}):Response.json({error:'版本不存在'},{status:404});}
