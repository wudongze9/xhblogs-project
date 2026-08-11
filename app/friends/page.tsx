import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import FriendsBoard from './FriendsBoard';
import { getRuntimeSiteConfig } from '@/lib/site-config-store';
import { listFriends } from '@/lib/cms-store';

export function generateMetadata() {
  return {
    title: `友链 | ${getRuntimeSiteConfig().title}`,
    description: '赛博空间里的有趣灵魂',
  };
}

export default function FriendsPage() {
  return (
    <div className="min-h-screen relative pb-20">
      <Navbar />
      <PageTransition>
        <div className="mt-28">
          <FriendsBoard friends={listFriends()} />
        </div>
      </PageTransition>
    </div>
  );
}
