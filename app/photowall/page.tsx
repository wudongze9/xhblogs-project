import PhotoWallClient from "./PhotoWallClient";
import { getRuntimeSiteConfig } from '@/lib/site-config-store';
import { listAlbums } from '@/lib/cms-store';

export function generateMetadata() {
  return { title: `照片墙 | ${getRuntimeSiteConfig().title}` };
}

export default function PhotoWallPage() {
  return <PhotoWallClient albums={listAlbums()} />;
}
