import MusicClient from "./MusicClient";
import { getRuntimeSiteConfig } from '@/lib/site-config-store';

// 🌟 这里是服务端渲染，完美支持 metadata
export function generateMetadata() {
  return { title: `音乐馆 | ${getRuntimeSiteConfig().title}` };
}

export default function MusicPage() {
  return <MusicClient />;
}
