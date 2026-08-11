'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bot, CloudSun, Eye, EyeOff, FileText, ImageIcon, KeyRound, MapPin, MessageCircle, Music2, Save, Search, Settings2, ShieldCheck, Trash2 } from 'lucide-react';
import { AdminButton, AdminCollapsible, AdminField, AdminInput, AdminNotice, AdminPage, AdminSelect, AdminTextarea, PageHeader } from './AdminUI';
import { BackgroundImageEditor, ColorPaletteEditor, MediaCropPicker, type CropPreset, VisualImageField } from './VisualAssetPicker';

type Settings = { useGradient: boolean; themeColors: string[]; bgImages: string[]; defaultPostCover: string; photoWallImage: string; photoWallImages: string[]; cloudMusicIds: string[]; danmakuList: string[]; chatterTitle: string; chatterDescription: string; friendLinkApplyFormat: string; buildDate: string; icpConfig: { name: string; link: string }; enableLevelSystem: boolean; interactionModeration: { mode: 'smart' | 'review_all' | 'open'; reviewKeywords: string[]; blockedKeywords: string[]; trustedDomains: string[] }; weatherLocation: { name: string; latitude: number; longitude: number; timezone: string } };
type AssistantProvider = 'gemini' | 'openai' | 'deepseek' | 'qwen' | 'custom';
type AssistantStatus = { configured: boolean; source: 'database' | 'environment' | 'none'; provider: AssistantProvider; baseUrl: string; modelId: string };
type PickerTarget = { kind: 'post' | 'background'; index?: number; preset: CropPreset };

const presets = {
  post: { title: '文章封面', width: 1200, height: 675, description: '拖动横向和纵向取景，生成 16:9 封面图' },
  background: { title: '全站页面背景', width: 1920, height: 1080, description: '按全屏 16:9 比例选择人物或主体显示区域' },
} satisfies Record<'post' | 'background', CropPreset>;

const assistantProviders: Array<{ value: AssistantProvider; label: string }> = [
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'qwen', label: '通义千问' },
  { value: 'custom', label: '自定义 OpenAI 兼容接口' },
];

const initialGeminiModel = 'gemini-3-flash-preview';

