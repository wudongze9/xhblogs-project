import { getAssistantRuntimeConfig, getRuntimeSiteConfig } from '@/lib/site-config-store';

export const runtime = 'nodejs';

function getLocalReply(message: string) {
  if (/鱼干|零食|吃/.test(message)) return '小鱼干本喵收下啦，下次记得多带两条喵～';
  if (/你好|嗨|hello/i.test(message)) return '哼，既然你主动打招呼，本喵就勉强理你一下喵～';
  if (/代码|bug|报错|程序/i.test(message)) return '先看日志再查变量，别急着乱改代码喵。';
  if (/天气|下雨|温度/.test(message)) return '本喵的气象雷达还没接通，出门前记得看看天空喵～';
  return '本喵现在用本地脑回路陪你，主人在后台接好 AI 服务后就能认真回答啦。';
}

async function requestGemini(message: string) {
  const assistant = getAssistantRuntimeConfig();
  const site = getRuntimeSiteConfig();
  const url = `${assistant.baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(assistant.modelId)}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': assistant.apiKey },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: site.geminiConfig.systemPrompt }] },
      contents: [{ parts: [{ text: message }] }],
      generationConfig: {
        maxOutputTokens: site.geminiConfig.maxOutputTokens,
        temperature: site.geminiConfig.temperature,
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json();
  return { response, reply: data.candidates?.[0]?.content?.parts?.[0]?.text as string | undefined };
}

async function requestOpenAiCompatible(message: string) {
  const assistant = getAssistantRuntimeConfig();
  const site = getRuntimeSiteConfig();
  const url = `${assistant.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${assistant.apiKey}` },
    body: JSON.stringify({
      model: assistant.modelId,
      messages: [
        { role: 'system', content: site.geminiConfig.systemPrompt },
        { role: 'user', content: message },
      ],
      max_tokens: site.geminiConfig.maxOutputTokens,
      temperature: site.geminiConfig.temperature,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  const reply = typeof content === 'string'
    ? content
    : Array.isArray(content) ? content.find(part => part?.type === 'text')?.text : undefined;
  return { response, reply: reply as string | undefined };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1000) : '';
    if (!message) return Response.json({ error: '消息不能为空' }, { status: 400 });

    const assistant = getAssistantRuntimeConfig();
    if (!assistant.configured) return Response.json({ reply: getLocalReply(message), mode: 'local' });

    const result = assistant.provider === 'gemini'
      ? await requestGemini(message)
      : await requestOpenAiCompatible(message);
    if (!result.response.ok) {
      console.warn(`${assistant.provider} 暂时不可用 (${result.response.status})，已切换本地回复`);
      return Response.json({ reply: getLocalReply(message), mode: 'local' });
    }
    return Response.json({ reply: result.reply || '本喵现在不想理你喵……', mode: assistant.provider });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'unknown';
    console.warn(`聊天服务暂时不可用，已切换本地回复: ${message}`);
    return Response.json({ reply: getLocalReply(''), mode: 'local' });
  }
}

export async function GET() {
  const assistant = getAssistantRuntimeConfig();
  return Response.json({
    status: 'Ready',
    mode: assistant.configured ? assistant.provider : 'local',
    model: assistant.configured ? assistant.modelId : null,
  });
}
