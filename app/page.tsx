import Link from 'next/link';

import Navbar from '../components/Navbar';
import PageTransition from '../components/PageTransition';
import SearchBar from '../components/SearchBar';
import CloudPlayer from '../components/CloudPlayer';
import ThemeToggleBlock from '../components/ThemeToggleBlock';
import ProfileCard from '../components/ProfileCard';
import SiteDashboard from '../components/SiteDashboard';
import { listAlbums, listContent, listGuestbookMessages } from '@/lib/cms-store';
import { getRuntimeSiteConfig } from '@/lib/site-config-store';
import LyricBar from '../components/LyricBar';
import { ToastProvider } from '../components/ToastProvider';

import LatestPostsCarousel from '../components/LatestPostsCarousel';
import LatestChatterCarousel from '../components/LatestChatterCarousel';
import HomeThemeRouter from '@/components/HomeThemeRouter';
import PhotoWallPreviewCarousel from '@/components/PhotoWallPreviewCarousel';
import HomeContentFeed, { type HomeContentItem } from '@/components/HomeContentFeed';
import GuestbookWall from '@/components/GuestbookWall';

function formatUpdateTime(dateString: string) {
  if (!dateString || dateString === '1970-01-01') return '刚刚更新';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    if (hours === '00' && mins === '00') return `${year}.${month}.${day}`;
    return `${year}.${month}.${day} ${hours}:${mins}`;
  } catch { return dateString; }
}

function contentSummary(value = '', length = 110) {
  return value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~|\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, length);
}

