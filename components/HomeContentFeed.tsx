'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircleMore, Newspaper, Sparkles } from 'lucide-react';

export type HomeContentItem = {
  kind: 'post' | 'chatter' | 'moment';
  slug: string;
  href: string;
  title: string;
  description: string;
  cover: string;
  formattedDate: string;
  tags: string[];
};

const typeMeta = {
  post: { label: '文章', Icon: Newspaper },
  chatter: { label: '杂谈', Icon: Sparkles },
  moment: { label: '说说', Icon: MessageCircleMore },
};

export default function HomeContentFeed({ items, variant = 'minimal', pageSize = 5 }: { items: HomeContentItem[]; variant?: 'minimal' | 'fantasy'; pageSize?: number }) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const currentItems = useMemo(() => items.slice((currentPage - 1) * pageSize, currentPage * pageSize), [items, currentPage, pageSize]);
  const minimal = variant === 'minimal';

  function changePage(next: number) {
    setPage(Math.min(pageCount, Math.max(1, next)));
    window.requestAnimationFrame(() => document.getElementById(`home-content-feed-${variant}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  return (
    <section id={`home-content-feed-${variant}`} className="scroll-mt-28">
      <div className="mb-4 flex items-end justify-between gap-4 px-1">
        <div><p className={`text-[10px] font-black uppercase tracking-[.24em] ${minimal ? 'text-amber-600 dark:text-amber-400' : 'text-indigo-500 dark:text-indigo-300'}`}>Latest stories</p><h2 className="mt-1 text-xl font-black">全部更新</h2></div>
        <span className="text-xs font-bold text-stone-400">文章 · 杂谈 · 说说，共 {items.length} 条</span>
      </div>
      <div className="space-y-5">
        {currentItems.map((item, index) => {
          const meta = typeMeta[item.kind];
          const Icon = meta.Icon;
          const imageRight = index % 2 === 1;
          return <Link key={`${item.kind}-${item.slug}`} href={item.href} className={`${minimal ? 'minimal-card' : 'border border-white/40 bg-white/55 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-800/55'} group grid min-h-[132px] overflow-hidden rounded-[1.4rem] transition hover:-translate-y-0.5 hover:shadow-2xl ${item.cover ? (imageRight ? 'sm:grid-cols-[minmax(0,1fr)_168px]' : 'sm:grid-cols-[168px_minmax(0,1fr)]') : 'grid-cols-[84px_minmax(0,1fr)] sm:grid-cols-[104px_minmax(0,1fr)]'}`}>
            {item.cover ? <img src={item.cover} alt="" loading="lazy" decoding="async" className={`h-36 w-full object-cover sm:h-full ${imageRight ? 'sm:order-2' : ''}`} /> : <div className={`grid min-h-[132px] place-items-center ${minimal ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/35 dark:text-amber-300' : 'bg-indigo-500/10 text-indigo-500'}`}><Icon size={28} strokeWidth={1.6} /></div>}
            <div className={`flex min-w-0 flex-col justify-center p-5 ${imageRight && item.cover ? 'sm:order-1' : ''}`}>
              <div className="mb-2 flex flex-wrap items-center gap-2"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black ${item.kind === 'post' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' : item.kind === 'chatter' ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'}`}><Icon size={11} />{meta.label}</span>{item.tags.slice(0, 2).map(tag => <span key={tag} className="rounded-full bg-stone-100/80 px-2 py-1 text-[9px] font-bold text-stone-500 dark:bg-stone-800 dark:text-stone-400">{tag}</span>)}</div>
              <h3 className={`line-clamp-2 text-lg font-black leading-snug transition ${minimal ? 'group-hover:text-amber-700 dark:group-hover:text-amber-400' : 'group-hover:text-indigo-600 dark:group-hover:text-indigo-300'}`}>{item.title}</h3>
              <p className="mt-2 line-clamp-2 text-xs leading-6 text-stone-500 dark:text-stone-400">{item.description}</p>
              <time className="mt-3 text-[10px] font-medium text-stone-400">{item.formattedDate}</time>
            </div>
          </Link>;
        })}
        {!items.length && <div className={`${minimal ? 'minimal-card' : 'rounded-3xl border border-white/40 bg-white/50 dark:border-white/10 dark:bg-slate-800/50'} py-16 text-center text-sm text-stone-400`}>还没有公开内容</div>}
      </div>
      {pageCount > 1 && <nav className="mt-7 flex items-center justify-center gap-3" aria-label="首页内容分页"><button type="button" onClick={() => changePage(currentPage - 1)} disabled={currentPage === 1} className="inline-flex h-10 items-center gap-1 rounded-full border border-stone-200 bg-white/80 px-4 text-xs font-black text-stone-600 shadow-sm transition hover:border-amber-300 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-stone-700 dark:bg-stone-900/80 dark:text-stone-300"><ChevronLeft size={14} />上一页</button><span className="min-w-16 text-center text-xs font-black text-stone-500">{currentPage} / {pageCount}</span><button type="button" onClick={() => changePage(currentPage + 1)} disabled={currentPage === pageCount} className="inline-flex h-10 items-center gap-1 rounded-full border border-stone-200 bg-white/80 px-4 text-xs font-black text-stone-600 shadow-sm transition hover:border-amber-300 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-stone-700 dark:bg-stone-900/80 dark:text-stone-300">下一页<ChevronRight size={14} /></button></nav>}
    </section>
  );
}
