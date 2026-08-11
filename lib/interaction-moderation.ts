export type ModerationMode = 'smart' | 'review_all' | 'open';
export type VisitorState = 'neutral' | 'trusted' | 'blocked';

export type ModerationSettings = {
  mode: ModerationMode;
  reviewKeywords: string[];
  blockedKeywords: string[];
  trustedDomains: string[];
};

export type ModerationResult = {
  status: 'pending' | 'approved' | 'rejected';
  score: number;
  reasons: string[];
  source: 'automatic';
};

const urlPattern = /https?:\/\/[^\s]+|www\.[^\s]+/giu;

function normalizeList(values: string[]) {
  return values.map(value => value.trim().toLowerCase()).filter(Boolean);
}

function getUrlHost(value: string) {
  try {
    return new URL(value.startsWith('www.') ? `https://${value}` : value).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function matchesDomain(host: string, domains: string[]) {
  return domains.some(domain => host === domain || host.endsWith(`.${domain}`));
}

export function moderateInteraction(input: {
  content: string;
  settings: ModerationSettings;
  visitorState?: VisitorState;
  approvedHistory?: number;
}): ModerationResult {
  const content = input.content.trim();
  const lower = content.toLowerCase();
  const visitorState = input.visitorState || 'neutral';
  const approvedHistory = Math.max(0, input.approvedHistory || 0);
  const reviewKeywords = normalizeList(input.settings.reviewKeywords);
  const blockedKeywords = normalizeList(input.settings.blockedKeywords);
  const trustedDomains = normalizeList(input.settings.trustedDomains)
    .map(value => value.replace(/^https?:\/\//, '').replace(/\/.*$/, ''));

  if (visitorState === 'blocked') {
    return { status: 'rejected', score: 100, reasons: ['访客已被管理员屏蔽'], source: 'automatic' };
  }
  if (visitorState === 'trusted') {
    return { status: 'approved', score: 0, reasons: ['可信访客自动公开'], source: 'automatic' };
  }
  if (input.settings.mode === 'review_all') {
    return { status: 'pending', score: 0, reasons: ['当前设置为全部审核'], source: 'automatic' };
  }

  const blockedHit = blockedKeywords.find(keyword => lower.includes(keyword));
  if (blockedHit) {
    return { status: 'rejected', score: 100, reasons: [`命中拦截词：${blockedHit}`], source: 'automatic' };
  }

  if (input.settings.mode === 'open') {
    return { status: 'approved', score: 0, reasons: ['开放模式自动公开'], source: 'automatic' };
  }

  let score = 0;
  const reasons: string[] = [];
  const urls = content.match(urlPattern) || [];
  const untrustedUrls = urls.filter(url => !matchesDomain(getUrlHost(url), trustedDomains));
  if (untrustedUrls.length === 1) {
    score += 20;
    reasons.push('包含外部链接');
  } else if (untrustedUrls.length > 1) {
    score += 45;
    reasons.push(`包含 ${untrustedUrls.length} 个外部链接`);
  }

  const reviewHit = reviewKeywords.find(keyword => lower.includes(keyword));
  if (reviewHit) {
    score += 30;
    reasons.push(`命中关注词：${reviewHit}`);
  }
  if (/(.)\1{7,}/u.test(content)) {
    score += 25;
    reasons.push('存在异常重复字符');
  }
  if ((content.match(/[!！?？￥$]/g) || []).length >= 10) {
    score += 20;
    reasons.push('标点符号异常密集');
  }
  if (content.length < 6) {
    score += 10;
    reasons.push('内容过短');
  }
  if (content.length > 600) {
    score += 10;
    reasons.push('内容较长');
  }
  if (approvedHistory >= 2) {
    score = Math.max(0, score - 20);
    reasons.push('历史互动良好，已降低风险');
  }

  if (score >= 40) {
    return { status: 'pending', score, reasons, source: 'automatic' };
  }
  return {
    status: 'approved',
    score,
    reasons: reasons.length ? reasons : ['未发现明显风险'],
    source: 'automatic',
  };
}
