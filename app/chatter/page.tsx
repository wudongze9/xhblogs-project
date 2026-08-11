import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import ChatterBoard from './ChatterBoard';
import { getRuntimeSiteConfig } from '@/lib/site-config-store';
import { listContent } from '@/lib/cms-store';


export function generateMetadata() {
  return {
    title: `杂谈 | ${getRuntimeSiteConfig().title}`,
    description: '日常碎片与灵感记录',
  };
}

export default function ChatterPage() {
  const chatters = listContent({kind:'chatter'});

  return (
    <div className="min-h-screen relative pb-10">
      <Navbar />
      <PageTransition>
        {/* 将解析好的数据传递给客户端组件进行瀑布流渲染 */}
        <ChatterBoard chatters={chatters} />
      </PageTransition>
    </div>
  );
}
