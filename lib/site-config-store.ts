import 'server-only';

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { cache } from 'react';
import { siteConfig, type SiteConfig } from '@/siteConfig';
import type { EditableProfile } from './profile-schema';
import { decryptSecret, encryptSecret, hasSecretEncryptionKey, isEncryptedSecret } from './secret-envelope';

type ProfileRow = {
  author_name: string;
  bio: string;
  avatar_url: string;
  social_json: string;
};

type SettingsRow = {
  config_json: string;
};

const dataDirectory = process.env.XHBLOGS_DATA_DIR?.trim()
  || path.join(process.cwd(), '.data');
const databasePath = path.join(dataDirectory, 'xhblogs.db');

fs.mkdirSync(dataDirectory, { recursive: true });

const globalDatabase = globalThis as typeof globalThis & {
  __xhblogsDatabase?: Database.Database;
};

const database = globalDatabase.__xhblogsDatabase || new Database(databasePath);

if (process.env.NODE_ENV !== 'production') {
  globalDatabase.__xhblogsDatabase = database;
}

database.pragma('busy_timeout = 5000');
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');

database.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    author_name TEXT NOT NULL,
    bio TEXT NOT NULL,
    avatar_url TEXT NOT NULL,
    social_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    config_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_secrets (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_usage_windows (
    bucket TEXT NOT NULL, subject_hash TEXT NOT NULL, request_count INTEGER NOT NULL,
    updated_at INTEGER NOT NULL, PRIMARY KEY(bucket, subject_hash)
  );
  CREATE TABLE IF NOT EXISTS ai_request_metrics (
    request_id TEXT PRIMARY KEY, provider TEXT NOT NULL, model TEXT NOT NULL,
    duration_ms INTEGER NOT NULL, outcome TEXT NOT NULL, degraded_reason TEXT,
    input_tokens INTEGER, output_tokens INTEGER, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS login_rate_limits (
    address_hash TEXT PRIMARY KEY, attempt_count INTEGER NOT NULL,
    reset_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS admin_sessions_expiry_idx
    ON admin_sessions (expires_at);
`);

const seedDatabase = database.transaction(() => {
  const now = new Date().toISOString();

  database.prepare(`
    INSERT OR IGNORE INTO profiles
      (id, author_name, bio, avatar_url, social_json, updated_at)
    VALUES (1, ?, ?, ?, ?, ?)
  `).run(
    siteConfig.authorName,
    siteConfig.bio,
    siteConfig.avatarUrl,
    JSON.stringify(siteConfig.social),
    now,
  );

  database.prepare(`
    INSERT OR IGNORE INTO site_settings
      (id, config_json, updated_at)
    VALUES (1, ?, ?)
  `).run(JSON.stringify(siteConfig), now);
});

seedDatabase.immediate();

// Upgrade the original showcase profile without touching sites whose owner has
// already replaced the default author name in the admin panel.
const migrateDeveloperShowcaseProfile = database.transaction(() => {
  const profile = database.prepare(
    'SELECT author_name, social_json FROM profiles WHERE id = 1',
  ).get() as { author_name: string; social_json: string } | undefined;
  if (!profile || profile.author_name !== 'XingHuiSama') return;

  const row = database.prepare(
    'SELECT config_json FROM site_settings WHERE id = 1',
  ).get() as SettingsRow;
  let storedConfig: Partial<SiteConfig> = {};
  try { storedConfig = JSON.parse(row.config_json) as Partial<SiteConfig>; } catch { /* keep defaults */ }

  const nextConfig: SiteConfig = {
    ...siteConfig,
    ...storedConfig,
    title: siteConfig.title,
    authorName: siteConfig.authorName,
    bio: siteConfig.bio,
    avatarUrl: siteConfig.avatarUrl,
    navTitle: siteConfig.navTitle,
    navSuffix: siteConfig.navSuffix,
    navAfter: siteConfig.navAfter,
    chatterTitle: siteConfig.chatterTitle,
    chatterDescription: siteConfig.chatterDescription,
    danmakuList: siteConfig.danmakuList,
    friendLinkApplyFormat: siteConfig.friendLinkApplyFormat,
    buildDate: siteConfig.buildDate,
    footerBadges: siteConfig.footerBadges,
  };
  const stamp = new Date().toISOString();

  database.prepare(`
    UPDATE profiles
    SET author_name = ?, bio = ?, avatar_url = ?, updated_at = ?
    WHERE id = 1
  `).run(siteConfig.authorName, siteConfig.bio, siteConfig.avatarUrl, stamp);
  database.prepare(`
    UPDATE site_settings SET config_json = ?, updated_at = ? WHERE id = 1
  `).run(JSON.stringify(nextConfig), stamp);
});

migrateDeveloperShowcaseProfile.immediate();

const migrateDefaultMusicPlaylist = database.transaction(() => {
  const migrationName = 'default-music-playlist-v3';
  if (database.prepare('SELECT 1 FROM site_migrations WHERE name = ?').get(migrationName)) return;

  const row = database.prepare(
    'SELECT config_json FROM site_settings WHERE id = 1',
  ).get() as SettingsRow;
  let storedConfig: Partial<SiteConfig> = {};
  try { storedConfig = JSON.parse(row.config_json) as Partial<SiteConfig>; } catch { /* keep defaults */ }

  const previousDefaultIds = ['1809646618', '3361076230', '1859390262'];
  const currentIds = storedConfig.cloudMusicIds || [];
  const stillUsesPreviousDefaults = currentIds.length === previousDefaultIds.length
    && currentIds.every((id, index) => id === previousDefaultIds[index]);
  if (currentIds.length === 0 || stillUsesPreviousDefaults) {
    database.prepare(
      'UPDATE site_settings SET config_json = ?, updated_at = ? WHERE id = 1',
    ).run(JSON.stringify({ ...storedConfig, cloudMusicIds: siteConfig.cloudMusicIds }), new Date().toISOString());
  }
  database.prepare('INSERT INTO site_migrations(name, applied_at) VALUES (?, ?)')
    .run(migrationName, new Date().toISOString());
});

migrateDefaultMusicPlaylist.immediate();

const removeDemoIcpConfig = database.transaction(() => {
  const migrationName = 'remove-demo-icp-v1';
  if (database.prepare('SELECT 1 FROM site_migrations WHERE name = ?').get(migrationName)) return;
  const row = database.prepare('SELECT config_json FROM site_settings WHERE id = 1').get() as SettingsRow;
  const storedConfig = parseJson<Partial<SiteConfig>>(row.config_json, {});
  const icp = storedConfig.icpConfig;
  if (icp?.name === '萌ICP备 20260240号' && icp.link === 'https://icp.gov.moe/?keyword=20260240') {
    database.prepare('UPDATE site_settings SET config_json = ?, updated_at = ? WHERE id = 1')
      .run(JSON.stringify({ ...storedConfig, icpConfig: { name: '', link: '' } }), new Date().toISOString());
  }
  database.prepare('INSERT INTO site_migrations(name, applied_at) VALUES (?, ?)')
    .run(migrationName, new Date().toISOString());
});

removeDemoIcpConfig.immediate();

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function getRuntimeSiteConfig(): SiteConfig {
  const profile = database.prepare(
    'SELECT author_name, bio, avatar_url, social_json FROM profiles WHERE id = 1',
  ).get() as ProfileRow;
  const settings = database.prepare(
    'SELECT config_json FROM site_settings WHERE id = 1',
  ).get() as SettingsRow;

  const storedConfig = parseJson<Partial<SiteConfig>>(settings.config_json, {});
  const storedSocial = parseJson<Partial<SiteConfig['social']>>(
    profile.social_json,
    {},
  );
  const mergedSocial = {
    ...siteConfig.social,
    ...storedConfig.social,
    ...storedSocial,
  };

  const legacyPhotoWallImage = storedConfig.photoWallImage || siteConfig.photoWallImage;
  return {
    ...siteConfig,
    ...storedConfig,
    authorName: profile.author_name,
    bio: profile.bio,
    avatarUrl: profile.avatar_url,
    photoWallImages: storedConfig.photoWallImages?.length ? storedConfig.photoWallImages : [legacyPhotoWallImage],
    social: {
      github: mergedSocial.github || '',
      gitee: mergedSocial.gitee || '',
      google: mergedSocial.google || '',
      email: mergedSocial.email || '',
      qq: mergedSocial.qq || '',
      wechat: mergedSocial.wechat || '',
      xiaohongshu: mergedSocial.xiaohongshu || '',
    },
  };
}

export function getEditableProfile(): EditableProfile {
  const config = getRuntimeSiteConfig();

  return {
    title: config.title,
    faviconUrl: config.faviconUrl,
    authorName: config.authorName,
    bio: config.bio,
    avatarUrl: config.avatarUrl,
    navTitle: config.navTitle,
    navSuffix: config.navSuffix,
    navAfter: config.navAfter,
    social: { ...config.social },
  };
}

export function updateEditableProfile(input: EditableProfile) {
  const update = database.transaction(() => {
    const now = new Date().toISOString();
    const currentConfig = getRuntimeSiteConfig();
    const nextConfig: SiteConfig = {
      ...currentConfig,
      title: input.title,
      faviconUrl: input.faviconUrl,
      authorName: input.authorName,
      bio: input.bio,
      avatarUrl: input.avatarUrl,
      navTitle: input.navTitle,
      navSuffix: input.navSuffix,
      navAfter: input.navAfter,
      social: { ...input.social },
    };

    database.prepare(`
      UPDATE profiles
      SET author_name = ?, bio = ?, avatar_url = ?, social_json = ?, updated_at = ?
      WHERE id = 1
    `).run(
      input.authorName,
      input.bio,
      input.avatarUrl,
      JSON.stringify(input.social),
      now,
    );

    database.prepare(`
      UPDATE site_settings
      SET config_json = ?, updated_at = ?
      WHERE id = 1
    `).run(JSON.stringify(nextConfig), now);
  });

  update();
  return getEditableProfile();
}

export function createAdminSessionRecord(tokenHash: string, expiresAt: number) {
  database.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(Date.now());
  database.prepare(`
    INSERT INTO admin_sessions (token_hash, expires_at, created_at)
    VALUES (?, ?, ?)
  `).run(tokenHash, expiresAt, Date.now());
}

export function getAdminSessionRecord(tokenHash: string) {
  return database.prepare(`
    SELECT token_hash, expires_at
    FROM admin_sessions
    WHERE token_hash = ? AND expires_at > ?
  `).get(tokenHash, Date.now()) as { token_hash: string; expires_at: number } | undefined;
}

export function deleteAdminSessionRecord(tokenHash: string) {
  database.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
}

export function checkLoginRateLimit(addressHash: string, now = Date.now()) {
  database.prepare('DELETE FROM login_rate_limits WHERE reset_at <= ?').run(now);
  const row=database.prepare('SELECT attempt_count FROM login_rate_limits WHERE address_hash=? AND reset_at>?').get(addressHash,now) as {attempt_count:number}|undefined;
  return (row?.attempt_count||0)>=5;
}
export function recordLoginFailure(addressHash:string,now=Date.now()) {
  database.prepare('INSERT INTO login_rate_limits(address_hash,attempt_count,reset_at,updated_at) VALUES (?,1,?,?) ON CONFLICT(address_hash) DO UPDATE SET attempt_count=CASE WHEN reset_at<=excluded.updated_at THEN 1 ELSE attempt_count+1 END,reset_at=CASE WHEN reset_at<=excluded.updated_at THEN excluded.reset_at ELSE reset_at END,updated_at=excluded.updated_at').run(addressHash,now+15*60*1000,now);
}
export function clearLoginFailures(addressHash:string){database.prepare('DELETE FROM login_rate_limits WHERE address_hash=?').run(addressHash);}

export function getSiteDatabase() {
  return database;
}

export type AssistantProvider = 'gemini' | 'openai' | 'deepseek' | 'qwen' | 'custom';
export type AssistantSecretStatus = {
  configured: boolean;
  source: 'database' | 'environment' | 'none';
  provider: AssistantProvider;
  baseUrl: string;
  modelId: string;
};
export type AssistantRuntimeConfig = AssistantSecretStatus & { apiKey: string };

const assistantSecretKeys = {
  apiKey: 'assistant_api_key',
  legacyApiKey: 'cat_gemini_api_key',
  provider: 'assistant_provider',
  baseUrl: 'assistant_base_url',
  modelId: 'assistant_model_id',
} as const;

const assistantPresets: Record<Exclude<AssistantProvider, 'custom'>, { baseUrl: string; modelId: string }> = {
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', modelId: siteConfig.geminiConfig.modelId },
  openai: { baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4.1-mini' },
  deepseek: { baseUrl: 'https://api.deepseek.com', modelId: 'deepseek-v4-flash' },
  qwen: { baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', modelId: 'qwen-plus' },
};

function getStoredSecret(key: string) {
  const row = database.prepare('SELECT value FROM site_secrets WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row?.value.trim() || '';
}

function setStoredSecret(key: string, value: string) {
  database.prepare(`
    INSERT INTO site_secrets (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, value.trim(), new Date().toISOString());
}

function normalizeProvider(value: string): AssistantProvider {
  return ['gemini', 'openai', 'deepseek', 'qwen', 'custom'].includes(value)
    ? value as AssistantProvider
    : 'gemini';
}

export function getAssistantRuntimeConfig(): AssistantRuntimeConfig {
  const storedValue = getStoredSecret(assistantSecretKeys.apiKey)
    || getStoredSecret(assistantSecretKeys.legacyApiKey);
  const storedApiKey = storedValue ? decryptSecret(storedValue) : '';
  const environmentApiKey = process.env.AI_API_KEY?.trim()
    || process.env.GEMINI_API_KEY?.trim()
    || process.env.OPENAI_API_KEY?.trim()
    || '';
  const environmentProvider = process.env.AI_PROVIDER?.trim()
    || (process.env.GEMINI_API_KEY?.trim() ? 'gemini' : process.env.OPENAI_API_KEY?.trim() ? 'openai' : 'gemini');
  const provider = normalizeProvider(getStoredSecret(assistantSecretKeys.provider) || environmentProvider);
  const preset = provider === 'custom' ? { baseUrl: '', modelId: '' } : assistantPresets[provider];

  return {
    configured: Boolean(storedApiKey || environmentApiKey),
    source: storedApiKey ? 'database' : environmentApiKey ? 'environment' : 'none',
    provider,
    baseUrl: getStoredSecret(assistantSecretKeys.baseUrl) || process.env.AI_BASE_URL?.trim() || preset.baseUrl,
    modelId: getStoredSecret(assistantSecretKeys.modelId) || process.env.AI_MODEL?.trim() || preset.modelId,
    apiKey: storedApiKey || environmentApiKey,
  };
}

export function getAssistantSecretStatus(): AssistantSecretStatus {
  const runtime = getAssistantRuntimeConfig();
  return {
    configured: runtime.configured,
    source: runtime.source,
    provider: runtime.provider,
    baseUrl: runtime.baseUrl,
    modelId: runtime.modelId,
  };
}

export function updateAssistantConfiguration(input: {
  provider: AssistantProvider;
  baseUrl: string;
  modelId: string;
  apiKey?: string;
}) {
  const update = database.transaction(() => {
    setStoredSecret(assistantSecretKeys.provider, input.provider);
    setStoredSecret(assistantSecretKeys.baseUrl, input.baseUrl);
    setStoredSecret(assistantSecretKeys.modelId, input.modelId);
    if (input.apiKey?.trim()) setStoredSecret(assistantSecretKeys.apiKey, encryptSecret(input.apiKey.trim()));
    database.prepare('DELETE FROM site_secrets WHERE key = ?').run(assistantSecretKeys.legacyApiKey);
  });
  update.immediate();
  return getAssistantSecretStatus();
}

export function migrateAssistantSecretEncryption() {
  if (!hasSecretEncryptionKey()) return false;
  const value = getStoredSecret(assistantSecretKeys.apiKey) || getStoredSecret(assistantSecretKeys.legacyApiKey);
  if (!value || isEncryptedSecret(value)) return false;
  setStoredSecret(assistantSecretKeys.apiKey, encryptSecret(value));
  database.prepare('DELETE FROM site_secrets WHERE key = ?').run(assistantSecretKeys.legacyApiKey);
  return true;
}

export type AiAdmission = { allowed: true } | { allowed: false; reason: 'visitor_limit' | 'daily_limit' };
export function admitAiRequest(subjectHash: string, now = new Date()): AiAdmission {
  const hour = `visitor:${now.toISOString().slice(0, 13)}`;
  const day = `global:${now.toISOString().slice(0, 10)}`;
  return database.transaction(() => {
    database.prepare('DELETE FROM ai_usage_windows WHERE updated_at < ?').run(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const visitor = database.prepare('SELECT request_count FROM ai_usage_windows WHERE bucket=? AND subject_hash=?').get(hour, subjectHash) as { request_count: number } | undefined;
    if ((visitor?.request_count || 0) >= 10) return { allowed: false, reason: 'visitor_limit' } as const;
    const global = database.prepare('SELECT request_count FROM ai_usage_windows WHERE bucket=? AND subject_hash=?').get(day, 'global') as { request_count: number } | undefined;
    if ((global?.request_count || 0) >= 500) return { allowed: false, reason: 'daily_limit' } as const;
    const upsert = database.prepare('INSERT INTO ai_usage_windows(bucket,subject_hash,request_count,updated_at) VALUES (?,?,1,?) ON CONFLICT(bucket,subject_hash) DO UPDATE SET request_count=request_count+1,updated_at=excluded.updated_at');
    upsert.run(hour, subjectHash, now.getTime()); upsert.run(day, 'global', now.getTime());
    return { allowed: true } as const;
  }).immediate();
}

export function recordAiMetric(input: { requestId: string; provider: string; model: string; durationMs: number; outcome: string; degradedReason?: string; inputTokens?: number; outputTokens?: number }) {
  database.prepare('INSERT OR REPLACE INTO ai_request_metrics(request_id,provider,model,duration_ms,outcome,degraded_reason,input_tokens,output_tokens,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(input.requestId, input.provider, input.model, input.durationMs, input.outcome, input.degradedReason || null, input.inputTokens ?? null, input.outputTokens ?? null, new Date().toISOString());
}

export function clearAssistantConfiguration() {
  database.prepare(`DELETE FROM site_secrets WHERE key IN (?, ?, ?, ?, ?)`)
    .run(...Object.values(assistantSecretKeys));
  return getAssistantSecretStatus();
}

/** Runtime configuration safe to serialize into client components. */
export const getPublicRuntimeSiteConfig = cache(function getPublicRuntimeSiteConfig(): SiteConfig {
  return getRuntimeSiteConfig();
});

export function updateCommonSiteSettings(input: Record<string, unknown>) {
  const current = getRuntimeSiteConfig();
  const next = { ...current, ...input } as SiteConfig;
  database.prepare('UPDATE site_settings SET config_json = ?, updated_at = ? WHERE id = 1')
    .run(JSON.stringify(next), new Date().toISOString());
  return next;
}
