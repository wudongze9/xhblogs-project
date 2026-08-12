import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';
const encoded=process.env.XHBLOGS_SECRET_ENCRYPTION_KEY?.trim();
if(!encoded)throw new Error('XHBLOGS_SECRET_ENCRYPTION_KEY is required');
const key=Buffer.from(encoded,'base64');if(key.length!==32)throw new Error('Encryption key must decode to 32 bytes');
const dataDir=process.env.XHBLOGS_DATA_DIR?.trim()||path.join(process.cwd(),'.data');const db=new Database(path.join(dataDir,'xhblogs.db'));
const row=db.prepare("SELECT key,value FROM site_secrets WHERE key IN ('assistant_api_key','cat_gemini_api_key') ORDER BY key='assistant_api_key' DESC LIMIT 1").get();
if(!row||String(row.value).startsWith('enc:v1:')){db.close();console.log(JSON.stringify({event:'secrets.migrated',migrated:false}));process.exit(0);}
const iv=crypto.randomBytes(12);const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);const encrypted=Buffer.concat([cipher.update(String(row.value),'utf8'),cipher.final()]);const value=`enc:v1:${iv.toString('base64url')}:${cipher.getAuthTag().toString('base64url')}:${encrypted.toString('base64url')}`;
db.transaction(()=>{db.prepare("INSERT INTO site_secrets(key,value,updated_at) VALUES ('assistant_api_key',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").run(value,new Date().toISOString());db.prepare("DELETE FROM site_secrets WHERE key='cat_gemini_api_key'").run();})();db.close();console.log(JSON.stringify({event:'secrets.migrated',migrated:true}));
