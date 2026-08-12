import 'server-only';
import { isIP } from 'node:net';
import { resolve4, resolve6 } from 'node:dns/promises';

const officialHosts = {
  gemini: ['generativelanguage.googleapis.com'],
  openai: ['api.openai.com'],
  deepseek: ['api.deepseek.com'],
  qwen: ['dashscope.aliyuncs.com'],
} as const;

function allowlist() {
  return new Set((process.env.AI_PRIVATE_HOST_ALLOWLIST || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean));
}

export function isBlockedAddress(address: string) {
  const normalized = address.toLowerCase().split('%')[0];
  if (isIP(normalized) === 4) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    return a === 0 || a === 10 || a === 127 || a >= 224
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 0)
      || (a === 192 && b === 168)
      || (a === 198 && (b === 18 || b === 19));
  }
  if (isIP(normalized) === 6) {
    return normalized === '::' || normalized === '::1' || normalized.startsWith('fc') || normalized.startsWith('fd')
      || /^fe[89ab]/.test(normalized) || normalized.startsWith('ff') || normalized.startsWith('2001:db8:')
      || normalized.startsWith('::ffff:127.') || normalized.startsWith('::ffff:10.') || normalized.startsWith('::ffff:192.168.');
  }
  return true;
}

export async function validateAssistantBaseUrl(provider: string, value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('API 地址格式无效'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) throw new Error('API 地址必须是无凭据、无片段的 HTTP/HTTPS 地址');
  const hostname = url.hostname.toLowerCase();
  if (provider !== 'custom') {
    const hosts = officialHosts[provider as keyof typeof officialHosts];
    if (!hosts?.includes(hostname as never) || url.protocol !== 'https:') throw new Error('内置服务商只能使用官方 HTTPS API 地址');
  }
  if (allowlist().has(hostname)) return url;
  const addresses = isIP(hostname) ? [hostname] : [...await resolve4(hostname).catch(() => []), ...await resolve6(hostname).catch(() => [])];
  if (!addresses.length) throw new Error('API 地址无法解析');
  if (addresses.some(isBlockedAddress)) throw new Error('API 地址解析到不允许访问的私有或保留网络');
  return url;
}
