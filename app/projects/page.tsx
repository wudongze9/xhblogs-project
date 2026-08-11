import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import ProjectsBoard from './ProjectsBoard';
import { getRuntimeSiteConfig } from '@/lib/site-config-store';
import { listProjects } from '@/lib/cms-store';

export function generateMetadata() {
  return {
    title: `项目矩阵 | ${getRuntimeSiteConfig().title}`,
    description: '开源项目与代码仓库展示',
  };
}

export default function ProjectsPage() {
  return (
    <div className="min-h-screen relative pb-20">
      <Navbar />
      <PageTransition>
        <div className="mt-28">
          <ProjectsBoard projects={listProjects()} />
        </div>
      </PageTransition>
    </div>
  );
}
