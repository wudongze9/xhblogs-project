import { apiError, requireAdmin } from '@/lib/admin-api';
import { createMediaFolder, listMediaFolders } from '@/lib/cms-store';

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return Response.json({ folders: listMediaFolders() });
}

export async function POST(request: Request) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  const body = await request.json().catch(() => null) as { name?: unknown } | null;
  if (!body || typeof body.name !== 'string' || !body.name.trim()) return Response.json({ error: '请输入文件夹名称' }, { status: 400 });
  try { return Response.json({ folder: createMediaFolder(body.name) }, { status: 201 }); }
  catch (error) { return apiError(error); }
}
