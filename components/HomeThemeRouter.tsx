"use client";

import Link from 'next/link';
import type { ReactNode } from 'react';
import Navbar from './Navbar';
import MinimalProfileCard from './MinimalProfileCard';
import { MinimalCalendarCard, MinimalClockCard, MinimalNavigationCard, MinimalSiteStatsCard, MinimalWeatherCard } from './MinimalSidebarCards';
import { useSiteConfig } from './SiteConfigProvider';
import { useTheme } from './ThemeProvider';
import PhotoWallPreviewCarousel from './PhotoWallPreviewCarousel';
import SearchBar from './SearchBar';
import HomeContentFeed, { type HomeContentItem } from './HomeContentFeed';
import LyricBar from './LyricBar';
import GuestbookWall from './GuestbookWall';
import type { GuestbookMessage } from '@/lib/cms-types';

type HomePost = {
  slug: string;
  title: string;
  description: string;
  cover: string;
  formattedDate: string;
  content?: string;
  tags?: string[];
  href?: string;
  kind?: 'post' | 'chatter' | 'moment';
  date?: string;
};

type AlbumSummary = { id: string; title: string; description: string; cover: string; photos: string[] };

export default function HomeThemeRouter({
  children,
  posts,
  searchPosts,
  album,
  postCount,
  chatterCount,
  photoCount,
  feedItems,
  guestbookMessages,
}: {
  children: ReactNode;
  posts: HomePost[];
  searchPosts: HomePost[];
  album: AlbumSummary;
  postCount: number;
  chatterCount: number;
  photoCount: number;
  feedItems: HomeContentItem[];
  guestbookMessages: GuestbookMessage[];
}) {
  const { siteTheme } = useTheme();
  if (siteTheme === 'fantasy') return children;
  return <MinimalHome posts={posts} searchPosts={searchPosts} album={album} postCount={postCount} chatterCount={chatterCount} photoCount={photoCount} feedItems={feedItems} guestbookMessages={guestbookMessages} />;
}