export default function Home() {
  const siteConfig = getRuntimeSiteConfig();
  const albums = listAlbums();
  const publishedEntries = listContent().filter(item => item.kind === 'post' || item.kind === 'chatter' || item.kind === 'moment');
  const allPosts = publishedEntries.filter(item => item.kind === 'post').map(item=>({...item,formattedDate:formatUpdateTime(item.date)}));
  const top5Posts = allPosts.length > 0 ? allPosts.slice(0, 5) : [{ slug: 'none', title: '暂无文章', description: '快去写第一篇吧！', cover: siteConfig.defaultPostCover, date: '', formattedDate: '' }];
  const allChatters = publishedEntries.filter(item => item.kind === 'chatter').map(item=>({...item,description:item.description||contentSummary(item.content, 80),cover:item.cover||'',formattedDate:formatUpdateTime(item.date)}));
  const top5Chatters = allChatters.length > 0 ? allChatters.slice(0, 5) : [{ slug: 'none', title: '暂无记录', description: '记录一段思绪...', cover: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=1000&auto=format&fit=crop', date: '', formattedDate: '' }];

  const homeItems: HomeContentItem[] = publishedEntries.map(item => ({
    kind: item.kind as HomeContentItem['kind'],
    slug: item.slug,
    href: item.kind === 'post' ? `/posts/${item.slug}` : item.kind === 'chatter' ? `/chatter/${item.slug}` : `/moments#moment-${item.slug}`,
    title: item.title || (item.kind === 'moment' ? '生活动态' : '未命名内容'),
    description: item.description || contentSummary(item.content),
    cover: item.cover || item.images[0] || (item.kind === 'post' ? siteConfig.defaultPostCover : ''),
    formattedDate: formatUpdateTime(item.date),
    tags: item.tags,
  }));
  const featuredSlug = allPosts[0]?.slug;
  const feedItems = homeItems.filter(item => !(item.kind === 'post' && item.slug === featuredSlug));
  const searchItems = publishedEntries.map(item => ({
    slug: item.slug,
    href: item.kind === 'post' ? `/posts/${item.slug}` : item.kind === 'chatter' ? `/chatter/${item.slug}` : `/moments#moment-${item.slug}`,
    kind: item.kind as HomeContentItem['kind'],
    title: item.title || (item.kind === 'moment' ? '生活动态' : '未命名内容'),
    description: item.description || contentSummary(item.content),
    content: item.content,
    tags: item.tags,
    cover: item.cover || item.images[0] || '',
    date: item.date,
    formattedDate: formatUpdateTime(item.date),
  }));

  const chatterCount = allChatters.length;
  const realPhotoCount = albums.reduce((total, album) => total + album.photos.length, 0);
  const latestAlbum = albums.length > 0 ? albums[0] : { id: '', title: '照片墙', description: '查看摄影', cover: siteConfig.defaultPostCover, date: '' };
  const albumPhotos = albums.flatMap(album => album.photos.map(photo => photo.url)).filter(Boolean);
  const guestbookMessages = listGuestbookMessages({ status: 'approved', limit: 6 }).items;

  return (
    <HomeThemeRouter
      posts={top5Posts.map(post => ({ slug: post.slug, title: post.title, description: post.description, content: 'content' in post ? post.content : '', tags: 'tags' in post ? post.tags : [], cover: post.cover, formattedDate: post.formattedDate }))}
      searchPosts={searchItems}
      feedItems={feedItems}
      album={{ id: latestAlbum.id, title: latestAlbum.title, description: latestAlbum.description, cover: latestAlbum.cover, photos: albumPhotos }}
      postCount={allPosts.length}
      chatterCount={chatterCount}
      photoCount={realPhotoCount}
      guestbookMessages={guestbookMessages}
    >
    <ToastProvider>
      <div className="min-h-screen relative pb-10">
        <Navbar />
        <PageTransition>
          {/* 🌟 调整整体容器的内边距，适应手机端更小的屏幕 */}
          <div className="w-full max-w-6xl mx-auto mt-24 sm:mt-28 px-4 sm:px-6 lg:px-10 relative z-10">
            <SearchBar posts={searchItems} />

            <main className="flex flex-col gap-6 w-full mt-6">

              {/* 第一行：个人信息 + 播放器 */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
                {/* 手机上占满1列，电脑上占7列 */}
                <div className="col-span-1 lg:col-span-7 flex flex-col">
                    <ProfileCard postCount={allPosts.length} chatterCount={chatterCount} photoCount={realPhotoCount}/>
                </div>
                {/* 手机上占满1列，电脑上占5列 */}
                <div className="col-span-1 lg:col-span-5 flex flex-col">
                    <CloudPlayer/>
                </div>
              </div>

              {/* 歌词栏 */}
              <div className="w-full mt-[-10px]"><LyricBar/></div>

              {/* 第二行：文章轮播 + 照片墙 + 说说 + 主题切换 */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">

                {/* 左侧：文章轮播 (电脑端占4列，手机端排最上面) */}
                <div className="col-span-1 lg:col-span-4 flex flex-col min-h-[300px]">
                  <LatestPostsCarousel posts={top5Posts} />
                </div>

                {/* 右侧：组合面板 (电脑端占8列) */}
                <div className="col-span-1 lg:col-span-8 flex flex-col gap-6">

                  {/* 照片墙大海报 */}
                  <Link href="/photowall" className="w-full rounded-3xl bg-white/40 dark:bg-slate-800/50 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-xl overflow-hidden transition-all duration-700 hover:scale-[1.02] relative group min-h-[200px] sm:min-h-[220px] flex-shrink-0">
                    <PhotoWallPreviewCarousel fallback={latestAlbum.cover} photos={albumPhotos} alt={latestAlbum.title} className="absolute inset-0 h-full w-full opacity-90" />
                    <div className="pointer-events-none absolute inset-0 z-10 bg-black/30 dark:bg-black/50 group-hover:bg-black/10 transition-colors duration-500"></div>
                    <div className="pointer-events-none absolute bottom-4 left-4 sm:bottom-6 sm:left-6 right-6 z-20">
                      <h3 className="text-2xl sm:text-3xl font-bold text-white mb-1 sm:mb-2 underline decoration-pink-400">{latestAlbum.title}</h3>
                      <p className="text-white/90 text-sm sm:text-lg line-clamp-1">{latestAlbum.description}</p>
                    </div>
                  </Link>

                  {/* 底层网格：说说轮播 + 主题切换器 */}
                  {/* 手机上单列，平板上分3列比例分布 */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full flex-1">
                    <div className="sm:col-span-2 flex flex-col min-h-[200px]">
                      <LatestChatterCarousel chatters={top5Chatters} />
                    </div>
                    <div className="sm:col-span-1 flex flex-col min-h-[120px]">
                      <ThemeToggleBlock />
                    </div>
                  </div>

                </div>
              </div>

              {/* 底部数据面板 */}
              <div className="w-full mt-4"><SiteDashboard/></div>

              <div className="w-full mt-4"><HomeContentFeed items={feedItems} variant="fantasy" /></div>
              <div className="w-full mt-8"><GuestbookWall initialMessages={guestbookMessages} mode="preview" /></div>
            </main>
          </div>
        </PageTransition>
      </div>
    </ToastProvider>
    </HomeThemeRouter>
  );
}