const assistantProviderPresets: Record<AssistantProvider, { baseUrl: string; modelId: string }> = {
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', modelId: initialGeminiModel },
  openai: { baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4.1-mini' },
  deepseek: { baseUrl: 'https://api.deepseek.com', modelId: 'deepseek-v4-flash' },
  qwen: { baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', modelId: 'qwen-plus' },
  custom: { baseUrl: '', modelId: '' },
};

export default function SettingsEditor({ initial, initialAssistant }: { initial: Settings; initialAssistant: AssistantStatus }) {
  const [settings, setSettings] = useState(initial);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const [assistant, setAssistant] = useState(initialAssistant);
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [assistantPending, setAssistantPending] = useState(false);
  const [assistantMessage, setAssistantMessage] = useState('');
  function field<K extends keyof Settings>(key: K, value: Settings[K]) { setSettings(current => ({ ...current, [key]: value })); }
  function selectAssistantProvider(provider: AssistantProvider) {
    const preset = assistantProviderPresets[provider];
    setAssistant(current => ({ ...current, provider, baseUrl: preset.baseUrl, modelId: preset.modelId }));
    setAssistantMessage('');
  }
  async function save() { setPending(true); const response = await fetch('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) }); const data = await response.json(); setPending(false); setMessage(response.ok ? '设置已保存并发布' : data.error || '保存失败'); }
  async function saveAssistantKey() {
    setAssistantPending(true);
    setAssistantMessage('');
    const response = await fetch('/api/admin/assistant', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: assistant.provider,
        baseUrl: assistant.baseUrl,
        modelId: assistant.modelId,
        apiKey: apiKey.trim() || undefined,
      }),
    });
    const data = await response.json();
    setAssistantPending(false);
    if (!response.ok) {
      setAssistantMessage(data.error || '保存失败');
      return;
    }
    setAssistant(data.assistant);
    setApiKey('');
    setShowApiKey(false);
    setAssistantMessage('AI 配置已保存，小猫助手现在会优先使用所选服务回答。');
  }

  async function removeAssistantKey() {
    if (!window.confirm('确定移除后台保存的 AI 配置吗？小猫将切回本地回复。')) return;
    setAssistantPending(true);
    setAssistantMessage('');
    const response = await fetch('/api/admin/assistant', { method: 'DELETE' });
    const data = await response.json();
    setAssistantPending(false);
    if (!response.ok) {
      setAssistantMessage(data.error || '移除失败');
      return;
    }
    setAssistant(data.assistant);
    setAssistantMessage(data.assistant.configured
      ? '后台密钥已移除，当前继续使用服务器环境变量中的密钥。'
      : '密钥已移除，小猫助手已切回本地回复。');
  }

  function applyPickedImage(url: string) {
    if (!picker) return;
    if (picker.kind === 'post') field('defaultPostCover', url);
    else {
      const index = picker.index ?? settings.bgImages.length;
      const next = [...settings.bgImages];
      if (index >= next.length) next.push(url); else next[index] = url;
      field('bgImages', next);
    }
    setPicker(null);
  }

  return <AdminPage narrow>
    <PageHeader title="站点设置" description="调整外观、内容、天气、功能和备案信息" actions={<AdminButton variant="primary" busy={pending} onClick={() => void save()}><Save size={16} />保存并发布</AdminButton>} />
    {message && <div className="mb-5"><AdminNotice tone={message.includes('失败') ? 'error' : 'success'}>{message}</AdminNotice></div>}
    <div className="space-y-5">
      <Section defaultOpen id="appearance" icon={<ImageIcon size={18} />} title="外观与背景" description="管理两个公开主题使用的图片与颜色">
        <div className="admin-appearance-live-preview md:col-span-2" style={settings.useGradient ? { background: `linear-gradient(120deg, ${settings.themeColors.join(',')})` } : { backgroundImage: `linear-gradient(90deg,rgba(20,15,12,.64),rgba(20,15,12,.12)),url(${settings.bgImages[0] || settings.defaultPostCover})` }}><span>首页效果即时预览</span><strong>Never Say Never</strong><small>保存后公开页面将使用当前图片与配色</small></div>
        <VisualImageField label="默认文章封面" value={settings.defaultPostCover} onChange={value => field('defaultPostCover', value)} onBrowse={() => setPicker({ kind: 'post', preset: presets.post })} />
        <div className="md:col-span-2"><BackgroundImageEditor title="全站页面背景轮播" description="两个主题及所有公开页面共用；每 6 秒按顺序切换一张" addLabel="添加全站背景" firstLabel="背景 1" values={settings.bgImages} onChange={value => field('bgImages', value)} onPick={index => setPicker({ kind: 'background', index, preset: presets.background })} /></div>
        <Link href="/admin/resources" className="admin-card flex min-h-24 items-center gap-4 p-5 transition hover:-translate-y-0.5 md:col-span-2"><span className="grid h-12 w-12 place-items-center rounded-2xl admin-bg-accent-soft text-[var(--xh-admin-accent)]"><ImageIcon /></span><span><strong className="block">照片墙图片由相册统一管理</strong><small className="text-[var(--xh-admin-subtle)]">首页照片墙会自动轮播相册中的照片；点击前往相册管理</small></span></Link>
        <div className="md:col-span-2"><ColorPaletteEditor values={settings.themeColors} onChange={value => field('themeColors', value)} /></div>
        <Toggle label="使用纯渐变背景" checked={settings.useGradient} onChange={value => field('useGradient', value)} />
      </Section>
      <Section id="content" icon={<FileText size={18} />} title="内容与展示" description="公开页标题、说明和默认内容">
        <Field label="杂谈标题" value={settings.chatterTitle} onChange={value => field('chatterTitle', value)} /><Field label="杂谈描述" value={settings.chatterDescription} onChange={value => field('chatterDescription', value)} /><Field label="建站日期" value={settings.buildDate} onChange={value => field('buildDate', value)} /><List label="背景弹幕（每行一个）" value={settings.danmakuList} onChange={value => field('danmakuList', value)} />
        <AdminField label="友链申请格式" className="md:col-span-2"><AdminTextarea rows={5} value={settings.friendLinkApplyFormat} onChange={event => field('friendLinkApplyFormat', event.target.value)} /></AdminField>
      </Section>
      <Section id="weather" icon={<CloudSun size={18} />} title="首页天气所在地" description="搜索并选择地点，城市名、坐标和时区自动配置">
        <WeatherLocationPicker value={settings.weatherLocation} onChange={value => field('weatherLocation', value)} />
      </Section>
      <Section id="features" icon={<Settings2 size={18} />} title="功能模块" description="控制站点附加功能与音乐">
        <Link href="/admin/music" className="admin-card flex min-h-28 items-center gap-4 p-5 transition hover:-translate-y-0.5"><span className="grid h-12 w-12 place-items-center rounded-2xl admin-bg-accent-soft text-[var(--xh-admin-accent)]"><Music2 /></span><span><strong className="block">前往音乐管理</strong><small className="text-[var(--xh-admin-subtle)]">当前 {settings.cloudMusicIds.length} 首歌曲</small></span></Link><Toggle label="启用等级系统" checked={settings.enableLevelSystem} onChange={value => field('enableLevelSystem', value)} />
      </Section>
      <Section id="moderation" icon={<MessageCircle size={18} />} title="互动审核" description="让正常互动自动公开，只把可疑内容留给你处理">
        <AdminField label="审核模式" hint="推荐智能审核；遇到集中骚扰时可临时切换为全部审核。" className="md:col-span-2">
          <AdminSelect value={settings.interactionModeration.mode} onChange={event => field('interactionModeration', { ...settings.interactionModeration, mode: event.target.value as Settings['interactionModeration']['mode'] })}>
            <option value="smart">智能审核（推荐）</option>
            <option value="review_all">全部进入待审核</option>
            <option value="open">开放模式</option>
          </AdminSelect>
        </AdminField>
        <div className="admin-card p-4 text-sm leading-6 text-[var(--xh-admin-subtle)] md:col-span-2">
          {settings.interactionModeration.mode === 'smart' && '正常内容自动公开；多链接、关注词和异常格式会进入待审核；拦截词自动拒绝。'}
          {settings.interactionModeration.mode === 'review_all' && '除作者回复外，所有访客评论和留言都会等待你手动通过。'}
          {settings.interactionModeration.mode === 'open' && '除拦截词和已屏蔽访客外，其余内容直接公开。适合小范围私人站点。'}
        </div>
        <List label="关注词（每行一个，命中后提高风险）" value={settings.interactionModeration.reviewKeywords} onChange={value => field('interactionModeration', { ...settings.interactionModeration, reviewKeywords: value })} />
        <List label="拦截词（每行一个，命中后自动拒绝）" value={settings.interactionModeration.blockedKeywords} onChange={value => field('interactionModeration', { ...settings.interactionModeration, blockedKeywords: value })} />
        <List label="可信链接域名（每行一个）" value={settings.interactionModeration.trustedDomains} onChange={value => field('interactionModeration', { ...settings.interactionModeration, trustedDomains: value.map(domain => domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '')) })} />
        <div className="admin-card p-4 text-xs leading-6 text-[var(--xh-admin-subtle)]">风险判断会保存命中原因供后台查看。系统不会使用 AI 自动删除模糊内容，也不会因为普通敏感词直接封禁访客。</div>
      </Section>
      <Section id="assistant" icon={<Bot size={18} />} title="小猫助手" description="选择常用 AI 服务商，或接入任意 OpenAI 兼容接口">
        <div className="admin-card flex items-center gap-4 p-5 md:col-span-2">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl admin-bg-accent-soft text-[var(--xh-admin-accent)]"><Bot /></span>
          <span className="min-w-0 flex-1">
            <strong className="block">{assistant.configured ? `${assistantProviders.find(item => item.value === assistant.provider)?.label || 'AI 服务'} 已连接` : '当前使用本地回复'}</strong>
            <small className="text-[var(--xh-admin-subtle)]">
              {assistant.source === 'database' ? '配置由管理后台保存' : assistant.source === 'environment' ? '配置来自服务器环境变量' : '完成下面三项设置，小猫即可进行 AI 对话'}{assistant.modelId ? ` · 模型 ${assistant.modelId}` : ''}
            </small>
          </span>
          <span className={`admin-badge ${assistant.configured ? 'admin-badge-success' : 'admin-badge-neutral'}`}>{assistant.configured ? '已配置' : '未配置'}</span>
        </div>
        <AdminField label="AI 服务商" hint="选择预设后会自动填写 API 地址与推荐模型。">
          <AdminSelect value={assistant.provider} onChange={event => selectAssistantProvider(event.target.value as AssistantProvider)}>
            {assistantProviders.map(provider => <option key={provider.value} value={provider.value}>{provider.label}</option>)}
          </AdminSelect>
        </AdminField>
        <AdminField label="模型名称" hint="可按服务商控制台中的可用模型自行修改。">
          <AdminInput value={assistant.modelId} onChange={event => setAssistant(current => ({ ...current, modelId: event.target.value }))} placeholder="例如：gpt-4.1-mini" />
        </AdminField>
        <AdminField label="API 地址" hint={assistant.provider === 'gemini' ? 'Gemini 使用原生 generateContent 接口。' : '系统会自动在地址后调用 /chat/completions。'} className="md:col-span-2">
          <AdminInput type="url" value={assistant.baseUrl} onChange={event => setAssistant(current => ({ ...current, baseUrl: event.target.value }))} placeholder="https://api.example.com/v1" />
        </AdminField>
        <AdminField label="API Key" hint="密钥只写入服务端数据库，页面和接口不会回显明文。已有密钥时留空即可保留。" className="md:col-span-2">
          <div className="relative">
            <AdminInput
              type={showApiKey ? 'text' : 'password'}
              value={apiKey}
              onChange={event => setApiKey(event.target.value)}
              placeholder={assistant.configured ? '留空保留当前密钥，输入新值可替换' : '粘贴所选服务商的 API Key'}
              autoComplete="new-password"
              className="pr-12"
            />
            <button type="button" onClick={() => setShowApiKey(value => !value)} aria-label={showApiKey ? '隐藏密钥' : '显示密钥'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--xh-admin-subtle)] hover:text-[var(--xh-admin-text)]">
              {showApiKey ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </AdminField>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <AdminButton type="button" variant="primary" busy={assistantPending} disabled={!assistant.baseUrl.trim() || !assistant.modelId.trim() || ((!assistant.configured || assistant.provider !== initialAssistant.provider) && apiKey.trim().length < 8)} onClick={() => void saveAssistantKey()}><KeyRound size={16} />保存 AI 配置</AdminButton>
          {assistant.source === 'database' && <AdminButton type="button" variant="danger" busy={assistantPending} onClick={() => void removeAssistantKey()}><Trash2 size={16} />移除后台配置</AdminButton>}
          <small className="text-[var(--xh-admin-subtle)]">保存后立即生效；请求失败时仍会自动使用本地回复。</small>
        </div>
        {assistantMessage && <div className="md:col-span-2" aria-live="polite"><AdminNotice tone={assistantMessage.includes('失败') || assistantMessage.includes('请填写') ? 'error' : 'success'}>{assistantMessage}</AdminNotice></div>}
      </Section>
      <Section id="record" icon={<ShieldCheck size={18} />} title="备案信息" description="显示在公开页面底部">
        <Field label="备案名称" value={settings.icpConfig.name} onChange={value => field('icpConfig', { ...settings.icpConfig, name: value })} /><Field label="备案链接" value={settings.icpConfig.link} onChange={value => field('icpConfig', { ...settings.icpConfig, link: value })} />
      </Section>
    </div>
    <div className="sticky bottom-4 mt-5 flex justify-end"><AdminButton variant="primary" busy={pending} onClick={() => void save()}><Save size={16} />保存并发布设置</AdminButton></div>
    <MediaCropPicker open={Boolean(picker)} preset={picker?.preset || presets.background} onClose={() => setPicker(null)} onSelect={applyPickedImage} />
  </AdminPage>;
}

