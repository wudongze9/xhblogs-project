import CreativeWorkshopClient from './CreativeWorkshopClient';
import { getTreeOverview } from '@/lib/growth-service';
import { connection } from 'next/server';
export const instant = false;

export default async function CreativeWorkshopPage() {
  await connection();
  return <CreativeWorkshopClient initialOverview={getTreeOverview()} />;
}
