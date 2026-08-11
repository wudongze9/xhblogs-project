import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-api';
import { deleteResource, restoreResource, trashResource } from '@/lib/cms-store';
const allowed=['albums','friends','projects'] as const;type T=typeof allowed[number];function valid(v:string):v is T{return allowed.includes(v as T)}
export async function PATCH(request:Request,{params}:{params:Promise<{type:string;id:string}>}){const denied=await requireAdmin(request,true);if(denied)return denied;const {type,id}=await params;if(!valid(type))return Response.json({error:'类型无效'},{status:404});const ok=restoreResource(type,id);revalidatePath('/','layout');return Response.json({success:ok});}
export async function DELETE(request:Request,{params}:{params:Promise<{type:string;id:string}>}){const denied=await requireAdmin(request,true);if(denied)return denied;const {type,id}=await params;if(!valid(type))return Response.json({error:'类型无效'},{status:404});const permanent=new URL(request.url).searchParams.get('permanent')==='true';const ok=permanent?deleteResource(type,id):trashResource(type,id);revalidatePath('/','layout');return Response.json({success:ok});}
