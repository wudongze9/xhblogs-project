import { getSiteTreeMessages } from '@/lib/growth-service';

export const dynamic='force-dynamic';
export async function GET(request:Request){const month=new URL(request.url).searchParams.get('month')||new Date().toISOString().slice(0,7);if(!/^\d{4}-\d{2}$/.test(month))return Response.json({error:'月份格式应为 YYYY-MM'},{status:400});return Response.json({items:getSiteTreeMessages(month)},{headers:{'Cache-Control':'no-store'}});}
