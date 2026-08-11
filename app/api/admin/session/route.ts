import { isAdminAuthenticated } from '@/lib/admin-auth';

export async function GET() {
  return Response.json(
    { authenticated: await isAdminAuthenticated() },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
