import { getTreeOverview } from '@/lib/growth-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get('month') || undefined;
  if (value && !/^\d{4}-\d{2}$/.test(value)) {
    return Response.json({ error: '月份格式应为 YYYY-MM' }, { status: 400 });
  }
  return Response.json(getTreeOverview(value), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
