import fs from 'node:fs';
import path from 'node:path';
import { getSiteDatabase } from '@/lib/site-config-store';
import { connection } from 'next/server';

export async function GET() {
  await connection();
  try {
    const db = getSiteDatabase();
    if ((db.pragma('quick_check', { simple: true }) as string) !== 'ok') throw new Error('db');
    const root = process.env.XHBLOGS_DATA_DIR?.trim() || path.join(process.cwd(), '.data');
    const uploads = path.join(root, 'uploads'); fs.mkdirSync(uploads, { recursive: true }); fs.accessSync(uploads, fs.constants.R_OK | fs.constants.W_OK);
    return Response.json({ status: 'ready' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ status: 'not_ready' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
}
