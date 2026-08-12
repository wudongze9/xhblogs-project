import 'server-only';
import { validateAssistantBaseUrl } from './ai-url-policy';
import type { AssistantRuntimeConfig } from './site-config-store';

export type AiProviderResult = { reply: string; inputTokens?: number; outputTokens?: number };

export async function requestAssistant(input: { assistant: AssistantRuntimeConfig; systemPrompt: string; message: string; maxOutputTokens: number; temperature: number }) {
  const { assistant } = input;
  const base = await validateAssistantBaseUrl(assistant.provider, assistant.baseUrl);
  if (assistant.provider === 'gemini') {
    const url = new URL(`${base.toString().replace(/\/$/, '')}/models/${encodeURIComponent(assistant.modelId)}:generateContent`);
    const response = await fetch(url, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': assistant.apiKey },
      body: JSON.stringify({ system_instruction: { parts: [{ text: input.systemPrompt }] }, contents: [{ parts: [{ text: input.message }] }], generationConfig: { maxOutputTokens: input.maxOutputTokens, temperature: input.temperature } }),
    });
    if (response.status >= 300 && response.status < 400) throw new Error('PROVIDER_REDIRECT');
    if (!response.ok) throw new Error(`PROVIDER_${response.status}`);
    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof reply !== 'string' || !reply.trim()) throw new Error('PROVIDER_EMPTY');
    return { reply, inputTokens: data.usageMetadata?.promptTokenCount, outputTokens: data.usageMetadata?.candidatesTokenCount } as AiProviderResult;
  }

  const url = new URL(`${base.toString().replace(/\/$/, '')}/chat/completions`);
  const response = await fetch(url, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${assistant.apiKey}` },
    body: JSON.stringify({ model: assistant.modelId, messages: [{ role: 'system', content: input.systemPrompt }, { role: 'user', content: input.message }], max_tokens: input.maxOutputTokens, temperature: input.temperature }),
  });
  if (response.status >= 300 && response.status < 400) throw new Error('PROVIDER_REDIRECT');
  if (!response.ok) throw new Error(`PROVIDER_${response.status}`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  const reply = typeof content === 'string' ? content : Array.isArray(content) ? content.find(part => part?.type === 'text')?.text : undefined;
  if (typeof reply !== 'string' || !reply.trim()) throw new Error('PROVIDER_EMPTY');
  return { reply, inputTokens: data.usage?.prompt_tokens, outputTokens: data.usage?.completion_tokens } as AiProviderResult;
}
