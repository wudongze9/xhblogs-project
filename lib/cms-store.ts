import 'server-only';

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import matter from 'gray-matter';
import { albums as seedAlbums } from '@/data/albums';
import { friendsData as seedFriends } from '@/data/friends';
import { projectsData as seedProjects } from '@/data/projects';
import { getRuntimeSiteConfig, getSiteDatabase } from './site-config-store';
import { moderateInteraction, type VisitorState } from './interaction-moderation';
import { recordAlbumPhotos, recordGuestbookReview, recordPublishedContent } from './growth-service';
import type { AlbumRecord, CommentTargetType, ContentEntry, ContentKind, FriendRecord, GuestbookMessage, GuestbookStatus, MediaAsset, MediaFolder, ProjectRecord, SiteComment } from './cms-types';
import type { ContentInput } from './cms-schema';

const db = getSiteDatabase();

type RevisionRow = { id: string; content_id: string; snapshot_json: string; created_at: string };
type AlbumRow = { id: string; title: string; description: string; cover_url: string; album_date: string; sort_order: number; deleted_at: string | null };
type AlbumPhotoRow = { id: string; album_id: string; url: string; caption: string; sort_order: number };
type FriendRow = { id: string; name: string; url: string; description: string; avatar: string; theme_color: string; sort_order: number; deleted_at: string | null };
type ProjectRow = { id: string; name: string; description: string; icon: string; github_url: string; tags_json: string; sort_order: number; deleted_at: string | null };
type MediaRow = { id: string; original_name: string; mime_type: string; size: number; folder_id: string | null; created_at: string; deleted_at: string | null };
type MediaFolderRow = { id: string; name: string; item_count: number; created_at: string };

db.exec(`
  CREATE TABLE IF NOT EXISTS cms_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS content_entries (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL,
    description TEXT NOT NULL, content_md TEXT NOT NULL, cover_url TEXT NOT NULL,
    tags_json TEXT NOT NULL, mood TEXT NOT NULL, location TEXT NOT NULL, images_json TEXT NOT NULL,
    status TEXT NOT NULL, published_at TEXT, sort_date TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT,
    UNIQUE(kind, slug)
  );
  CREATE INDEX IF NOT EXISTS content_public_idx ON content_entries(kind, status, deleted_at, sort_date DESC);
  CREATE TABLE IF NOT EXISTS content_revisions (
    id TEXT PRIMARY KEY, content_id TEXT NOT NULL, snapshot_json TEXT NOT NULL, created_at TEXT NOT NULL,
    FOREIGN KEY(content_id) REFERENCES content_entries(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS revisions_content_idx ON content_revisions(content_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS albums (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, cover_url TEXT NOT NULL, album_date TEXT NOT NULL, sort_order INTEGER NOT NULL, deleted_at TEXT);
  CREATE TABLE IF NOT EXISTS album_photos (id TEXT PRIMARY KEY, album_id TEXT NOT NULL, url TEXT NOT NULL, caption TEXT NOT NULL, sort_order INTEGER NOT NULL, FOREIGN KEY(album_id) REFERENCES albums(id) ON DELETE CASCADE);
  CREATE TABLE IF NOT EXISTS friends (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, description TEXT NOT NULL, avatar TEXT NOT NULL, theme_color TEXT NOT NULL, sort_order INTEGER NOT NULL, deleted_at TEXT);
  CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, icon TEXT NOT NULL, github_url TEXT NOT NULL, tags_json TEXT NOT NULL, sort_order INTEGER NOT NULL, deleted_at TEXT);
  CREATE TABLE IF NOT EXISTS media_assets (id TEXT PRIMARY KEY, stored_name TEXT NOT NULL UNIQUE, original_name TEXT NOT NULL, mime_type TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL, deleted_at TEXT);
  CREATE TABLE IF NOT EXISTS media_folders (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS guestbook_messages (
    id TEXT PRIMARY KEY, author_name TEXT NOT NULL, content TEXT NOT NULL,
    note_style INTEGER NOT NULL, status TEXT NOT NULL, submitter_hash TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, reviewed_at TEXT, deleted_at TEXT
  );
  CREATE INDEX IF NOT EXISTS guestbook_public_idx ON guestbook_messages(status, deleted_at, created_at DESC);
  CREATE INDEX IF NOT EXISTS guestbook_rate_idx ON guestbook_messages(submitter_hash, created_at DESC);
  CREATE TABLE IF NOT EXISTS site_comments (
    id TEXT PRIMARY KEY, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
    parent_id TEXT, author_name TEXT NOT NULL, content TEXT NOT NULL,
    status TEXT NOT NULL, is_admin INTEGER NOT NULL DEFAULT 0,
    submitter_hash TEXT NOT NULL, author_token_hash TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, reviewed_at TEXT, deleted_at TEXT,
    FOREIGN KEY(parent_id) REFERENCES site_comments(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS site_comments_public_idx ON site_comments(target_type,target_id,status,deleted_at,created_at);
  CREATE INDEX IF NOT EXISTS site_comments_review_idx ON site_comments(status,deleted_at,created_at DESC);
  CREATE INDEX IF NOT EXISTS site_comments_rate_idx ON site_comments(submitter_hash,created_at DESC);
  CREATE TABLE IF NOT EXISTS interaction_visitors (
    submitter_hash TEXT PRIMARY KEY, state TEXT NOT NULL DEFAULT 'neutral', updated_at TEXT NOT NULL
  );
`);

