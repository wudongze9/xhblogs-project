import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import Database from 'better-sqlite3';

const dataDir = path.resolve(process.env.XHBLOGS_DATA_DIR || '/var/lib/xhblogs');
const backupRoot = path.join(dataDir, 'backups');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const finalDir = path.join(backupRoot, `restore-point-${stamp}`);
const temporaryDir = `${finalDir}.partial`;
const databaseSource = path.join(dataDir, 'xhblogs.db');
const databaseTarget = path.join(temporaryDir, 'xhblogs.db');
const uploadsSource = path.join(dataDir, 'uploads');
const uploadsTarget = path.join(temporaryDir, 'uploads');

function sha256(file) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(file));
  return hash.digest('hex');
}

function listFiles(root, prefix = '') {
  if (!fs.existsSync(root)) return [];
  const files = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const relative = path.posix.join(prefix, entry.name);
    const absolute = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(absolute, relative));
    else if (entry.isFile()) files.push({ path: relative, size: fs.statSync(absolute).size, sha256: sha256(absolute) });
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function sourceInventory(root, prefix = '') {
  if (!fs.existsSync(root)) return [];
  const entries = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const relative = path.posix.join(prefix, entry.name); const absolute = path.join(root, entry.name);
    if (entry.isDirectory()) entries.push(...sourceInventory(absolute, relative));
    else if (entry.isFile()) { const stat=fs.statSync(absolute); entries.push(`${relative}:${stat.size}:${stat.mtimeMs}`); }
  }
  return entries.sort();
}

function gitRevision() {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: process.cwd(), encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : 'unknown';
}

function runRestic(args) {
  const result = spawnSync('restic', args, { stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`restic ${args[0]} failed with exit code ${result.status}`);
}

fs.mkdirSync(backupRoot, { recursive: true, mode: 0o700 });
if (!fs.existsSync(databaseSource)) throw new Error(`SQLite database not found: ${databaseSource}`);
fs.rmSync(temporaryDir, { recursive: true, force: true });
fs.mkdirSync(temporaryDir, { recursive: true, mode: 0o700 });

let sourceDb;
try {
  sourceDb = new Database(databaseSource, { readonly: true });
  await sourceDb.backup(databaseTarget);
  sourceDb.close();
  sourceDb = undefined;

  const uploadsBefore=sourceInventory(uploadsSource);
  fs.mkdirSync(uploadsTarget, { recursive: true, mode: 0o700 });
  if (fs.existsSync(uploadsSource)) fs.cpSync(uploadsSource, uploadsTarget, { recursive: true, force: false, errorOnExist: true });
  const uploadsAfter=sourceInventory(uploadsSource);
  if(JSON.stringify(uploadsBefore)!==JSON.stringify(uploadsAfter))throw new Error('Uploads changed while the restore point was being copied; retry the backup');

  const snapshotDb = new Database(databaseTarget, { readonly: true, fileMustExist: true });
  const integrity = snapshotDb.pragma('integrity_check', { simple: true });
  const tables = snapshotDb.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(row => row.name);
  snapshotDb.close();
  if (integrity !== 'ok') throw new Error(`SQLite integrity check failed: ${integrity}`);

  const files = [
    { path: 'xhblogs.db', size: fs.statSync(databaseTarget).size, sha256: sha256(databaseTarget) },
    ...listFiles(uploadsTarget, 'uploads'),
  ];
  const manifest = {
    format: 'xhblogs-restore-point-v1',
    createdAt: new Date().toISOString(),
    applicationRevision: gitRevision(),
    databaseIntegrity: integrity,
    tables,
    fileCount: files.length,
    totalBytes: files.reduce((sum, file) => sum + file.size, 0),
    files,
  };
  fs.writeFileSync(path.join(temporaryDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
  fs.renameSync(temporaryDir, finalDir);
  console.log(JSON.stringify({ event: 'backup.local.complete', restorePoint: path.basename(finalDir), files: manifest.fileCount, bytes: manifest.totalBytes }));

  if (process.env.RESTIC_REPOSITORY) {
    runRestic(['backup', finalDir, '--tag', 'xhblogs', '--tag', 'restore-point']);
    runRestic(['forget', '--keep-daily', '7', '--keep-weekly', '5', '--keep-monthly', '12', '--prune', '--tag', 'xhblogs']);
    console.log(JSON.stringify({ event: 'backup.remote.complete', restorePoint: path.basename(finalDir) }));
  } else {
    console.log(JSON.stringify({ event: 'backup.remote.skipped', reason: 'RESTIC_REPOSITORY is not configured' }));
  }

  const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
  for (const entry of fs.readdirSync(backupRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith('restore-point-') || entry.name === path.basename(finalDir)) continue;
    const target = path.join(backupRoot, entry.name);
    if (fs.statSync(target).mtimeMs < cutoff) fs.rmSync(target, { recursive: true, force: true });
  }
} catch (error) {
  sourceDb?.close();
  fs.rmSync(temporaryDir, { recursive: true, force: true });
  console.error(JSON.stringify({ event: 'backup.failed', message: error instanceof Error ? error.message : String(error) }));
  process.exitCode = 1;
}