function MinimalHome({ posts, searchPosts, album, postCount, chatterCount, photoCount, feedItems, guestbookMessages }: Omit<Parameters<typeof HomeThemeRouter>[0], 'children'>) {
  const config = useSiteConfig();
  const { isDark, toggleTheme, siteTheme, setSiteTheme } = useTheme();
  const featured = posts[0];

  return (
    <div className="minimal-home min-h-screen pb-16 text-stone-800 dark:text-stone-100">
      <Navbar />
      <section
        className="minimal-hero relative flex min-h-[420px] items-center justify-center overflow-hidden bg-cover bg-center pt-16 sm:min-h-[500px]"
        style={{ backgroundImage: `url(${config.bgImages?.[0] || config.defaultPostCover})` }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-stone-950/70 via-stone-900/35 to-amber-100/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/30 via-transparent to-stone-950/10" />
        <div className="relative z-10 mx-auto w-full max-w-5xl px-6 text-center text-white">
          <p className="text-xs font-black uppercase tracking-[0.36em] text-amber-300">{config.navTitle || config.authorName} · Personal Blog</p>
          <h1 className="mt-5 text-4xl font-black tracking-tight drop-shadow-lg sm:text-6xl">Never Say Never</h1>
          <p className="mt-5 text-sm font-medium text-white/85 drop-shadow sm:text-base">{config.bio}</p>
        </div>
        <div className="minimal-hero-fade absolute inset-x-0 bottom-0 h-20" />
      </section>

      <section className="minimal-wave-bridge relative z-20 -mt-[72px] h-[162px] overflow-visible" aria-label="首页内容过渡">
        <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
          <svg className="minimal-wave-sheet is-back" viewBox="0 0 2880 180" preserveAspectRatio="none">
            <path d="M0 78 C240 26 480 126 720 72 C960 20 1200 118 1440 78 C1680 26 1920 126 2160 72 C2400 20 2640 118 2880 78 L2880 180 L0 180 Z" />
          </svg>
          <svg className="minimal-wave-sheet is-front" viewBox="0 0 2880 180" preserveAspectRatio="none">
            <path d="M0 92 C240 142 480 42 720 92 C960 142 1200 42 1440 92 C1680 142 1920 42 2160 92 C2400 142 2640 42 2880 92 L2880 180 L0 180 Z" />
          </svg>
          <svg className="minimal-wave-line" viewBox="0 0 2880 180" preserveAspectRatio="none">
            <path d="M0 88 C240 42 480 134 720 86 C960 40 1200 132 1440 88 C1680 42 1920 134 2160 86 C2400 40 2640 132 2880 88" />
          </svg>
        </div>
        <div className="absolute inset-x-0 top-[68px] z-10 mx-auto w-full max-w-2xl px-4">
          <SearchBar posts={searchPosts} variant="minimal" />
        </div>
      </section>

      <main className="mx-auto mt-3 grid w-full max-w-[1560px] gap-7 px-4 sm:px-6 lg:grid-cols-[280px_minmax(0,1fr)_300px] lg:px-8">
        <aside className="space-y-6">
          <MinimalProfileCard postCount={postCount} chatterCount={chatterCount} photoCount={photoCount} />
          <MinimalNavigationCard />
          <MinimalClockCard />
          <MinimalSiteStatsCard latestUpdate={posts[0]?.formattedDate || ''} />

          <section className="minimal-card p-5">
            <h2 className="font-bold">外观</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={() => setSiteTheme('fantasy')} className={`rounded-full border px-3 py-2 text-xs font-bold ${siteTheme === 'fantasy' ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-stone-200 dark:border-stone-700'}`}>幻想</button>
              <button onClick={() => setSiteTheme('minimal')} className="rounded-full bg-amber-600 px-3 py-2 text-xs font-bold text-white">暖简</button>
            </div>
            <button onClick={toggleTheme} className="mt-3 w-full rounded-full border border-stone-200 px-3 py-2 text-xs font-bold dark:border-stone-700">{isDark ? '切换到日间' : '切换到夜间'}</button>
          </section>
        </aside>

        <section className="min-w-0">
          <div className="mb-7">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">Welcome back</p>
            <h2 className="mt-2 text-3xl font-black sm:text-4xl">欢迎回来。</h2>
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">读一些新文章，也看看最近生活留下的痕迹。</p>
          </div>

          <div className="mb-6"><LyricBar variant="minimal" /></div>

          {featured && (
            <Link href={`/posts/${featured.slug}`} className="minimal-card group mb-6 grid overflow-hidden p-4 sm:grid-cols-[42%_1fr] sm:p-5">
              <img src={featured.cover || config.defaultPostCover} alt="" className="h-56 w-full rounded-2xl object-cover sm:h-full" />
              <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7">
                <span className="text-xs font-black tracking-widest text-amber-600 dark:text-amber-400">FEATURED</span>
                <h2 className="mt-4 text-2xl font-black leading-snug transition group-hover:text-amber-700 dark:group-hover:text-amber-400">{featured.title}</h2>
                <p className="mt-4 line-clamp-3 text-sm leading-7 text-stone-600 dark:text-stone-400">{featured.description}</p>
                <time className="mt-6 text-xs text-stone-400">{featured.formattedDate}</time>
              </div>
            </Link>
          )}

          <HomeContentFeed items={feedItems} variant="minimal" />
        </section>

        <aside className="space-y-6">
          <MinimalWeatherCard />
          <MinimalCalendarCard />
          <Link href="/photowall" className="minimal-card block overflow-hidden p-4">
            <PhotoWallPreviewCarousel fallback={album.cover} photos={album.photos} alt={album.title} className="h-36 w-full rounded-2xl" />
            <div className="flex items-end justify-between gap-3 px-1 pb-1 pt-4"><div><h2 className="font-black">{album.title}</h2><p className="mt-1 text-xs text-stone-500">{album.description}</p></div><span className="text-xs font-bold text-amber-600">查看</span></div>
          </Link>
          <blockquote className="minimal-card p-6 text-sm leading-7 text-stone-600 dark:text-stone-300"><span className="mr-2 text-3xl font-black text-amber-600">“</span>保持好奇，持续记录。让时间留下可以回看的形状。</blockquote>
        </aside>
      </main>
      <div className="mx-auto mt-10 w-full max-w-[1500px] px-4 sm:px-6 lg:px-8"><GuestbookWall initialMessages={guestbookMessages} mode="preview" /></div>
    </div>
  );
}
