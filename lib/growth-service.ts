import 'server-only';

import { randomUUID } from 'node:crypto';
import { getSiteDatabase } from './site-config-store';
import type { DailyMissionKey, TreeAchievement, TreeMission, TreeOverview, TreeRecord } from './cms-types';

const db = getSiteDatabase();
const ZONE = 'Asia/Shanghai';

db.exec(`
  CREATE TABLE IF NOT EXISTS growth_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_id TEXT NOT NULL,
    exp_delta INTEGER NOT NULL DEFAULT 0,
    event_at TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    UNIQUE(event_type, source_type, source_id)
  );
  CREATE INDEX IF NOT EXISTS growth_events_date_idx ON growth_events(event_at DESC);

  CREATE TABLE IF NOT EXISTS daily_missions (
    mission_date TEXT NOT NULL,
    mission_key TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    target INTEGER NOT NULL DEFAULT 1,
    completed_at TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY(mission_date, mission_key)
  );

  CREATE TABLE IF NOT EXISTS achievement_unlocks (
    achievement_id TEXT PRIMARY KEY,
    unlocked_at TEXT NOT NULL,
    snapshot_json TEXT NOT NULL
  );
`);

function parseJson<T>(value: string, fallback: T): T {
  try { return JSON.parse(value) as T; } catch { return fallback; }
}

