import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-api';
import { bulkModerateInteractions, getSiteComment, setInteractionVisitorState } from '@/lib/cms-store';

const inputSchema = z.object({
  source: z.enum(['comments', 'guestbook']),
  ids: z.array(z.string().min(1).max(100)).min(1).max(100),
  action: z.enum(['approved', 'rejected', 'delete', 'trust', 'block', 'neutral']),
});

export async function POST(request: Request) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message || '操作参数不正确' }, { status: 400 });

  const { source, ids, action } = parsed.data;
  const commentPaths = source === 'comments'
    ? [...new Set(ids.map(id => getSiteComment(id)?.targetId).filter((path): path is string => Boolean(path)))]
    : [];
  let changed = 0;
  if (action === 'trust' || action === 'block' || action === 'neutral') {
    const state = action === 'trust' ? 'trusted' : action === 'block' ? 'blocked' : 'neutral';
    changed = ids.reduce((total, id) => total + (setInteractionVisitorState(source, id, state) ? 1 : 0), 0);
  } else {
    changed = bulkModerateInteractions(source, ids, action);
  }

  commentPaths.forEach(path => revalidatePath(path));
  if (source === 'guestbook') { revalidatePath('/guestbook'); revalidatePath('/'); }
  return Response.json({ success: true, changed });
}
