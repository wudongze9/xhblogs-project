import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import TimelineClient from '../../components/TimelineClient';
// 🌟 1. 引入 ToastProvider 喵！
import { ToastProvider } from '../../components/ToastProvider';
import { getRuntimeSiteConfig } from '@/lib/site-config-store';
import { listContent } from '@/lib/cms-store';
import type { ContentEntry } from '@/lib/cms-types';

type TimelineContent = ContentEntry & { kind: 'post' | 'chatter' | 'moment' };

export function generateMetadata() {
  return { title: `归档与探索 | ${getRuntimeSiteConfig().title}` };
}

export default function Timeline() {
  const config=getRuntimeSiteConfig();
  const posts = listContent()
    .filter((item): item is TimelineContent => item.kind === 'post' || item.kind === 'chatter' || item.kind === 'moment')
    .map(item => ({
      ...item,
      href: item.kind === 'post' ? `/posts/${item.slug}` : item.kind === 'chatter' ? `/chatter/${item.slug}` : `/moments#moment-${item.slug}`,
      typeLabel: item.kind === 'post' ? '文章' : item.kind === 'chatter' ? '杂谈' : '说说',
      cover: item.cover || item.images[0] || config.defaultPostCover,
      description: item.description || item.content.replace(/[#>*_`~|\-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120),
    }));
  const tagCounts: Record<string, number> = {};
  posts.forEach(post=>(post.tags.length?post.tags:['未分类']).forEach(tag=>{tagCounts[tag]=(tagCounts[tag]||0)+1}));

  const tagsArray = Object.keys(tagCounts)
    .map(name => ({ name, count: tagCounts[name] }))
    .sort((a, b) => b.count - a.count);
  const years = [...new Set(posts.map(post => {
    const year = new Date(post.date).getFullYear();
    return Number.isFinite(year) ? String(year) : '';
  }).filter(Boolean))].sort((a, b) => Number(b) - Number(a));

  return (
    // 🌟 2. 在最外层用 ToastProvider 包裹整个页面
    <ToastProvider>
      <div className="min-h-screen relative pb-32">
        <Navbar />
        <PageTransition>
          <TimelineClient posts={posts} tags={tagsArray} years={years} />
        </PageTransition>
      </div>
    </ToastProvider>
  );
}
