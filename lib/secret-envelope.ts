import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const prefix = 'enc:v1:';

function masterKey() {
  const encoded = process.env.XHBLOGS_SECRET_ENCRYPTION_KEY?.trim();
  if (!encoded) return null;
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32) throw new Error('XHBLOGS_SECRET_ENCRYPTION_KEY 必须是 32 字节 Base64 密钥');
  return key;
}

export function hasSecretEncryptionKey() {
  return Boolean(masterKey());
}

export function encryptSecret(value: string) {
  const key = masterKey();
  if (!key) throw new Error('服务器未配置 XHBLOGS_SECRET_ENCRYPTION_KEY，不能保存密钥');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${prefix}${iv.toString('base64url')}:${tag.toString('base64url')}:${ciphertext.toString('base64url')}`;
}

export function decryptSecret(value: string) {
  if (!value.startsWith(prefix)) return value;
  const key = masterKey();
  if (!key) throw new Error('数据库包含加密密钥，但服务器缺少 XHBLOGS_SECRET_ENCRYPTION_KEY');
  const [ivValue, tagValue, encryptedValue] = value.slice(prefix.length).split(':');
  if (!ivValue || !tagValue || !encryptedValue) throw new Error('密钥信封格式无效');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivValue, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagValue, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(encryptedValue, 'base64url')), decipher.final()]).toString('utf8');
}

export function isEncryptedSecret(value: string) {
  return value.startsWith(prefix);
}
