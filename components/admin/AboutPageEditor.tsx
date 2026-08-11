'use client';

import { useEffect, useState } from 'react';
import { Eye, ImagePlus, Save } from 'lucide-react';
import type { ContentEntry } from '@/lib/cms-types';
import { AdminButton, AdminCard, AdminField, AdminInput, AdminNotice, AdminTextarea, StatusBadge } from './AdminUI';
import { MediaCropPicker, type CropPreset } from './VisualAssetPicker';

const aboutCoverPreset: CropPreset = { title: '关于页面顶部背景', width: 1600, height: 520, description: '拖动取景位置，生成适合关于页面横幅的宽幅背景图' };

export default function AboutPageEditor({ initial }: { initial: ContentEntry | null }) {
  const [title, setTitle] = useState(initial?.title || '关于我');
  const [subtitle, setSubtitle] = useState(initial?.description || 'Hello World, 欢迎来到我的个人主页');
  const [cover, setCover] = useState(initial?.cover || '');
  const [content, setContent] = useState(initial?.content || '## 自我介绍\n\n在这里介绍你自己、研究方向、兴趣与经历。');
  const [preview, setPreview] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState<'success' | 'error' | 'info'>('info');

  useEffect(() => { const timer = window.setTimeout(async () => { const response = await fetch('/api/admin/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) }); if (response.ok) setPreview((await response.json()).html); }, 300); return () => window.clearTimeout(timer); }, [content]);
  useEffect(() => { const handler = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); }; window.addEventListener('beforeunload', handler); return () => window.removeEventListener('beforeunload', handler); }, [dirty]);
  function change(action: () => void) { action(); setDirty(true); setMessage(''); }

  async function save() {
    setPending(true); setMessage('');
    const payload = { kind: 'about', slug: 'about', title: title.trim() || '关于我', description: subtitle.trim(), content, cover, tags: [], mood: '', location: '', images: [], status: 'published', date: initial?.date || new Date().toISOString() };
    try { const response = await fetch(initial ? `/api/admin/content/${initial.id}` : '/api/admin/content', { method: initial ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || '保存失败'); setDirty(false); setMessageTone('success'); setMessage(initial?.deletedAt ? '关于页面已从回收站恢复、保存并发布。' : '关于页面已保存并发布。'); }
    catch (error) { setMessageTone('error'); setMessage(error instanceof Error ? error.message : '保存失败'); }
    finally { setPending(false); }
  }

  return <div className="space-y-5">
    {initial?.deletedAt && !message && <AdminNotice tone="info">检测到“关于我”位于回收站；点击保存后会自动恢复并发布，不会再新建冲突记录。</AdminNotice>}
    {message && <AdminNotice tone={messageTone}>{message}</AdminNotice>}
    <AdminCard className="admin-about-hero-card overflow-hidden">
      <div className="admin-about-hero-preview" style={{ backgroundImage: cover ? `linear-gradient(90deg,rgba(28,25,23,.72),rgba(28,25,23,.18)),url(${cover})` : 'linear-gradient(120deg,#292524,#92400e)' }}><span>ABOUT PAGE</span><strong>{title || '关于我'}</strong><small>{subtitle || '填写一句页面副标题'}</small></div>
      <div className="admin-about-fields"><AdminField label="页面标题" hint="显示在头像下方，例如：关于我"><AdminInput value={title} placeholder="例如：关于我" onChange={event => change(() => setTitle(event.target.value))} /></AdminField><AdminField label="页面副标题" hint="显示在标题下方，例如个人标语或身份介绍"><AdminInput value={subtitle} placeholder="例如：Hello World, I'm 风与算子" onChange={event => change(() => setSubtitle(event.target.value))} /></AdminField><AdminField className="admin-resource-span-full" label="顶部背景图片" hint="推荐使用宽幅图片；可以从媒体库选择并裁剪"><div className="admin-about-cover-control"><AdminInput value={cover} placeholder="选择媒体库图片，或输入 /media/图片ID" onChange={event => change(() => setCover(event.target.value))} /><AdminButton type="button" onClick={() => setPickerOpen(true)}><ImagePlus size={15} />媒体库选择/裁剪</AdminButton></div></AdminField></div>
    </AdminCard>
    <div className="admin-about-editor-grid">
      <AdminCard className="overflow-hidden p-4"><div className="mb-3 flex items-center justify-between"><div><p className="admin-eyebrow">Markdown</p><h2 className="font-black">自我介绍内容</h2></div><StatusBadge tone={dirty ? 'warning' : 'success'}>{dirty ? '未保存' : '已保存'}</StatusBadge></div><p className="mb-3 text-xs leading-6 text-[var(--xh-admin-subtle)]">可以填写个人经历、研究方向、技能、联系方式等，支持标题、列表、链接、图片、代码和公式。</p><AdminTextarea className="admin-about-markdown" rows={18} value={content} placeholder={'例如：\n## 你好，我是风与算子\n\n专注于 AI Agent、Web 开发与个人知识管理。\n\n## 研究方向\n\n- 智能体系统\n- 大语言模型应用'} onChange={event => change(() => setContent(event.target.value))} /></AdminCard>
      <AdminCard className="admin-about-preview p-5"><div className="mb-4 flex items-center gap-2 border-b border-[var(--xh-admin-border)] pb-4"><Eye size={17} className="text-[var(--xh-admin-accent)]" /><h2 className="font-black">公开效果预览</h2></div><article className="prose max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: preview }} /></AdminCard>
    </div>
    <div className="sticky bottom-4 flex justify-end"><AdminButton variant="primary" busy={pending} onClick={() => void save()}><Save size={16} />保存并发布关于页面</AdminButton></div>
    <MediaCropPicker open={pickerOpen} preset={aboutCoverPreset} onClose={() => setPickerOpen(false)} onSelect={url => change(() => { setCover(url); setPickerOpen(false); })} />
  </div>;
}
