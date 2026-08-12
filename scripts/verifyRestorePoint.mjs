import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';

const restorePoint = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Usage: node scripts/verifyRestorePoint.mjs <restore-point>');

function hash(file) {
  const value = crypto.createHash('sha256');
  value.update(fs.readFileSync(file));
  return value.digest('hex');
}

const manifestPath = path.join(restorePoint, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
if (manifest.format !== 'xhblogs-restore-point-v1' || !Array.isArray(manifest.files)) throw new Error('Unsupported or invalid restore-point manifest');
for (const entry of manifest.files) {
  const absolute = path.resolve(restorePoint, entry.path);
  if (!absolute.startsWith(`${restorePoint}${path.sep}`)) throw new Error(`Unsafe manifest path: ${entry.path}`);
  if (!fs.existsSync(absolute)) throw new Error(`Missing file: ${entry.path}`);
  if (fs.statSync(absolute).size !== entry.size || hash(absolute) !== entry.sha256) throw new Error(`Checksum mismatch: ${entry.path}`);
}

const db = new Database(path.join(restorePoint, 'xhblogs.db'), { readonly: true, fileMustExist: true });
const integrity = db.pragma('integrity_check', { simple: true });
if (integrity !== 'ok') throw new Error(`SQLite integrity check failed: ${integrity}`);
for (const table of ['content_entries', 'site_settings', 'admin_sessions', 'media_assets']) {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)) throw new Error(`Required table missing: ${table}`);
}
const media = db.prepare('SELECT stored_name FROM media_assets WHERE deleted_at IS NULL').all();
db.close();
for (const item of media) {
  if (!fs.existsSync(path.join(restorePoint, 'uploads', item.stored_name))) throw new Error(`Active media file missing: ${item.stored_name}`);
}
console.log(JSON.stringify({ event: 'restore-point.verified', restorePoint, files: manifest.fileCount, bytes: manifest.totalBytes }));
