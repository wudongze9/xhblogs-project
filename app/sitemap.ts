import type { MetadataRoute } from 'next';
import { listContent } from '@/lib/cms-store';
export default function sitemap():MetadataRoute.Sitemap{
  const base=(process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000').replace(/\/$/,'');
  const staticPaths=['','/about','/chatter','/moments','/photowall','/projects','/friends','/timeline','/guestbook'];
  const items=staticPaths.map(path=>({url:`${base}${path}`,lastModified:new Date('2026-08-01')}));
  for(const item of listContent())if(item.kind==='post'||item.kind==='chatter')items.push({url:`${base}/${item.kind==='post'?'posts':'chatter'}/${item.slug}`,lastModified:new Date(item.updatedAt)});
  return items;
}