function Section({ id, icon, title, description, children, defaultOpen = false }: { id: string; icon: React.ReactNode; title: string; description: string; children: React.ReactNode; defaultOpen?: boolean }) { return <AdminCollapsible id={id} icon={icon} title={title} description={description} defaultOpen={defaultOpen}><div className="grid gap-4 md:grid-cols-2">{children}</div></AdminCollapsible>; }
function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <AdminField label={label}><AdminInput value={value} onChange={event => onChange(event.target.value)} /></AdminField>; }
function List({ label, value, onChange }: { label: string; value: string[]; onChange: (value: string[]) => void }) { return <AdminField label={label}><AdminTextarea rows={5} value={value.join('\n')} onChange={event => onChange(event.target.value.split('\n').map(item => item.trim()).filter(Boolean))} /></AdminField>; }
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) { return <label className="flex min-h-16 cursor-pointer items-center justify-between rounded-2xl border border-[var(--xh-admin-border)] admin-bg-surface-solid px-4"><span className="text-sm font-black">{label}</span><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} className="h-5 w-5 accent-[var(--xh-admin-accent)]" /></label>; }

type WeatherLocation = Settings['weatherLocation'];
type CityResult = WeatherLocation & { id: number; country: string; admin1: string };

function WeatherLocationPicker({ value, onChange }: { value: WeatherLocation; onChange: (value: WeatherLocation) => void }) {
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState<CityResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const query = keyword.trim();
    if (query.length < 2) { setResults([]); setSearching(false); setError(''); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setError('');
      try {
        const response = await fetch(`/api/weather/locations?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        const payload = await response.json() as { locations?: CityResult[]; error?: string };
        if (!response.ok) throw new Error(payload.error || '地点搜索失败');
        setResults(payload.locations || []);
        if (!payload.locations?.length) setError('没有找到匹配地点，请换一个关键词');
      } catch (searchError) {
        if (searchError instanceof DOMException && searchError.name === 'AbortError') return;
        setError(searchError instanceof Error ? searchError.message : '地点搜索失败');
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [keyword]);

  function choose(city: CityResult) {
    onChange({ name: city.name, latitude: city.latitude, longitude: city.longitude, timezone: city.timezone });
    setKeyword('');
    setResults([]);
    setError('');
  }

  return <div className="admin-weather-location-picker md:col-span-2">
    <div className="admin-weather-current"><span><MapPin size={18} /></span><div><small>当前首页天气地点</small><strong>{value.name}</strong><p>{value.timezone} · 坐标由地点服务自动配置</p></div></div>
    <div className="admin-weather-search"><label className="admin-search-field"><Search size={16} /><AdminInput value={keyword} onChange={event => setKeyword(event.target.value)} placeholder="搜索城市或地区，例如：南宁、杭州、深圳" autoComplete="off" /></label>{searching && <span className="admin-weather-search-state">正在搜索地点…</span>}</div>
    {error && <p className="admin-asset-error">{error}</p>}
    {results.length > 0 && <div className="admin-weather-results">{results.map(city => <button key={city.id} type="button" onClick={() => choose(city)}><span><strong>{city.name}</strong><small>{[city.admin1, city.country].filter(Boolean).join(' · ') || city.timezone}</small></span><em>选择</em></button>)}</div>}
    <p className="admin-weather-hint">输入至少两个字符，点击搜索结果即可；城市名、经纬度和时区会自动填写。</p>
  </div>;
}
