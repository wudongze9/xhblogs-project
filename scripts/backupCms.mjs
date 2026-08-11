import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const dataDir=process.env.XHBLOGS_DATA_DIR||'/var/lib/xhblogs';
const backupDir=path.join(dataDir,'backups');
fs.mkdirSync(backupDir,{recursive:true,mode:0o700});
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const db=new Database(path.join(dataDir,'xhblogs.db'));
await db.backup(path.join(backupDir,`xhblogs-${stamp}.db`));

const mediaCutoff=Date.now()-30*24*60*60*1000;
const expired=db.prepare('SELECT id,stored_name FROM media_assets WHERE deleted_at IS NOT NULL AND deleted_at < ?').all(new Date(mediaCutoff).toISOString());
for(const item of expired){
  const target=path.join(dataDir,'uploads',item.stored_name);
  if(fs.existsSync(target))fs.unlinkSync(target);
  db.prepare('DELETE FROM media_assets WHERE id=?').run(item.id);
}
db.close();

const backupCutoff=Date.now()-14*24*60*60*1000;
for(const name of fs.readdirSync(backupDir)){
  const target=path.join(backupDir,name);
  if(name.endsWith('.db')&&fs.statSync(target).mtimeMs<backupCutoff)fs.unlinkSync(target);
}
