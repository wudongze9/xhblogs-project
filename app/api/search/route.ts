import { searchPublicContent } from '@/lib/cms-store';

export function GET(request:Request){
  const params=new URL(request.url).searchParams;const query=(params.get('q')||'').trim();const kind=params.get('kind');
  const page=Math.max(1,Number(params.get('page')||1)||1);const limit=Math.min(20,Math.max(1,Number(params.get('limit')||10)||10));
  if(query.length>100)return Response.json({error:'搜索词最多100个字'},{status:400});
  if(kind&&!['post','chatter','moment'].includes(kind))return Response.json({error:'内容类型无效'},{status:400});
  return Response.json(searchPublicContent({query:query||undefined,kind:kind as 'post'|'chatter'|'moment'|undefined,page,limit}),{headers:{'Cache-Control':'public, max-age=30, stale-while-revalidate=120'}});
}
