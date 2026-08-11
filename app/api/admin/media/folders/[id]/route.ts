import { apiError, requireAdmin } from '@/lib/admin-api';
import { deleteMediaFolder, renameMediaFolder } from '@/lib/cms-store';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  const { id } = await params;
  const body = await request.json().catch(() => null) as { name?: unknown } | null;
  if (!body || typeof body.name !== 'string' || !body.name.trim()) return Response.json({ error: '请输入文件夹名称' }, { status: 400 });
  try { const folder = renameMediaFolder(id, body.name); return folder ? Response.json({ folder }) : Response.json({ error: '文件夹不存在' }, { status: 404 }); }
  catch (error) { return apiError(error); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  const { id } = await params;
  const success = deleteMediaFolder(id);
  return Response.json({ success }, { status: success ? 200 : 404 });
}
