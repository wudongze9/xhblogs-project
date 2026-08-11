import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-api';
import {
  clearAssistantConfiguration,
  getAssistantSecretStatus,
  updateAssistantConfiguration,
} from '@/lib/site-config-store';

const configurationSchema = z.object({
  provider: z.enum(['gemini', 'openai', 'deepseek', 'qwen', 'custom']),
  baseUrl: z.string().trim().min(8, '请填写 API 地址').max(500, 'API 地址过长'),
  modelId: z.string().trim().min(1, '请填写模型名称').max(200, '模型名称过长'),
  apiKey: z.string().trim().max(500, 'API Key 过长').optional(),
});

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return Response.json({ assistant: getAssistantSecretStatus() });
}

export async function PUT(request: Request) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  const parsed = configurationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }
  if (!isHttpUrl(parsed.data.baseUrl)) {
    return Response.json({ error: 'API 地址必须是有效的 HTTP 或 HTTPS 地址' }, { status: 400 });
  }
  const current = getAssistantSecretStatus();
  if (!current.configured && (!parsed.data.apiKey || parsed.data.apiKey.length < 8)) {
    return Response.json({ error: '首次配置时请填写有效的 API Key' }, { status: 400 });
  }
  if (current.configured && current.provider !== parsed.data.provider && !parsed.data.apiKey) {
    return Response.json({ error: '切换服务商时需要填写新服务商的 API Key' }, { status: 400 });
  }
  const assistant = updateAssistantConfiguration(parsed.data);
  return Response.json({ assistant });
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin(request, true);
  if (denied) return denied;
  return Response.json({ assistant: clearAssistantConfiguration() });
}
