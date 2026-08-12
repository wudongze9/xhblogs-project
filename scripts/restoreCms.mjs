import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const restorePoint = path.resolve(process.argv[2] || '');
const destination = path.resolve(process.argv[3] || '');
if (!process.argv[2] || !process.argv[3]) throw new Error('Usage: node scripts/restoreCms.mjs <restore-point> <empty-destination>');
if (restorePoint === destination || destination === path.parse(destination).root) throw new Error('Unsafe restore destination');
if (fs.existsSync(destination) && fs.readdirSync(destination).length > 0) throw new Error('Restore destination must be empty');

const verify = spawnSync(process.execPath, [path.join(process.cwd(), 'scripts', 'verifyRestorePoint.mjs'), restorePoint], { stdio: 'inherit' });
if (verify.status !== 0) throw new Error('Restore-point verification failed');
fs.mkdirSync(destination, { recursive: true, mode: 0o700 });
fs.copyFileSync(path.join(restorePoint, 'xhblogs.db'), path.join(destination, 'xhblogs.db'), fs.constants.COPYFILE_EXCL);
fs.cpSync(path.join(restorePoint, 'uploads'), path.join(destination, 'uploads'), { recursive: true, force: false, errorOnExist: true });
console.log(JSON.stringify({ event: 'restore.staged', destination, message: 'Verification complete. Stop the service and switch directories explicitly.' }));
