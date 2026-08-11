import CreativeWorkshopClient from './CreativeWorkshopClient';
import { getTreeOverview } from '@/lib/growth-service';

export default function CreativeWorkshopPage() {
  return <CreativeWorkshopClient initialOverview={getTreeOverview()} />;
}
