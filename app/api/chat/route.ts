import { isSameOrigin } from '@/lib/admin-auth';
import { requestAssistant } from '@/lib/ai-provider';
import { admitAiRequest, getAssistantRuntimeConfig, getRuntimeSiteConfig, recordAiMetric } from '@/lib/site-config-store';
import { readLimitedJson, requestId, visitorFingerprint } from '@/lib/request-security';

let activeRequests = 0;

function localReply(message: string) {
  if (/鱼干|零食|吃/.test(message)) return '小鱼干本喵收下啦，下次记得多带两条喵～';
  if (/你好|嗨|hello/i.test(message)) return '哼，既然你主动打招呼，本喵就勉强理你一下喵～';
  if (/代码|bug|报错|程序/i.test(message)) return '先看日志再查变量，别急着乱改代码喵。';
  return '本喵现在用本地脑回路陪你，外部助手恢复后就能认真回答啦。';
}

function degraded(message: string, id: string, reason: string) {
  return Response.json({ reply: localReply(message), mode: 'local', requestId: id, degradedReason: reason });
}

export async function POST(request: Request) {
  const id = requestId(request);
  if (!isSameOrigin(request)) return Response.json({ error: '请求来源校验失败', requestId: id }, { status: 403 });
  let body: unknown;
  try { body = await readLimitedJson(request); } catch (error) {
    const status = error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    return Response.json({ error: status === 413 ? '请求内容过大' : '请求格式不正确', requestId: id }, { status });
  }
  const message = typeof (body as { message?: unknown })?.message === 'string' ? (body as { message: string }).message.trim().slice(0, 1000) : '';
  if (!message) return Response.json({ error: '消息不能为空', requestId: id }, { status: 400 });
  const assistant = getAssistantRuntimeConfig();
  if (!assistant.configured || process.env.AI_EXTERNAL_DISABLED === 'true') return degraded(message, id, assistant.configured ? 'external_disabled' : 'not_configured');
  const admission = admitAiRequest(visitorFingerprint(request));
  if (!admission.allowed) return degraded(message, id, admission.reason);
  if (activeRequests >= 3) return degraded(message, id, 'concurrency_limit');

  const started = Date.now(); activeRequests += 1;
  try {
    const site = getRuntimeSiteConfig();
    const result = await requestAssistant({ assistant, systemPrompt: site.geminiConfig.systemPrompt, message, maxOutputTokens: site.geminiConfig.maxOutputTokens, temperature: site.geminiConfig.temperature });
    recordAiMetric({ requestId: id, provider: assistant.provider, model: assistant.modelId, durationMs: Date.now() - started, outcome: 'success', inputTokens: result.inputTokens, outputTokens: result.outputTokens });
    return Response.json({ reply: result.reply, mode: assistant.provider, requestId: id });
  } catch (error) {
    const reason = error instanceof Error && error.message.includes('API 地址') ? 'url_rejected' : error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'provider_error';
    recordAiMetric({ requestId: id, provider: assistant.provider, model: assistant.modelId, durationMs: Date.now() - started, outcome: 'degraded', degradedReason: reason });
    console.warn(JSON.stringify({ event: 'ai.degraded', requestId: id, provider: assistant.provider, model: assistant.modelId, reason }));
    return degraded(message, id, reason);
  } finally { activeRequests -= 1; }
}

export async function GET() {
  const assistant = getAssistantRuntimeConfig();
  return Response.json({ status: 'Ready', mode: assistant.configured ? assistant.provider : 'local', model: assistant.configured ? assistant.modelId : null });
}
