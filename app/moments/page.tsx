import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import MomentList from './MomentList';
import { getRuntimeSiteConfig } from '@/lib/site-config-store';
import { listContent } from '@/lib/cms-store';

export function generateMetadata() {
  return {
    title: `说说 | ${getRuntimeSiteConfig().title}`,
    description: '生活动态与瞬间记录',
  };
}

export default function MomentsPage() {
  const runtimeConfig = getRuntimeSiteConfig();
  const allMoments = listContent({kind:'moment'}).map(item=>({...item,id:item.slug}));

  return (
    <div className="min-h-screen relative pb-10 flex flex-col">
      <Navbar />
      <PageTransition className="flex-1 flex flex-col">
        <MomentList
          moments={allMoments}
          authorName={runtimeConfig.authorName}
          avatarUrl={runtimeConfig.avatarUrl}
        />
      </PageTransition>
    </div>
  );
}