function ensureColumn(table: string, name: string, definition: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some(column => column.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
}
for (const table of ['guestbook_messages', 'site_comments']) {
  ensureColumn(table, 'risk_score', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(table, 'moderation_reasons_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(table, 'moderation_source', "TEXT NOT NULL DEFAULT 'manual'");
}

const mediaColumns = db.prepare('PRAGMA table_info(media_assets)').all() as Array<{ name: string }>;
if (!mediaColumns.some(column => column.name === 'folder_id')) {
  db.exec('ALTER TABLE media_assets ADD COLUMN folder_id TEXT REFERENCES media_folders(id) ON DELETE SET NULL');
}
db.exec('CREATE INDEX IF NOT EXISTS media_folder_idx ON media_assets(folder_id, deleted_at, created_at DESC)');
db.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS content_search USING fts5(
  content_id UNINDEXED, kind UNINDEXED, slug UNINDEXED, title, description, body, tags,
  tokenize = 'unicode61'
)`);

function json<T>(value: string, fallback: T): T { try { return JSON.parse(value) as T; } catch { return fallback; } }
function now() { return new Date().toISOString(); }
function syncSearchIndex(id: string) {
  db.prepare('DELETE FROM content_search WHERE content_id=?').run(id);
  const row = db.prepare("SELECT id,kind,slug,title,description,content_md,tags_json FROM content_entries WHERE id=? AND status='published' AND deleted_at IS NULL AND kind IN ('post','chatter','moment')").get(id) as Record<string, unknown> | undefined;
  if (row) db.prepare('INSERT INTO content_search(content_id,kind,slug,title,description,body,tags) VALUES (?,?,?,?,?,?,?)').run(row.id,row.kind,row.slug,row.title,row.description,row.content_md,json(String(row.tags_json),[]).join(' '));
}
const rebuildSearchIndex = db.transaction(() => {
  db.prepare('DELETE FROM content_search').run();
  const rows = db.prepare("SELECT id FROM content_entries WHERE status='published' AND deleted_at IS NULL AND kind IN ('post','chatter','moment')").all() as Array<{id:string}>;
  rows.forEach(row => syncSearchIndex(row.id));
});
if (!db.prepare('SELECT 1 FROM cms_migrations WHERE name=?').get('content-search-fts5-v1')) {
  rebuildSearchIndex.immediate();
  db.prepare('INSERT INTO cms_migrations(name,applied_at) VALUES (?,?)').run('content-search-fts5-v1', now());
}
function readMarkdownDirectory(kind: ContentKind, directory: string) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).filter((name) => name.endsWith('.md')).map((name) => {
    const parsed = matter(fs.readFileSync(path.join(directory, name), 'utf8'));
    const slug = name.replace(/\.md$/, '');
    return { kind, slug, data: parsed.data, content: parsed.content.trim() };
  });
}

const migrateLegacy = db.transaction(() => {
  if (db.prepare('SELECT 1 FROM cms_migrations WHERE name = ?').get('legacy-content-v1')) return;
  const root = process.cwd();
  const entries = [
    ...readMarkdownDirectory('post', path.join(root, 'posts')),
    ...readMarkdownDirectory('chatter', path.join(root, 'chatters')),
    ...readMarkdownDirectory('moment', path.join(root, 'moments')),
  ];
  const aboutPath = path.join(root, 'app', 'about', 'about.md');
  if (fs.existsSync(aboutPath)) {
    const parsed = matter(fs.readFileSync(aboutPath, 'utf8'));
    entries.push({ kind: 'about', slug: 'about', data: parsed.data, content: parsed.content.trim() });
  }
  const insertContent = db.prepare(`INSERT OR IGNORE INTO content_entries
    (id,kind,slug,title,description,content_md,cover_url,tags_json,mood,location,images_json,status,published_at,sort_date,created_at,updated_at,deleted_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)`);
  for (const entry of entries) {
    const date = String(entry.data.date || now());
    insertContent.run(randomUUID(), entry.kind, entry.slug, String(entry.data.title || (entry.kind === 'about' ? '关于我' : entry.slug)), String(entry.data.description || ''), entry.content, String(entry.data.cover || ''), JSON.stringify(Array.isArray(entry.data.tags) ? entry.data.tags : []), String(entry.data.mood || ''), String(entry.data.location || ''), JSON.stringify(Array.isArray(entry.data.images) ? entry.data.images : []), 'published', date, date, now(), now());
  }
  const insertAlbum = db.prepare('INSERT OR IGNORE INTO albums(id,title,description,cover_url,album_date,sort_order,deleted_at) VALUES (?,?,?,?,?,?,NULL)');
  const insertPhoto = db.prepare('INSERT OR IGNORE INTO album_photos(id,album_id,url,caption,sort_order) VALUES (?,?,?,?,?)');
  seedAlbums.forEach((album, index) => { insertAlbum.run(album.id, album.title, album.description, album.cover, album.date, index); album.photos.forEach((photo, photoIndex) => insertPhoto.run(`${album.id}-${photoIndex}`, album.id, photo.url, photo.caption || '', photoIndex)); });
  const insertFriend = db.prepare('INSERT OR IGNORE INTO friends(id,name,url,description,avatar,theme_color,sort_order,deleted_at) VALUES (?,?,?,?,?,?,?,NULL)');
  seedFriends.forEach((friend, index) => insertFriend.run(friend.id, friend.name, friend.url, friend.description, friend.avatar, friend.themeColor, index));
  const insertProject = db.prepare('INSERT OR IGNORE INTO projects(id,name,description,icon,github_url,tags_json,sort_order,deleted_at) VALUES (?,?,?,?,?,?,?,NULL)');
  seedProjects.forEach((project, index) => insertProject.run(project.id, project.name, project.description, project.icon, project.githubUrl, JSON.stringify(project.tags), index));
  db.prepare('INSERT INTO cms_migrations(name,applied_at) VALUES (?,?)').run('legacy-content-v1', now());
});
migrateLegacy.immediate();

const migrateDeveloperShowcase = db.transaction(() => {
  if (db.prepare('SELECT 1 FROM cms_migrations WHERE name = ?').get('developer-agent-showcase-v2')) return;

  const legacySeeds = [
    ['post', 'first'],
    ['post', '2222'],
    ['post', 'long-test-article'],
    ['chatter', '2026-03-25-originium-research'],
    ['moment', 'moment-1777128883968'],
    ['moment', 'moment-1777171461214'],
    ['moment', 'moment-1777182725435'],
  ] as const;
  const removeLegacy = db.prepare('DELETE FROM content_entries WHERE kind = ? AND slug = ?');
  legacySeeds.forEach(([kind, slug]) => removeLegacy.run(kind, slug));

  const root = process.cwd();
  const entries = [
    ...readMarkdownDirectory('post', path.join(root, 'posts')),
    ...readMarkdownDirectory('chatter', path.join(root, 'chatters')),
    ...readMarkdownDirectory('moment', path.join(root, 'moments')),
  ];
  const aboutPath = path.join(root, 'app', 'about', 'about.md');
  if (fs.existsSync(aboutPath)) {
    const parsed = matter(fs.readFileSync(aboutPath, 'utf8'));
    entries.push({ kind: 'about', slug: 'about', data: parsed.data, content: parsed.content.trim() });
  }

  const upsertContent = db.prepare(`
    INSERT INTO content_entries
      (id,kind,slug,title,description,content_md,cover_url,tags_json,mood,location,images_json,status,published_at,sort_date,created_at,updated_at,deleted_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)
    ON CONFLICT(kind,slug) DO UPDATE SET
      title=excluded.title, description=excluded.description, content_md=excluded.content_md,
      cover_url=excluded.cover_url, tags_json=excluded.tags_json, mood=excluded.mood,
      location=excluded.location, images_json=excluded.images_json, status='published',
      published_at=COALESCE(content_entries.published_at, excluded.published_at),
      sort_date=excluded.sort_date, updated_at=excluded.updated_at, deleted_at=NULL
  `);
  for (const entry of entries) {
    const stamp = now();
    const date = String(entry.data.date || stamp);
    upsertContent.run(
      randomUUID(), entry.kind, entry.slug,
      String(entry.data.title || (entry.kind === 'about' ? '关于我' : entry.slug)),
      String(entry.data.description || ''), entry.content, String(entry.data.cover || ''),
      JSON.stringify(Array.isArray(entry.data.tags) ? entry.data.tags : []),
      String(entry.data.mood || ''), String(entry.data.location || ''),
      JSON.stringify(Array.isArray(entry.data.images) ? entry.data.images : []),
      'published', date, date, stamp, stamp,
    );
  }

  db.prepare('DELETE FROM projects WHERE id = ?').run('proj_1775049332705');
  const upsertProject = db.prepare(`
    INSERT INTO projects(id,name,description,icon,github_url,tags_json,sort_order,deleted_at)
    VALUES (?,?,?,?,?,?,?,NULL)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,
      icon=excluded.icon,github_url=excluded.github_url,tags_json=excluded.tags_json,
      sort_order=excluded.sort_order,deleted_at=NULL
  `);
  seedProjects.forEach((project, index) => upsertProject.run(
    project.id, project.name, project.description, project.icon,
    project.githubUrl, JSON.stringify(project.tags), index,
  ));

  db.prepare('DELETE FROM friends WHERE id = ?').run('amiya');
  const upsertFriend = db.prepare(`
    INSERT INTO friends(id,name,url,description,avatar,theme_color,sort_order,deleted_at)
    VALUES (?,?,?,?,?,?,?,NULL)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url,
      description=excluded.description,avatar=excluded.avatar,
      theme_color=excluded.theme_color,sort_order=excluded.sort_order,deleted_at=NULL
  `);
  seedFriends.forEach((friend, index) => upsertFriend.run(
    friend.id, friend.name, friend.url, friend.description,
    friend.avatar, friend.themeColor, index,
  ));

  const demoMessages = [
    ['demo-guestbook-01', '前端同学小周', '首页的双主题很有想法，Agent 文章也把工程细节讲清楚了，期待后续的评测实践。', 1, '2026-08-10T09:20:00.000Z'],
    ['demo-guestbook-02', '后端练习生', '路过打卡！很喜欢“不要相信描述，去检查状态”这句话，已经贴到自己的项目 README 里了。', 4, '2026-08-09T13:45:00.000Z'],
    ['demo-guestbook-03', 'AI 工程笔记', '工具调用轨迹做得很直观，希望以后能看到 RAG 评测集和多 Agent 协作的完整复盘。', 6, '2026-08-08T05:30:00.000Z'],
    ['demo-guestbook-04', '匿名访客', '从计算机专业课程一路做到完整产品很酷，祝每一次构建都是绿色！', 2, '2026-08-07T15:10:00.000Z'],
  ] as const;
  const insertMessage = db.prepare(`
    INSERT OR IGNORE INTO guestbook_messages
      (id,author_name,content,note_style,status,submitter_hash,created_at,updated_at,reviewed_at,deleted_at)
    VALUES (?,?,?,?,?,'demo-seed',?,?,?,NULL)
  `);
  demoMessages.forEach(([id, author, content, style, createdAt]) =>
    insertMessage.run(id, author, content, style, 'approved', createdAt, createdAt, createdAt));

  db.prepare('INSERT INTO cms_migrations(name,applied_at) VALUES (?,?)')
    .run('developer-agent-showcase-v2', now());
});

migrateDeveloperShowcase.immediate();

const seedNativeComments = db.transaction(() => {
  if (db.prepare('SELECT 1 FROM cms_migrations WHERE name=?').get('native-comments-v1')) return;
  const rows = [
    ['demo-comment-agent-01', 'post', '/posts/building-reliable-agent', null, '算法课代表', '这篇把 Agent 的失败状态讲得很真实。尤其是“工具成功不代表任务成功”，对我排查工作流很有帮助。', 0, '2026-08-09T08:30:00.000Z'],
    ['demo-comment-agent-02', 'post', '/posts/building-reliable-agent', 'demo-comment-agent-01', '林序', '感谢认可！下一篇会继续补充可观测性、重试边界和评测集的实现细节。', 1, '2026-08-09T10:10:00.000Z'],
    ['demo-comment-tool-01', 'post', '/posts/agent-tool-calling-fullstack', null, '后端练习生', '前后端事件流这一段很清楚，建议后续再加一个工具超时后的补偿事务示例。', 0, '2026-08-10T12:20:00.000Z'],
  ] as const;
  const insert = db.prepare(`INSERT OR IGNORE INTO site_comments
    (id,target_type,target_id,parent_id,author_name,content,status,is_admin,submitter_hash,author_token_hash,created_at,updated_at,reviewed_at,deleted_at)
    VALUES (?,?,?,?,?,?,'approved',?,'demo-seed','',?,?,?,NULL)`);
  rows.forEach(([id,targetType,targetId,parentId,author,content,isAdmin,createdAt]) => insert.run(id,targetType,targetId,parentId,author,content,isAdmin,createdAt,createdAt,createdAt));
  db.prepare('INSERT INTO cms_migrations(name,applied_at) VALUES (?,?)').run('native-comments-v1', now());
});
seedNativeComments.immediate();

const removeLegacyGithubCommentsConfig=db.transaction(()=>{if(db.prepare('SELECT 1 FROM cms_migrations WHERE name=?').get('remove-github-comments-v1'))return;const row=db.prepare('SELECT config_json FROM site_settings WHERE id=1').get() as {config_json:string}|undefined;if(row){const config=json<Record<string,unknown>>(row.config_json,{});delete config.gitalkConfig;db.prepare('UPDATE site_settings SET config_json=?,updated_at=? WHERE id=1').run(JSON.stringify(config),now());}db.prepare('INSERT INTO cms_migrations(name,applied_at) VALUES (?,?)').run('remove-github-comments-v1',now());});
removeLegacyGithubCommentsConfig.immediate();

type ContentRow = Record<string, unknown>;
function mapContent(row: ContentRow): ContentEntry {
  return { id: String(row.id), kind: row.kind as ContentKind, slug: String(row.slug), title: String(row.title), description: String(row.description), content: String(row.content_md), cover: String(row.cover_url), tags: json(String(row.tags_json), []), mood: String(row.mood), location: String(row.location), images: json(String(row.images_json), []), status: row.status as ContentEntry['status'], publishedAt: row.published_at ? String(row.published_at) : null, date: String(row.sort_date), createdAt: String(row.created_at), updatedAt: String(row.updated_at), deletedAt: row.deleted_at ? String(row.deleted_at) : null };
}
export function listContent(options: { kind?: ContentKind; includeDrafts?: boolean; trash?: boolean } = {}) {
  const clauses = [options.trash ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL']; const values: unknown[] = [];
  if (options.kind) { clauses.push('kind = ?'); values.push(options.kind); }
  if (!options.includeDrafts) clauses.push("status = 'published'");
  return (db.prepare(`SELECT * FROM content_entries WHERE ${clauses.join(' AND ')} ORDER BY sort_date DESC, updated_at DESC`).all(...values) as ContentRow[]).map(mapContent);
}
export function getContentBySlug(kind: ContentKind, slug: string, includeDrafts = false, includeDeleted = false) {
  const row = db.prepare(`SELECT * FROM content_entries WHERE kind=? AND slug=? ${includeDeleted ? '' : 'AND deleted_at IS NULL'} ${includeDrafts ? '' : "AND status='published'"}`).get(kind, slug) as ContentRow | undefined;
  return row ? mapContent(row) : null;
}
export function getContentById(id: string, includeDeleted = false) { const row = db.prepare(`SELECT * FROM content_entries WHERE id=? ${includeDeleted ? '' : 'AND deleted_at IS NULL'}`).get(id) as ContentRow | undefined; return row ? mapContent(row) : null; }
function saveRevision(entry: ContentEntry) { db.prepare('INSERT INTO content_revisions(id,content_id,snapshot_json,created_at) VALUES (?,?,?,?)').run(randomUUID(), entry.id, JSON.stringify(entry), now()); db.prepare('DELETE FROM content_revisions WHERE content_id=? AND id NOT IN (SELECT id FROM content_revisions WHERE content_id=? ORDER BY created_at DESC LIMIT 50)').run(entry.id, entry.id); }
export function createContent(input: ContentInput) { const id = randomUUID(); const stamp = now(); db.transaction(()=>{db.prepare(`INSERT INTO content_entries(id,kind,slug,title,description,content_md,cover_url,tags_json,mood,location,images_json,status,published_at,sort_date,created_at,updated_at,deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)`).run(id,input.kind,input.slug,input.title,input.description,input.content,input.cover,JSON.stringify(input.tags),input.mood,input.location,JSON.stringify(input.images),input.status,input.status==='published'?stamp:null,input.date,stamp,stamp);syncSearchIndex(id);})(); const entry=getContentById(id)!; if(entry.status==='published'&&entry.kind!=='about') recordPublishedContent({id:entry.id,kind:entry.kind,title:entry.title,date:entry.publishedAt||entry.date}); return entry; }
export function updateContent(id: string, input: ContentInput, restoreDeleted = false) { const current=getContentById(id,restoreDeleted); if(!current) return null; const run=db.transaction(()=>{ saveRevision(current); db.prepare(`UPDATE content_entries SET kind=?,slug=?,title=?,description=?,content_md=?,cover_url=?,tags_json=?,mood=?,location=?,images_json,status=?,published_at=?,sort_date=?,updated_at=?${restoreDeleted?',deleted_at=NULL':''} WHERE id=?`).run(input.kind,input.slug,input.title,input.description,input.content,input.cover,JSON.stringify(input.tags),input.mood,input.location,JSON.stringify(input.images),input.status,input.status==='published'?(current.publishedAt||now()):null,input.date,now(),id); syncSearchIndex(id); }); run(); const entry=getContentById(id); if(entry?.status==='published'&&entry.kind!=='about') recordPublishedContent({id:entry.id,kind:entry.kind,title:entry.title,date:entry.publishedAt||entry.date}); return entry; }
export function trashContent(id: string) { return db.transaction(()=>{const changed=db.prepare('UPDATE content_entries SET deleted_at=?,updated_at=? WHERE id=?').run(now(),now(),id).changes>0;syncSearchIndex(id);return changed;})(); }
export function restoreContent(id: string) { return db.transaction(()=>{const changed=db.prepare('UPDATE content_entries SET deleted_at=NULL,updated_at=? WHERE id=?').run(now(),id).changes>0;syncSearchIndex(id);return changed;})(); }
export function permanentlyDeleteContent(id: string) { return db.transaction(()=>{db.prepare('DELETE FROM content_search WHERE content_id=?').run(id);return db.prepare('DELETE FROM content_entries WHERE id=? AND deleted_at IS NOT NULL').run(id).changes>0;})(); }

export function searchPublicContent(input:{query?:string;kind?:'post'|'chatter'|'moment';page:number;limit:number}) {
  const offset=(input.page-1)*input.limit; const values:unknown[]=[]; const filters:string[]=[];
  if(input.kind){filters.push('c.kind=?');values.push(input.kind);}
  if(input.query){filters.unshift('content_search MATCH ?');values.unshift(input.query.replace(/["']/g,' ').trim().split(/\s+/).filter(Boolean).map(term=>`"${term}"*`).join(' '));}
  const where=filters.length?`WHERE ${filters.join(' AND ')}`:'';
  const from=input.query?'content_search c JOIN content_entries e ON e.id=c.content_id':'content_entries e JOIN content_search c ON c.content_id=e.id';
  const rank=input.query?'bm25(content_search) ASC,':'e.sort_date DESC,';
  const total=Number((db.prepare(`SELECT COUNT(*) count FROM ${from} ${where}`).get(...values) as {count:number}).count);
  const rows=db.prepare(`SELECT c.kind,c.slug,c.title,c.description,c.tags,e.sort_date,${input.query?"snippet(content_search,5,'<mark>','</mark>','…',24)":"substr(c.description,1,180)"} snippet FROM ${from} ${where} ORDER BY ${rank} e.updated_at DESC LIMIT ? OFFSET ?`).all(...values,input.limit,offset) as Array<Record<string,unknown>>;
  return {items:rows.map(row=>({kind:row.kind,slug:row.slug,href:row.kind==='post'?`/posts/${row.slug}`:row.kind==='chatter'?`/chatter/${row.slug}`:`/moments#moment-${row.slug}`,title:row.title,description:row.description,snippet:row.snippet,tags:String(row.tags||'').split(' ').filter(Boolean),date:row.sort_date})),page:input.page,limit:input.limit,total};
}
export function listRevisions(id: string) { return (db.prepare('SELECT id,content_id,snapshot_json,created_at FROM content_revisions WHERE content_id=? ORDER BY created_at DESC').all(id) as RevisionRow[]).map((row)=>({ id:row.id, contentId:row.content_id, snapshot:json(row.snapshot_json,{}), createdAt:row.created_at })); }
export function restoreRevision(contentId: string, revisionId: string) { const revision=db.prepare('SELECT snapshot_json FROM content_revisions WHERE id=? AND content_id=?').get(revisionId,contentId) as {snapshot_json:string}|undefined; if(!revision) return null; const old=json<ContentEntry>(revision.snapshot_json,{} as ContentEntry); return updateContent(contentId,{kind:old.kind,slug:old.slug,title:old.title,description:old.description,content:old.content,cover:old.cover,tags:old.tags,mood:old.mood,location:old.location,images:old.images,status:old.status,date:old.date}); }

export function listAlbums(includeDeleted=false): AlbumRecord[] { const rows=db.prepare(`SELECT * FROM albums ${includeDeleted?'':'WHERE deleted_at IS NULL'} ORDER BY sort_order, album_date DESC`).all() as AlbumRow[]; const photos=db.prepare('SELECT * FROM album_photos WHERE album_id=? ORDER BY sort_order'); return rows.map((r)=>({id:r.id,title:r.title,description:r.description,cover:r.cover_url,date:r.album_date,sortOrder:r.sort_order,deletedAt:r.deleted_at,photos:(photos.all(r.id) as AlbumPhotoRow[]).map(p=>({id:p.id,url:p.url,caption:p.caption,sortOrder:p.sort_order}))})); }
export function listFriends(includeDeleted=false): FriendRecord[] { return (db.prepare(`SELECT * FROM friends ${includeDeleted?'':'WHERE deleted_at IS NULL'} ORDER BY sort_order`).all() as FriendRow[]).map(r=>({id:r.id,name:r.name,url:r.url,description:r.description,avatar:r.avatar,themeColor:r.theme_color,sortOrder:r.sort_order,deletedAt:r.deleted_at})); }
export function listProjects(includeDeleted=false): ProjectRecord[] { return (db.prepare(`SELECT * FROM projects ${includeDeleted?'':'WHERE deleted_at IS NULL'} ORDER BY sort_order`).all() as ProjectRow[]).map(r=>({id:r.id,name:r.name,description:r.description,icon:r.icon,githubUrl:r.github_url,tags:json(r.tags_json,[]),sortOrder:r.sort_order,deletedAt:r.deleted_at})); }

export function upsertAlbum(input: Omit<AlbumRecord,'deletedAt'>) { const run=db.transaction(()=>{db.prepare('INSERT INTO albums(id,title,description,cover_url,album_date,sort_order,deleted_at) VALUES (?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,cover_url=excluded.cover_url,album_date=excluded.album_date,sort_order=excluded.sort_order,deleted_at=NULL').run(input.id,input.title,input.description,input.cover,input.date,input.sortOrder); db.prepare('DELETE FROM album_photos WHERE album_id=?').run(input.id); const insert=db.prepare('INSERT INTO album_photos(id,album_id,url,caption,sort_order) VALUES (?,?,?,?,?)'); input.photos.forEach((p,i)=>insert.run(p.id||randomUUID(),input.id,p.url,p.caption,p.sortOrder??i));}); run(); const album=listAlbums().find(a=>a.id===input.id)!; recordAlbumPhotos({id:album.id,date:album.date,photos:album.photos.map(photo=>({id:photo.id}))}); return album; }
export function upsertFriend(input: Omit<FriendRecord,'deletedAt'>) { db.prepare('INSERT INTO friends(id,name,url,description,avatar,theme_color,sort_order,deleted_at) VALUES (?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url,description=excluded.description,avatar=excluded.avatar,theme_color=excluded.theme_color,sort_order=excluded.sort_order,deleted_at=NULL').run(input.id,input.name,input.url,input.description,input.avatar,input.themeColor,input.sortOrder); return listFriends().find(x=>x.id===input.id)!; }
export function upsertProject(input: Omit<ProjectRecord,'deletedAt'>) { db.prepare('INSERT INTO projects(id,name,description,icon,github_url,tags_json,sort_order,deleted_at) VALUES (?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,icon=excluded.icon,github_url=excluded.github_url,tags_json=excluded.tags_json,sort_order=excluded.sort_order,deleted_at=NULL').run(input.id,input.name,input.description,input.icon,input.githubUrl,JSON.stringify(input.tags),input.sortOrder); return listProjects().find(x=>x.id===input.id)!; }
export function trashResource(type:'albums'|'friends'|'projects',id:string) { return db.prepare(`UPDATE ${type} SET deleted_at=? WHERE id=?`).run(now(),id).changes>0; }
export function restoreResource(type:'albums'|'friends'|'projects',id:string) { return db.prepare(`UPDATE ${type} SET deleted_at=NULL WHERE id=?`).run(id).changes>0; }
export function deleteResource(type:'albums'|'friends'|'projects',id:string) { return db.prepare(`DELETE FROM ${type} WHERE id=? AND deleted_at IS NOT NULL`).run(id).changes>0; }

export function createMediaAsset(data:{storedName:string;originalName:string;mimeType:string;size:number;folderId?:string|null}) { const id=randomUUID(); const folderId=data.folderId&&db.prepare('SELECT 1 FROM media_folders WHERE id=?').get(data.folderId)?data.folderId:null; db.prepare('INSERT INTO media_assets(id,stored_name,original_name,mime_type,size,created_at,deleted_at,folder_id) VALUES (?,?,?,?,?,?,NULL,?)').run(id,data.storedName,data.originalName,data.mimeType,data.size,now(),folderId); return getMediaAsset(id)!; }
export function getMediaAsset(id:string,includeDeleted=false):MediaAsset|null { const r=db.prepare(`SELECT * FROM media_assets WHERE id=? ${includeDeleted?'':'AND deleted_at IS NULL'}`).get(id) as MediaRow | undefined; return r?{id:r.id,originalName:r.original_name,mimeType:r.mime_type,size:r.size,url:`/media/${r.id}`,folderId:r.folder_id||null,createdAt:r.created_at,deletedAt:r.deleted_at}:null; }
export function getMediaStoredName(id:string){const r=db.prepare('SELECT stored_name FROM media_assets WHERE id=? AND deleted_at IS NULL').get(id) as {stored_name:string}|undefined; return r?.stored_name;}
export function listMedia(includeDeleted=false):MediaAsset[]{return (db.prepare(`SELECT * FROM media_assets ${includeDeleted?'':'WHERE deleted_at IS NULL'} ORDER BY created_at DESC`).all() as MediaRow[]).map(r=>({id:r.id,originalName:r.original_name,mimeType:r.mime_type,size:r.size,url:`/media/${r.id}`,folderId:r.folder_id||null,createdAt:r.created_at,deletedAt:r.deleted_at}));}
export function listMediaFolders():MediaFolder[]{return (db.prepare(`SELECT f.id,f.name,f.created_at,COUNT(m.id) AS item_count FROM media_folders f LEFT JOIN media_assets m ON m.folder_id=f.id AND m.deleted_at IS NULL GROUP BY f.id ORDER BY f.name COLLATE NOCASE`).all() as MediaFolderRow[]).map(r=>({id:r.id,name:r.name,itemCount:Number(r.item_count),createdAt:r.created_at}));}
export function createMediaFolder(name:string){const clean=name.trim().slice(0,80);if(!clean)throw new Error('文件夹名称不能为空');const id=randomUUID();db.prepare('INSERT INTO media_folders(id,name,created_at) VALUES (?,?,?)').run(id,clean,now());return listMediaFolders().find(folder=>folder.id===id)!;}
export function renameMediaFolder(id:string,name:string){const clean=name.trim().slice(0,80);if(!clean)throw new Error('文件夹名称不能为空');const changed=db.prepare('UPDATE media_folders SET name=? WHERE id=?').run(clean,id).changes;if(!changed)return null;return listMediaFolders().find(folder=>folder.id===id)||null;}
export function deleteMediaFolder(id:string){return db.transaction(()=>{db.prepare('UPDATE media_assets SET folder_id=NULL WHERE folder_id=?').run(id);return db.prepare('DELETE FROM media_folders WHERE id=?').run(id).changes>0;})();}
export function moveMediaToFolder(id:string,folderId:string|null){if(folderId&&!db.prepare('SELECT 1 FROM media_folders WHERE id=?').get(folderId))return false;return db.prepare('UPDATE media_assets SET folder_id=? WHERE id=? AND deleted_at IS NULL').run(folderId,id).changes>0;}
export function mediaUsageCount(id:string){const needle=`%/media/${id}%`;const queries=[['SELECT COUNT(*) AS count FROM content_entries WHERE deleted_at IS NULL AND (cover_url LIKE ? OR images_json LIKE ? OR content_md LIKE ?)',3],['SELECT COUNT(*) AS count FROM albums WHERE deleted_at IS NULL AND cover_url LIKE ?',1],['SELECT COUNT(*) AS count FROM album_photos WHERE url LIKE ?',1],['SELECT COUNT(*) AS count FROM profiles WHERE avatar_url LIKE ? OR social_json LIKE ?',2],['SELECT COUNT(*) AS count FROM site_settings WHERE config_json LIKE ?',1]] as const;return queries.reduce((total,[sql,count])=>total+Number((db.prepare(sql).get(...Array(count).fill(needle)) as {count:number}).count),0);}
export function trashMedia(id:string){if(mediaUsageCount(id)>0)return false;return db.prepare('UPDATE media_assets SET deleted_at=? WHERE id=?').run(now(),id).changes>0;}

type ModeratedRow = Record<string, unknown>;
function mapGuestbook(row: ModeratedRow): GuestbookMessage {
  return { id: String(row.id), author: String(row.author_name), content: String(row.content), noteStyle: Number(row.note_style), status: row.status as GuestbookStatus, createdAt: String(row.created_at), reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null, deletedAt: row.deleted_at ? String(row.deleted_at) : null, riskScore:Number(row.risk_score||0), moderationReasons:json(String(row.moderation_reasons_json||'[]'),[]), moderationSource:row.moderation_source==='automatic'?'automatic':'manual', visitorState:(row.visitor_state||'neutral') as VisitorState };
}
export function listGuestbookMessages(options: { status?: GuestbookStatus; page?: number; limit?: number; includeDeleted?: boolean } = {}) {
  const page=Math.max(1,options.page||1);const limit=Math.min(50,Math.max(1,options.limit||20));const clauses=[options.includeDeleted?'1=1':'deleted_at IS NULL'];const values:unknown[]=[];
  if(options.status){clauses.push('status=?');values.push(options.status);}
  const where=clauses.join(' AND ');const total=Number((db.prepare(`SELECT COUNT(*) AS count FROM guestbook_messages WHERE ${where}`).get(...values) as {count:number}).count);
  const rows=db.prepare(`SELECT g.*,COALESCE(v.state,'neutral') visitor_state FROM guestbook_messages g LEFT JOIN interaction_visitors v ON v.submitter_hash=g.submitter_hash WHERE ${where} ORDER BY g.created_at DESC LIMIT ? OFFSET ?`).all(...values,limit,(page-1)*limit) as ModeratedRow[];
  return {items:rows.map(mapGuestbook),total,page,pageCount:Math.max(1,Math.ceil(total/limit))};
}
export function createGuestbookMessage(input:{author:string;content:string;submitterHash:string}) {
  const tenMinutesAgo=new Date(Date.now()-10*60*1000).toISOString();
  const recent=Number((db.prepare('SELECT COUNT(*) AS count FROM guestbook_messages WHERE submitter_hash=? AND created_at>=?').get(input.submitterHash,tenMinutesAgo) as {count:number}).count);
  if(recent>=3) throw new Error('留言有点频繁，请十分钟后再试');
  const duplicate=db.prepare('SELECT 1 FROM guestbook_messages WHERE submitter_hash=? AND content=? AND created_at>=?').get(input.submitterHash,input.content,new Date(Date.now()-24*60*60*1000).toISOString());
  if(duplicate) throw new Error('这条留言已经提交过了');
  const id=randomUUID();const stamp=now();const style=Math.abs([...id].reduce((sum,char)=>sum+char.charCodeAt(0),0))%8;
  const moderation=moderateInteractionForVisitor(input.content,input.submitterHash);
  db.prepare('INSERT INTO guestbook_messages(id,author_name,content,note_style,status,submitter_hash,created_at,updated_at,reviewed_at,deleted_at,risk_score,moderation_reasons_json,moderation_source) VALUES (?,?,?,?,?,?,?,?,?,NULL,?,?,?)').run(id,input.author||'匿名访客',input.content,style,moderation.status,input.submitterHash,stamp,stamp,moderation.status==='approved'?stamp:null,moderation.score,JSON.stringify(moderation.reasons),moderation.source);
  if(moderation.status==='approved')recordGuestbookReview(id,stamp);
  return mapGuestbook(db.prepare(`SELECT g.*,COALESCE(v.state,'neutral') visitor_state FROM guestbook_messages g LEFT JOIN interaction_visitors v ON v.submitter_hash=g.submitter_hash WHERE g.id=?`).get(id) as ModeratedRow);
}
export function reviewGuestbookMessage(id:string,status:GuestbookStatus){const stamp=now();const changed=db.prepare("UPDATE guestbook_messages SET status=?,reviewed_at=?,updated_at=?,moderation_source='manual' WHERE id=? AND deleted_at IS NULL").run(status,stamp,stamp,id).changes>0;if(changed&&status==='approved')recordGuestbookReview(id,stamp);return changed;}
export function trashGuestbookMessage(id:string){return db.prepare('UPDATE guestbook_messages SET deleted_at=?,updated_at=? WHERE id=?').run(now(),now(),id).changes>0;}

function mapSiteComment(row:ModeratedRow):SiteComment {
  return { id:String(row.id),targetType:row.target_type as CommentTargetType,targetId:String(row.target_id),parentId:row.parent_id?String(row.parent_id):null,author:String(row.author_name),content:String(row.content),status:row.status as GuestbookStatus,isAdmin:Boolean(row.is_admin),createdAt:String(row.created_at),reviewedAt:row.reviewed_at?String(row.reviewed_at):null,deletedAt:row.deleted_at?String(row.deleted_at):null,riskScore:Number(row.risk_score||0),moderationReasons:json(String(row.moderation_reasons_json||'[]'),[]),moderationSource:row.moderation_source==='automatic'?'automatic':'manual',visitorState:(row.visitor_state||'neutral') as VisitorState };
}
export function listSiteComments(options:{targetType?:CommentTargetType;targetId?:string;status?:GuestbookStatus;page?:number;limit?:number;includeDeleted?:boolean}={}) {
  const page=Math.max(1,options.page||1);const limit=Math.min(100,Math.max(1,options.limit||30));const clauses=[options.includeDeleted?'1=1':'deleted_at IS NULL'];const values:unknown[]=[];
  if(options.targetType){clauses.push('target_type=?');values.push(options.targetType);}if(options.targetId){clauses.push('target_id=?');values.push(options.targetId);}if(options.status){clauses.push('status=?');values.push(options.status);}
  const where=clauses.join(' AND ');const total=Number((db.prepare(`SELECT COUNT(*) count FROM site_comments WHERE ${where}`).get(...values) as {count:number}).count);
  const direction=options.targetType&&options.targetId?'ASC':'DESC';const rows=db.prepare(`SELECT c.*,COALESCE(v.state,'neutral') visitor_state FROM site_comments c LEFT JOIN interaction_visitors v ON v.submitter_hash=c.submitter_hash WHERE ${where} ORDER BY c.created_at ${direction} LIMIT ? OFFSET ?`).all(...values,limit,(page-1)*limit) as ModeratedRow[];
  return {items:rows.map(mapSiteComment),total,page,pageCount:Math.max(1,Math.ceil(total/limit))};
}
export function createSiteComment(input:{targetType:CommentTargetType;targetId:string;parentId?:string|null;author:string;content:string;submitterHash:string;authorTokenHash:string;isAdmin?:boolean}) {
  if(input.parentId){const parent=db.prepare('SELECT target_type,target_id FROM site_comments WHERE id=? AND status=? AND deleted_at IS NULL').get(input.parentId,'approved') as {target_type:string;target_id:string}|undefined;if(!parent||parent.target_type!==input.targetType||parent.target_id!==input.targetId)throw new Error('回复的评论不存在或尚未公开');}
  if(!input.isAdmin){const since=new Date(Date.now()-10*60*1000).toISOString();const recent=Number((db.prepare('SELECT COUNT(*) count FROM site_comments WHERE submitter_hash=? AND created_at>=?').get(input.submitterHash,since) as {count:number}).count);if(recent>=5)throw new Error('评论有点频繁，请十分钟后再试');const duplicate=db.prepare('SELECT 1 FROM site_comments WHERE submitter_hash=? AND target_type=? AND target_id=? AND content=? AND created_at>=?').get(input.submitterHash,input.targetType,input.targetId,input.content,new Date(Date.now()-24*60*60*1000).toISOString());if(duplicate)throw new Error('这条评论已经提交过了');}
  const id=randomUUID();const stamp=now();const moderation=input.isAdmin?{status:'approved' as const,score:0,reasons:['作者回复'],source:'manual' as const}:moderateInteractionForVisitor(input.content,input.submitterHash);const status=moderation.status;
  db.prepare(`INSERT INTO site_comments(id,target_type,target_id,parent_id,author_name,content,status,is_admin,submitter_hash,author_token_hash,created_at,updated_at,reviewed_at,deleted_at,risk_score,moderation_reasons_json,moderation_source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,?,?,?)`).run(id,input.targetType,input.targetId,input.parentId||null,input.author||'匿名访客',input.content,status,input.isAdmin?1:0,input.submitterHash,input.authorTokenHash,stamp,stamp,status==='approved'?stamp:null,moderation.score,JSON.stringify(moderation.reasons),moderation.source);
  return mapSiteComment(db.prepare(`SELECT c.*,COALESCE(v.state,'neutral') visitor_state FROM site_comments c LEFT JOIN interaction_visitors v ON v.submitter_hash=c.submitter_hash WHERE c.id=?`).get(id) as ModeratedRow);
}
export function getSiteComment(id:string){const row=db.prepare(`SELECT c.*,COALESCE(v.state,'neutral') visitor_state FROM site_comments c LEFT JOIN interaction_visitors v ON v.submitter_hash=c.submitter_hash WHERE c.id=? AND c.deleted_at IS NULL`).get(id) as ModeratedRow|undefined;return row?mapSiteComment(row):null;}
export function reviewSiteComment(id:string,status:GuestbookStatus){const stamp=now();return db.prepare("UPDATE site_comments SET status=?,reviewed_at=?,updated_at=?,moderation_source='manual' WHERE id=? AND deleted_at IS NULL").run(status,stamp,stamp,id).changes>0;}
export function trashSiteComment(id:string){return db.prepare('UPDATE site_comments SET deleted_at=?,updated_at=? WHERE (id=? OR parent_id=?) AND deleted_at IS NULL').run(now(),now(),id,id).changes>0;}
export function deleteOwnSiteComment(id:string,authorTokenHash:string){if(!authorTokenHash)return false;return db.prepare('UPDATE site_comments SET deleted_at=?,updated_at=? WHERE id=? AND author_token_hash=? AND is_admin=0 AND deleted_at IS NULL').run(now(),now(),id,authorTokenHash).changes>0;}

function moderateInteractionForVisitor(content:string,submitterHash:string){
  const visitor=db.prepare("SELECT state FROM interaction_visitors WHERE submitter_hash=?").get(submitterHash) as {state:VisitorState}|undefined;
  const commentCount=Number((db.prepare("SELECT COUNT(*) count FROM site_comments WHERE submitter_hash=? AND status='approved' AND deleted_at IS NULL").get(submitterHash) as {count:number}).count);
  const guestbookCount=Number((db.prepare("SELECT COUNT(*) count FROM guestbook_messages WHERE submitter_hash=? AND status='approved' AND deleted_at IS NULL").get(submitterHash) as {count:number}).count);
  return moderateInteraction({content,visitorState:visitor?.state||'neutral',approvedHistory:commentCount+guestbookCount,settings:getRuntimeSiteConfig().interactionModeration});
}

export function setInteractionVisitorState(source:'comments'|'guestbook',id:string,state:VisitorState){
  const table=source==='comments'?'site_comments':'guestbook_messages';
  const row=db.prepare(`SELECT submitter_hash FROM ${table} WHERE id=? AND deleted_at IS NULL`).get(id) as {submitter_hash:string}|undefined;
  if(!row)return false;
  db.prepare(`INSERT INTO interaction_visitors(submitter_hash,state,updated_at) VALUES (?,?,?) ON CONFLICT(submitter_hash) DO UPDATE SET state=excluded.state,updated_at=excluded.updated_at`).run(row.submitter_hash,state,now());
  if(state==='blocked'){
    db.prepare("UPDATE site_comments SET status='rejected',reviewed_at=?,updated_at=?,moderation_source='manual' WHERE submitter_hash=? AND status='pending' AND deleted_at IS NULL").run(now(),now(),row.submitter_hash);
    db.prepare("UPDATE guestbook_messages SET status='rejected',reviewed_at=?,updated_at=?,moderation_source='manual' WHERE submitter_hash=? AND status='pending' AND deleted_at IS NULL").run(now(),now(),row.submitter_hash);
  }
  return true;
}

export function bulkModerateInteractions(source:'comments'|'guestbook',ids:string[],action:'approved'|'rejected'|'delete'){
  const unique=[...new Set(ids)].slice(0,100);if(!unique.length)return 0;
  const table=source==='comments'?'site_comments':'guestbook_messages';const placeholders=unique.map(()=>'?').join(',');const stamp=now();
  if(action==='delete'){
    if(source==='comments')return db.prepare(`UPDATE ${table} SET deleted_at=?,updated_at=? WHERE (id IN (${placeholders}) OR parent_id IN (${placeholders})) AND deleted_at IS NULL`).run(stamp,stamp,...unique,...unique).changes;
    return db.prepare(`UPDATE ${table} SET deleted_at=?,updated_at=? WHERE id IN (${placeholders}) AND deleted_at IS NULL`).run(stamp,stamp,...unique).changes;
  }
  const changed=db.prepare(`UPDATE ${table} SET status=?,reviewed_at=?,updated_at=?,moderation_source='manual' WHERE id IN (${placeholders}) AND deleted_at IS NULL`).run(action,stamp,stamp,...unique).changes;
  if(source==='guestbook'&&action==='approved')unique.forEach(id=>recordGuestbookReview(id,stamp));
  return changed;
}
