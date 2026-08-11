import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { requireAdmin } from '@/lib/admin-api';
import { createMediaAsset, listMedia, listMediaFolders } from '@/lib/cms-store';

const allowed=new Map([['image/jpeg','jpg'],['image/png','png'],['image/webp','webp'],['image/gif','gif']]);
const uploadDir=path.join(process.env.XHBLOGS_DATA_DIR?.trim()||path.join(process.cwd(),'.data'),'uploads');
export async function GET(request:Request){const denied=await requireAdmin();if(denied)return denied;return Response.json({items:listMedia(new URL(request.url).searchParams.get('trash')==='true'),folders:listMediaFolders()});}
export async function POST(request:Request){const denied=await requireAdmin(request,true);if(denied)return denied;const form=await request.formData().catch(()=>null);const file=form?.get('file');if(!(file instanceof File))return Response.json({error:'请选择图片'},{status:400});if(file.size>10*1024*1024)return Response.json({error:'图片不能超过10MB'},{status:413});const buffer=Buffer.from(await file.arrayBuffer());const detected=await fileTypeFromBuffer(buffer);const ext=detected&&allowed.get(detected.mime);if(!detected||!ext)return Response.json({error:'仅支持 JPEG、PNG、WebP、GIF'},{status:415});fs.mkdirSync(uploadDir,{recursive:true,mode:0o700});const storedName=`${randomBytes(24).toString('hex')}.${ext}`;fs.writeFileSync(path.join(uploadDir,storedName),buffer,{mode:0o600,flag:'wx'});const folderValue=form?.get('folderId');const item=createMediaAsset({storedName,originalName:file.name.slice(0,255),mimeType:detected.mime,size:file.size,folderId:typeof folderValue==='string'&&folderValue?folderValue:null});return Response.json({item},{status:201});}