function dayInChina(value: string | Date) {
  if (typeof value === 'string') {
    const direct = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (direct) return `${direct[1]}-${direct[2].padStart(2, '0')}-${direct[3].padStart(2, '0')}`;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function now() { return new Date().toISOString(); }
function monthOf(value: string) { return dayInChina(value).slice(0, 7); }

function expForLevel(level: number) {
  if (level <= 1) return 150;
  return 150 + Math.floor((2000 * (level - 1)) / ((level - 1) + 10));
}

export function calculateLevel(totalExp: number) {
  let level = 1;
  let remainingExp = Math.max(0, totalExp);
  let expNeededForNextLevel = expForLevel(level);
  while (remainingExp >= expNeededForNextLevel) {
    remainingExp -= expNeededForNextLevel;
    level += 1;
    expNeededForNextLevel = expForLevel(level);
  }
  return { level, remainingExp, expNeededForNextLevel, progressPercent: Number(((remainingExp / expNeededForNextLevel) * 100).toFixed(1)) };
}

function levelTitle(level: number) {
  if (level >= 50) return '真理造物主';
  if (level >= 30) return '深空领航者';
  if (level >= 20) return '贤者舰长';
  if (level >= 10) return '星曜指挥官';
  if (level >= 5) return '矩阵构筑师';
  if (level >= 3) return '忆晶培育员';
  if (level >= 2) return '记忆领航员';
  return '见习航记员';
}

const missionLabels: Record<DailyMissionKey, string> = {
  publish_content: '完成一次创作发布',
  upload_photo: '收录一张光影记忆',
  review_guestbook: '回应一条访客通讯',
};

function touchMission(date: string, key: DailyMissionKey, increment = 1, eventAt = now()) {
  const target = 1;
  db.prepare(`
    INSERT INTO daily_missions(mission_date,mission_key,progress,target,completed_at,updated_at)
    VALUES (?,?,?,?,?,?)
    ON CONFLICT(mission_date,mission_key) DO UPDATE SET
      progress=daily_missions.progress+excluded.progress,
      completed_at=COALESCE(daily_missions.completed_at,excluded.completed_at),
      updated_at=excluded.updated_at
  `).run(date, key, increment, target, increment >= target ? eventAt : null, now());
}

function insertEvent(eventType: string, sourceType: string, sourceId: string, expDelta: number, eventAt: string, metadata: Record<string, unknown> = {}) {
  const result = db.prepare(`
    INSERT OR IGNORE INTO growth_events(id,event_type,source_type,source_id,exp_delta,event_at,metadata_json,created_at)
    VALUES (?,?,?,?,?,?,?,?)
  `).run(randomUUID(), eventType, sourceType, sourceId, expDelta, eventAt, JSON.stringify(metadata), now());
  return result.changes > 0;
}

function ensureActiveDay(eventAt: string) {
  const day = dayInChina(eventAt);
  insertEvent('active_day', 'day', day, 100, `${day}T00:00:00+08:00`, { label: '每日首次有效创作' });
}

export function recordPublishedContent(entry: { id: string; kind: string; title: string; date: string }) {
  if (!['post', 'chatter', 'moment'].includes(entry.kind)) return;
  const exp = entry.kind === 'post' ? 50 : entry.kind === 'chatter' ? 20 : 10;
  const eventAt = entry.date || now();
  if (insertEvent('content', entry.kind, entry.id, exp, eventAt, { title: entry.title })) {
    ensureActiveDay(eventAt);
    touchMission(dayInChina(eventAt), 'publish_content', 1, eventAt);
    refreshAchievementUnlocks(eventAt);
  }
}

export function recordAlbumPhotos(album: { id: string; date: string; photos: Array<{ id: string }> }) {
  const eventAt = album.date || now();
  let added = false;
  for (const photo of album.photos) {
    if (insertEvent('photo', 'album_photo', photo.id, 0, eventAt, { albumId: album.id })) {
      touchMission(dayInChina(eventAt), 'upload_photo', 1, eventAt);
      added = true;
    }
  }
  if (added) refreshAchievementUnlocks(eventAt);
}

export function recordGuestbookReview(messageId: string, reviewedAt = now()) {
  if (insertEvent('guestbook_review', 'guestbook', messageId, 0, reviewedAt)) {
    touchMission(dayInChina(reviewedAt), 'review_guestbook', 1, reviewedAt);
  }
}

type Definition = { id: string; title: string; group: TreeAchievement['group']; condition: string; target: number; tier: number };
const definitions: Definition[] = [
  ...[[1,'见习航记员'],[2,'忆晶刻印'],[3,'忆晶培育员'],[5,'矩阵构筑师'],[10,'星图编录师'],[15,'星曜领航官'],[20,'航史认证'],[30,'深空领航'],[40,'深渊守望'],[50,'真理造物主']].map(([target,title],index) => ({ id:`lvl-${target}`, title:String(title), group:'level' as const, condition:`总资质等级达到 Lv.${target}`, target:Number(target), tier:index+1 })),
  ...[[10,'初学乍练'],[50,'渐入佳境'],[100,'百篇达成'],[150,'笔耕不辍'],[200,'二百硕果'],[250,'文如泉涌'],[300,'三百大观'],[400,'著作等身'],[450,'言为心声'],[500,'真理之卷']].flatMap(([target,title],index) => ([
    { id:`post-${target}`, title:String(title), group:'post' as const, condition:`累计发布 ${target} 篇文章`, target:Number(target), tier:index+1 },
    { id:`chatter-${target}`, title:String(title), group:'chatter' as const, condition:`累计发布 ${target} 篇杂谈`, target:Number(target), tier:index+1 },
  ])),
  ...[[10,'初次碎念'],[50,'活跃思维'],[100,'百念连结'],[200,'二百瞬息'],[300,'三百回眸'],[400,'四百心语'],[500,'五百流光'],[600,'六百繁星'],[700,'七百幻梦'],[800,'八百真理']].map(([target,title],index) => ({ id:`moment-${target}`, title:String(title), group:'moment' as const, condition:`累计记录 ${target} 条说说`, target:Number(target), tier:index+1 })),
  ...[[10,'光影初现'],[50,'时光捕手'],[100,'森罗万象']].map(([target,title],index) => ({ id:`photo-${target}`, title:String(title), group:'photo' as const, condition:`累计收录 ${target} 张照片`, target:Number(target), tier:[3,6,10][index] })),
  ...[[10,'初结羁绊'],[20,'高朋满座'],[50,'知己遍天下']].map(([target,title],index) => ({ id:`friend-${target}`, title:String(title), group:'friend' as const, condition:`累计结交 ${target} 位友链`, target:Number(target), tier:[3,6,10][index] })),
];

function countSnapshot() {
  const kinds = Object.fromEntries((db.prepare("SELECT kind,COUNT(*) count FROM content_entries WHERE status='published' AND deleted_at IS NULL GROUP BY kind").all() as Array<{kind:string;count:number}>).map(row => [row.kind, Number(row.count)]));
  const photos = Number((db.prepare('SELECT COUNT(*) count FROM album_photos p JOIN albums a ON a.id=p.album_id WHERE a.deleted_at IS NULL').get() as {count:number}).count);
  const friends = Number((db.prepare('SELECT COUNT(*) count FROM friends WHERE deleted_at IS NULL').get() as {count:number}).count);
  const totalExp = Number((db.prepare('SELECT COALESCE(SUM(exp_delta),0) total FROM growth_events').get() as {total:number}).total);
  return { ...calculateLevel(totalExp), totalExp, posts:Number(kinds.post||0), chatters:Number(kinds.chatter||0), moments:Number(kinds.moment||0), photos, friends };
}

function definitionCurrent(definition: Definition, snapshot: ReturnType<typeof countSnapshot>) {
  if (definition.group === 'level') return snapshot.level;
  if (definition.group === 'post') return snapshot.posts;
  if (definition.group === 'chatter') return snapshot.chatters;
  if (definition.group === 'moment') return snapshot.moments;
  if (definition.group === 'photo') return snapshot.photos;
  return snapshot.friends;
}

export function refreshAchievementUnlocks(unlockedAt = now()) {
  const snapshot = countSnapshot();
  const insert = db.prepare('INSERT OR IGNORE INTO achievement_unlocks(achievement_id,unlocked_at,snapshot_json) VALUES (?,?,?)');
  for (const definition of definitions) {
    if (definitionCurrent(definition, snapshot) >= definition.target) insert.run(definition.id, unlockedAt, JSON.stringify(snapshot));
  }
}

function backfillGrowth() {
  const contents = db.prepare("SELECT id,kind,title,sort_date FROM content_entries WHERE status='published' AND deleted_at IS NULL AND kind IN ('post','chatter','moment') ORDER BY sort_date").all() as Array<{id:string;kind:string;title:string;sort_date:string}>;
  for (const entry of contents) recordPublishedContent({ id:entry.id, kind:entry.kind, title:entry.title, date:entry.sort_date });
  const photos = db.prepare('SELECT p.id,p.album_id,a.album_date FROM album_photos p JOIN albums a ON a.id=p.album_id ORDER BY a.album_date,p.sort_order').all() as Array<{id:string;album_id:string;album_date:string}>;
  for (const photo of photos) recordAlbumPhotos({ id:photo.album_id, date:photo.album_date, photos:[{id:photo.id}] });
  const messages = db.prepare("SELECT id,COALESCE(reviewed_at,created_at) reviewed_at FROM guestbook_messages WHERE status='approved'").all() as Array<{id:string;reviewed_at:string}>;
  for (const message of messages) recordGuestbookReview(message.id, message.reviewed_at);
  refreshAchievementUnlocks(contents.at(-1)?.sort_date || now());
}

let growthBackfilled = false;

export function ensureGrowthBackfill() {
  if (growthBackfilled) return;
  backfillGrowth();
  growthBackfilled = true;
}

function missionRows(date: string): TreeMission[] {
  const rows = db.prepare('SELECT mission_key,progress,target,completed_at FROM daily_missions WHERE mission_date=?').all(date) as Array<{mission_key:DailyMissionKey;progress:number;target:number;completed_at:string|null}>;
  const byKey = new Map(rows.map(row => [row.mission_key,row]));
  return (Object.keys(missionLabels) as DailyMissionKey[]).map(key => {
    const row = byKey.get(key);
    return { key, label:missionLabels[key], progress:Number(row?.progress||0), target:Number(row?.target||1), completedAt:row?.completed_at||null };
  });
}

function achievements(snapshot: ReturnType<typeof countSnapshot>) {
  const unlocked = new Map((db.prepare('SELECT achievement_id,unlocked_at FROM achievement_unlocks').all() as Array<{achievement_id:string;unlocked_at:string}>).map(row => [row.achievement_id,row.unlocked_at]));
  return definitions.map(definition => ({ ...definition, current:definitionCurrent(definition,snapshot), unlockedAt:unlocked.get(definition.id)||null }));
}

function streakDays() {
  const days = new Set((db.prepare("SELECT source_id FROM growth_events WHERE event_type='active_day'").all() as Array<{source_id:string}>).map(row => row.source_id));
  const cursor = new Date(`${dayInChina(new Date())}T12:00:00+08:00`);
  if (!days.has(dayInChina(cursor))) cursor.setDate(cursor.getDate()-1);
  let streak = 0;
  while (days.has(dayInChina(cursor))) { streak += 1; cursor.setDate(cursor.getDate()-1); }
  return streak;
}

function contentRecords(month: string): TreeRecord[] {
  const rows = db.prepare("SELECT id,kind,slug,title,description,cover_url,sort_date FROM content_entries WHERE status='published' AND deleted_at IS NULL AND kind IN ('post','chatter','moment') AND substr(sort_date,1,7)=? ORDER BY sort_date DESC").all(month) as Array<Record<string,string>>;
  return rows.map(row => ({
    id:row.id, type:row.kind as TreeRecord['type'], title:row.title, description:row.description, date:row.sort_date, image:row.cover_url,
    href:row.kind === 'post' ? `/posts/${row.slug}` : row.kind === 'chatter' ? `/chatter/${row.slug}` : `/moments#moment-${row.id}`,
  }));
}

function collectionRecords(month: string): TreeRecord[] {
  const albums = db.prepare("SELECT id,title,description,cover_url,album_date FROM albums WHERE deleted_at IS NULL AND substr(album_date,1,7)=? ORDER BY album_date DESC").all(month) as Array<Record<string,string>>;
  const projects = db.prepare("SELECT id,name,description,icon FROM projects WHERE deleted_at IS NULL ORDER BY sort_order").all() as Array<Record<string,string>>;
  const friends = db.prepare("SELECT id,name,description,avatar FROM friends WHERE deleted_at IS NULL ORDER BY sort_order").all() as Array<Record<string,string>>;
  return [
    ...albums.map(row => ({ id:row.id,type:'album' as const,title:row.title,description:row.description,date:row.album_date,image:row.cover_url,href:`/photowall#album-${row.id}` })),
    ...projects.map(row => ({ id:row.id,type:'project' as const,title:row.name,description:row.description,date:`${month}-01`,image:row.icon,href:'/projects' })),
    ...friends.map(row => ({ id:row.id,type:'friend' as const,title:row.name,description:row.description,date:`${month}-01`,image:row.avatar,href:'/friends' })),
  ];
}

export function getSiteTreeMessages(month: string): TreeRecord[] {
  const rows = db.prepare("SELECT id,author_name,content,created_at FROM guestbook_messages WHERE status='approved' AND deleted_at IS NULL AND substr(created_at,1,7)=? ORDER BY created_at DESC").all(month) as Array<Record<string,string>>;
  return rows.map(row => ({ id:`site-${row.id}`,type:'message',title:row.content,description:row.content,date:row.created_at,image:'',href:'/guestbook',source:'site',author:row.author_name }));
}

export function getTreeOverview(requestedMonth?: string): TreeOverview {
  ensureGrowthBackfill();
  refreshAchievementUnlocks();
  const snapshot = countSnapshot();
  const available = new Set<string>();
  for (const row of db.prepare("SELECT sort_date date FROM content_entries WHERE status='published' AND deleted_at IS NULL AND kind IN ('post','chatter','moment')").all() as Array<{date:string}>) available.add(monthOf(row.date));
  for (const row of db.prepare('SELECT album_date date FROM albums WHERE deleted_at IS NULL').all() as Array<{date:string}>) available.add(monthOf(row.date));
  for (const row of db.prepare("SELECT created_at date FROM guestbook_messages WHERE status='approved' AND deleted_at IS NULL").all() as Array<{date:string}>) available.add(monthOf(row.date));
  const availableMonths = [...available].filter(Boolean).sort();
  const month = requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : (availableMonths.at(-1)||dayInChina(new Date()).slice(0,7));
  const today = dayInChina(new Date());
  const allAchievements = achievements(snapshot);
  const records = [...contentRecords(month),...collectionRecords(month),...getSiteTreeMessages(month)].sort((a,b) => b.date.localeCompare(a.date));
  const stats = {
    post:records.filter(row=>row.type==='post').length,
    chatter:records.filter(row=>row.type==='chatter').length,
    moment:records.filter(row=>row.type==='moment').length,
    photo:Number((db.prepare("SELECT COUNT(*) count FROM album_photos p JOIN albums a ON a.id=p.album_id WHERE a.deleted_at IS NULL AND substr(a.album_date,1,7)=?").get(month) as {count:number}).count),
    message:records.filter(row=>row.type==='message').length,
    collection:records.filter(row=>['album','project','friend'].includes(row.type)).length,
  };
  return {
    month, availableMonths, level:snapshot.level, title:levelTitle(snapshot.level), totalExp:snapshot.totalExp,
    remainingExp:snapshot.remainingExp, expNeededForNextLevel:snapshot.expNeededForNextLevel, progressPercent:snapshot.progressPercent,
    todayExp:Number((db.prepare('SELECT COALESCE(SUM(exp_delta),0) total FROM growth_events WHERE substr(event_at,1,10)=?').get(today) as {total:number}).total),
    streakDays:streakDays(), activeDays:Number((db.prepare("SELECT COUNT(*) count FROM growth_events WHERE event_type='active_day'").get() as {count:number}).count),
    missions:missionRows(today), achievements:allAchievements,
    recentUnlocks:allAchievements.filter(item=>item.unlockedAt).sort((a,b)=>(b.unlockedAt||'').localeCompare(a.unlockedAt||'')).slice(0,5),
    stats, records,
  };
}

export function readGrowthEvents(limit = 20) {
  ensureGrowthBackfill();
  return (db.prepare('SELECT * FROM growth_events ORDER BY event_at DESC LIMIT ?').all(Math.min(100,Math.max(1,limit))) as Array<Record<string,unknown>>).map(row => ({
    id:String(row.id), eventType:String(row.event_type), sourceType:String(row.source_type), sourceId:String(row.source_id), expDelta:Number(row.exp_delta), eventAt:String(row.event_at), metadata:parseJson(String(row.metadata_json),{}),
  }));
}
