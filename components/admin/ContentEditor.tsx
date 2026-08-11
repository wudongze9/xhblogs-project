'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Circle, Eye, Focus, History, ImagePlus, Lightbulb, PanelLeftClose, PanelLeftOpen, Save, Send, Settings2, Sparkles, Undo2, X } from 'lucide-react';
import type { ContentEntry, ContentKind } from '@/lib/cms-types';
import type { ContentInput } from '@/lib/cms-schema';
import { AdminButton, AdminCard, AdminField, AdminInput, AdminNotice, AdminPage, AdminSelect, AdminTextarea, PageHeader, StatusBadge } from './AdminUI';
import AlbumMediaPicker from './AlbumMediaPicker';
import { MediaCropPicker } from './VisualAssetPicker';

const blank: ContentInput = { kind: 'post', slug: '', title: '', description: '', content: '', cover: '', tags: [], mood: '', location: '', images: [], status: 'draft', date: new Date().toISOString() };
function toInput(item: ContentEntry): ContentInput { return { kind: item.kind, slug: item.slug, title: item.title, description: item.description, content: item.content, cover: item.cover, tags: item.tags, mood: item.mood, location: item.location, images: item.images, status: item.status, date: item.date }; }

const templates: Record<'article' | 'note' | 'moment', string> = {
  article: `## 写在前面\n\n用几句话说明这篇文章要解决什么问题。\n\n## 核心内容\n\n从这里开始正文。按一次 Enter 即可换行，空一行会开始新段落。\n\n## 总结\n\n记录结论、收获或下一步计划。`,
  note: `## 这次记录什么\n\n写下背景和目标。\n\n## 过程\n\n- 第一步\n- 第二步\n- 第三步\n\n## 遇到的问题\n\n> 把问题或重要提醒写在这里。\n\n## 最终结果\n\n补充结论和后续安排。`,
  moment: `今天想记录：\n\n`,
};

function makeSlug(title: string, fallback: string) {
  const slug = title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9\s_-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
  return slug || fallback;
}

function makeDescription(content: string) {
  return content.replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/[#>*_`~|\[\]()$-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
}

function toLocalDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function fromLocalDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

export default function ContentEditor({ initial }: { initial?: ContentEntry }) {
  const router = useRouter();
  const [form, setForm] = useState<ContentInput>(initial ? toInput(initial) : blank);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState('');
  const [revisions, setRevisions] = useState<Array<{ id: string; createdAt: string }>>([]);
  const [view, setView] = useState<'split' | 'edit' | 'preview'>('split');
  const [focusMode, setFocusMode] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [imagePicker, setImagePicker] = useState<'cover' | 'content' | null>(null);
  const [momentPicker, setMomentPicker] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [recovery, setRecovery] = useState<{ form: ContentInput; savedAt: string } | null>(null);
  const [backupAt, setBackupAt] = useState('');
  const titleInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const autoSlug = useRef(!initial);
  const fallbackSlug = useRef(`${initial?.kind || 'post'}-${Date.now().toString(36)}`);
  const draftKey = `xhblogs-editor-draft-${initial?.id || 'new'}`;

  useEffect(() => { const handler = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); }; window.addEventListener('beforeunload', handler); return () => window.removeEventListener('beforeunload', handler); }, [dirty]);
  useEffect(() => {
    if (!form.content.trim()) { setPreview(''); return; }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const response = await fetch('/api/admin/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: form.content }), signal: controller.signal }).catch(() => null);
      if (response?.ok) setPreview((await response.json()).html);
    }, 420);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [form.content]);
  useEffect(() => { if (initial) fetch(`/api/admin/content/${initial.id}/revisions`).then(response => response.json()).then(data => setRevisions(data.items || [])); }, [initial]);
  useEffect(() => { document.documentElement.classList.toggle('admin-focus-mode', focusMode); return () => document.documentElement.classList.remove('admin-focus-mode'); }, [focusMode]);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(draftKey);
      if (!stored) return;
      const candidate = JSON.parse(stored) as { form?: ContentInput; savedAt?: string };
      if (candidate.form && candidate.savedAt && JSON.stringify(candidate.form) !== JSON.stringify(form)) setRecovery({ form: candidate.form, savedAt: candidate.savedAt });
    } catch { window.localStorage.removeItem(draftKey); }
    // 只在首次打开当前编辑器时检查恢复记录。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      window.localStorage.setItem(draftKey, JSON.stringify({ form, savedAt: new Date().toISOString() }));
      setBackupAt(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [dirty, draftKey, form]);

  function set<K extends keyof ContentInput>(key: K, value: ContentInput[K]) { setForm(current => ({ ...current, [key]: value })); setDirty(true); }
  function insert(before: string, after = '') { const element = textarea.current; if (!element) return; const start = element.selectionStart; const end = element.selectionEnd; set('content', form.content.slice(0, start) + before + form.content.slice(start, end) + after + form.content.slice(end)); requestAnimationFrame(() => { element.focus(); element.setSelectionRange(start + before.length, end + before.length); }); }

  function changeTitle(value: string) {
    setForm(current => ({ ...current, title: value, slug: autoSlug.current ? makeSlug(value, fallbackSlug.current) : current.slug }));
    setDirty(true);
  }

  function applyTemplate(value: keyof typeof templates) {
    if (form.content.trim() && !window.confirm('当前正文已有内容，确定用模板替换吗？')) return;
    set('content', templates[value]);
  }

  function addTag(value = tagDraft) {
    const tag = value.trim().replace(/^#/, '');
    if (!tag || form.tags.includes(tag) || form.tags.length >= 30) return;
    set('tags', [...form.tags, tag]); setTagDraft('');
  }

  async function save(status = form.status) {
    if (status === 'published') {
      if (form.kind !== 'moment' && !form.title.trim()) { setMessage('发布前还差一个标题，已经帮你定位到标题框'); titleInput.current?.focus(); return; }
      if (!form.content.trim()) { setMessage('发布前还需要写一点正文，已经帮你定位到写作区'); textarea.current?.focus(); return; }
    }
    const slug = form.slug.trim() || makeSlug(form.title, fallbackSlug.current);
    setPending(true); setMessage('');
    try {
      const response = await fetch(initial ? `/api/admin/content/${initial.id}` : '/api/admin/content', { method: initial ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, slug, status }) });
      const data = await response.json();
      if (!response.ok) return setMessage(data.error || '保存失败，请检查填写内容后重试');
      setForm(current => ({ ...current, slug, status }));
      window.localStorage.removeItem(draftKey);
      setDirty(false); setMessage(status === 'published' ? '发布成功，内容已经可以在公开博客中查看' : '草稿已保存，可以放心离开');
      if (!initial) router.replace(`/admin/content/${data.item.id}`);
      router.refresh();
    } catch { setMessage('保存失败：暂时无法连接服务器，你的内容仍保存在当前浏览器中'); }
    finally { setPending(false); }
  }

  async function restore(id: string) {
    if (!initial) return;
    const response = await fetch(`/api/admin/content/${initial.id}/revisions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revisionId: id }) });
    if (response.ok) { const data = await response.json(); setForm(toInput(data.item)); setDirty(false); setMessage('版本已恢复'); setHistoryOpen(false); router.refresh(); }
  }

  const tools: [string, string, string?][] = [['标题', '## '], ['粗体', '**', '**'], ['引用', '> '], ['列表', '- '], ['链接', '[文字](', ')'], ['代码', '```\n', '\n```'], ['表格', '| 列1 | 列2 |\n| --- | --- |\n| 内容 | 内容 |'], ['任务', '- [ ] '], ['公式', '$$\n', '\n$$']];
  const contentStats = useMemo(() => ({ chars: form.content.trim().length, lines: form.content ? form.content.split('\n').length : 0 }), [form.content]);
  const requiredSteps = form.kind === 'moment' ? [{ label: '写正文', done: Boolean(form.content.trim()) }] : [{ label: '写标题', done: Boolean(form.title.trim()) }, { label: '写正文', done: Boolean(form.content.trim()) }];
  const readyCount = requiredSteps.filter(step => step.done).length;

  return <AdminPage>
    <PageHeader eyebrow={initial ? 'Content editor' : 'New content'} title={initial ? '编辑内容' : '新建内容'} description={dirty ? (backupAt ? `正在创作 · 已于 ${backupAt} 备份到本机` : '正在自动备份更改…') : '所有更改已保存'} actions={<><AdminButton onClick={() => setHistoryOpen(true)} disabled={!initial}><History size={15} />版本</AdminButton><AdminButton onClick={() => setFocusMode(value => !value)} variant={focusMode ? 'primary' : 'secondary'}><Focus size={15} />{focusMode ? '退出专注' : '专注模式'}</AdminButton><AdminButton busy={pending} onClick={() => void save('draft')}><Save size={15} />保存草稿</AdminButton><AdminButton busy={pending} variant="primary" onClick={() => void save('published')}><Send size={15} />发布</AdminButton>{initial?.status === 'published' && <AdminButton busy={pending} variant="danger" onClick={() => void save('draft')}><Undo2 size={15} />撤回</AdminButton>}</>} />
    <button type="button" onClick={() => router.push('/admin/content')} className="mb-4 text-xs font-black text-[var(--xh-admin-subtle)]">← 返回内容列表</button>
    {message && <div className="mb-4"><AdminNotice tone={message.includes('失败') || message.includes('还差') || message.includes('还需要') ? 'error' : 'success'}>{message}</AdminNotice></div>}
    {recovery && <div className="mb-4"><AdminNotice tone="info"><span>检测到 {new Date(recovery.savedAt).toLocaleString('zh-CN')} 的本机未保存内容。</span><span className="ml-3 inline-flex gap-2"><button type="button" className="font-black text-[var(--xh-admin-accent)]" onClick={() => { setForm(recovery.form); setDirty(true); setRecovery(null); }}>恢复</button><button type="button" className="font-black" onClick={() => { window.localStorage.removeItem(draftKey); setRecovery(null); }}>忽略</button></span></AdminNotice></div>}

    <div className="grid gap-5 xl:grid-cols-[19rem_minmax(0,1fr)]">
      <AdminCard className="h-fit space-y-4 p-5 xl:sticky xl:top-5">
        <div className="flex items-center justify-between"><h2 className="font-black">内容信息</h2><StatusBadge tone={form.status === 'published' ? 'success' : 'warning'}>{form.status === 'published' ? '已发布' : '草稿'}</StatusBadge></div>
        <div className="rounded-2xl bg-[var(--xh-admin-accent-soft)] p-4">
          <div className="flex items-center justify-between"><strong className="text-xs">发布准备</strong><span className="text-xs font-black text-[var(--xh-admin-accent)]">{readyCount}/{requiredSteps.length}</span></div>
          <div className="mt-3 flex flex-wrap gap-3">{requiredSteps.map(step => <span key={step.label} className="inline-flex items-center gap-1.5 text-xs font-bold">{step.done ? <CheckCircle2 size={15} className="text-[var(--xh-admin-success)]" /> : <Circle size={15} className="text-[var(--xh-admin-subtle)]" />}{step.label}</span>)}</div>
          <p className="mt-3 text-[10px] leading-5 text-[var(--xh-admin-subtle)]">只需完成以上内容即可发布，其他信息都可以稍后补充。</p>
        </div>
        <AdminField label="内容类型"><AdminSelect value={form.kind} onChange={event => set('kind', event.target.value as ContentKind)}><option value="post">文章</option><option value="chatter">杂谈</option><option value="moment">说说</option><option value="about">关于我</option></AdminSelect></AdminField>
        <AdminField label={form.kind === 'moment' ? '标题（可选）' : '标题（必填）'}><AdminInput ref={titleInput} value={form.title} onChange={event => changeTitle(event.target.value)} placeholder={form.kind === 'moment' ? '说说可以不写标题' : '例如：我如何搭建自己的个人博客'} /></AdminField>

        <details className="group rounded-2xl border border-[var(--xh-admin-border)] bg-[var(--xh-admin-surface-solid)] p-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-black"><Sparkles size={15} className="text-[var(--xh-admin-accent)]" />完善首页展示（可选）<span className="ml-auto text-[10px] font-medium text-[var(--xh-admin-subtle)] group-open:hidden">摘要、封面、标签</span></summary>
          <div className="mt-4 space-y-4 border-t border-[var(--xh-admin-border)] pt-4">
            <AdminField label="摘要" hint="显示在首页卡片中，建议 60–180 字"><AdminTextarea value={form.description} onChange={event => set('description', event.target.value)} rows={3} placeholder="可以写完正文后自动生成" /></AdminField>
            <AdminButton type="button" variant="ghost" className="w-full" disabled={!form.content.trim()} onClick={() => set('description', makeDescription(form.content))}><Sparkles size={14} />从正文生成摘要</AdminButton>
            <AdminField label="封面图片" hint="推荐 16:9 图片"><div className="flex gap-2"><AdminInput value={form.cover} onChange={event => set('cover', event.target.value)} placeholder="尚未选择封面" /><AdminButton type="button" onClick={() => setImagePicker('cover')} aria-label="添加封面图片"><ImagePlus size={15} />选择</AdminButton></div></AdminField>
            <AdminField label="标签" hint="输入后按 Enter；不需要手写逗号"><div className="rounded-xl border border-[var(--xh-admin-border)] p-2"><div className="mb-2 flex flex-wrap gap-1.5">{form.tags.map(tag => <button type="button" key={tag} className="rounded-full bg-[var(--xh-admin-accent-soft)] px-2.5 py-1 text-xs font-black text-[var(--xh-admin-accent)]" onClick={() => set('tags', form.tags.filter(item => item !== tag))}>#{tag} ×</button>)}</div><AdminInput value={tagDraft} onChange={event => setTagDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addTag(); } }} onBlur={() => addTag()} placeholder="例如：AI研究（按 Enter 添加）" /></div></AdminField>
          </div>
        </details>

        <details className="group rounded-2xl border border-[var(--xh-admin-border)] bg-[var(--xh-admin-surface-solid)] p-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-black"><Settings2 size={15} />更多设置<span className="ml-auto text-[10px] font-medium text-[var(--xh-admin-subtle)] group-open:hidden">链接、发布时间</span></summary>
          <div className="mt-4 space-y-4 border-t border-[var(--xh-admin-border)] pt-4">
            <AdminField label="公开链接" hint="系统会自动生成，一般不需要修改"><AdminInput value={form.slug} onChange={event => { autoSlug.current = false; set('slug', event.target.value); }} placeholder="留空也会自动生成" /></AdminField>
            <AdminField label="发布时间" hint="按照当前电脑所在时区显示"><AdminInput type="datetime-local" value={toLocalDateTime(form.date)} onChange={event => set('date', fromLocalDateTime(event.target.value))} /></AdminField>
          </div>
        </details>
        {form.kind === 'chatter' && <AdminField label="心情"><AdminInput value={form.mood} onChange={event => set('mood', event.target.value)} /></AdminField>}
        {form.kind === 'moment' && <><AdminField label="位置"><AdminInput value={form.location} onChange={event => set('location', event.target.value)} placeholder="例如：南宁 · 校园" /></AdminField><div><div className="mb-2 flex items-center justify-between"><strong className="text-xs">说说图片</strong><AdminButton type="button" onClick={() => setMomentPicker(true)}><ImagePlus size={14} />媒体库多选</AdminButton></div>{form.images.length ? <div className="grid grid-cols-3 gap-2">{form.images.map((url, index) => <button type="button" key={`${url}-${index}`} className="group relative aspect-square overflow-hidden rounded-xl border border-[var(--xh-admin-border)]" onClick={() => set('images', form.images.filter((_, itemIndex) => itemIndex !== index))} title="点击移除"><img src={url} alt="" className="h-full w-full object-cover" /><span className="absolute inset-0 grid place-items-center bg-black/45 text-xs font-black text-white opacity-0 transition group-hover:opacity-100">移除</span></button>)}</div> : <p className="rounded-xl border border-dashed border-[var(--xh-admin-border)] p-4 text-center text-xs text-[var(--xh-admin-subtle)]">尚未选择图片</p>}<details className="mt-2 text-xs text-[var(--xh-admin-subtle)]"><summary className="cursor-pointer font-black">高级：手动填写图片地址</summary><AdminTextarea className="mt-2" value={form.images.join('\n')} onChange={event => set('images', event.target.value.split('\n').map(value => value.trim()).filter(Boolean))} rows={4} placeholder="每行一个地址" /></details></div></>}
      </AdminCard>

      <div className="min-w-0">
        <AdminCard className="mb-4 p-3"><div className="mb-2 flex flex-wrap items-center gap-2 border-b border-[var(--xh-admin-border)] pb-3"><span className="mr-1 inline-flex items-center gap-1 text-xs font-black text-[var(--xh-admin-subtle)]"><Lightbulb size={14} />不知道怎么开始？</span><AdminButton type="button" variant="ghost" onClick={() => applyTemplate('article')}>套用文章结构</AdminButton><AdminButton type="button" variant="ghost" onClick={() => applyTemplate('note')}>套用学习记录</AdminButton><AdminButton type="button" variant="ghost" onClick={() => applyTemplate('moment')}>写一条动态</AdminButton></div><div className="flex flex-wrap items-center gap-2"><div className="mr-auto flex flex-wrap gap-1">{tools.map(([label, before, after]) => <AdminButton type="button" key={label} variant="ghost" title={`插入${label}`} onClick={() => insert(before, after)}>{label}</AdminButton>)}<AdminButton type="button" variant="secondary" className="border-[var(--xh-admin-accent)] text-[var(--xh-admin-accent)]" onClick={() => setImagePicker('content')}><ImagePlus size={14} />添加图片</AdminButton></div><AdminButton type="button" variant={view === 'edit' ? 'primary' : 'ghost'} onClick={() => setView('edit')}><PanelLeftClose size={15} />只写作</AdminButton><AdminButton type="button" variant={view === 'split' ? 'primary' : 'ghost'} onClick={() => setView('split')}><PanelLeftOpen size={15} />边写边看</AdminButton><AdminButton type="button" variant={view === 'preview' ? 'primary' : 'ghost'} onClick={() => setView('preview')}><Eye size={15} />只预览</AdminButton></div></AdminCard>
        <div className={`grid gap-5 ${view === 'split' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
          {view !== 'preview' && <AdminCard className="overflow-hidden p-3"><div className="mb-3 flex items-start justify-between gap-4 px-2"><div><h2 className="font-black">正文写作</h2><p className="mt-1 text-[11px] leading-5 text-[var(--xh-admin-subtle)]">直接输入文字即可；按一次 Enter 会换行，空一行会开始新段落。不会 Markdown 也能正常写。</p></div><span className="shrink-0 text-[10px] text-[var(--xh-admin-subtle)]">{contentStats.chars} 字符 · {contentStats.lines} 行</span></div><textarea ref={textarea} value={form.content} onChange={event => set('content', event.target.value)} onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); void save('draft'); } }} className="min-h-[680px] w-full resize-y rounded-2xl border border-stone-700 bg-[#211f1d] p-5 font-mono text-sm leading-7 text-stone-100 outline-none focus:border-amber-500" placeholder={'从这里开始写正文…\n\n按一次 Enter：换行\n空一行：新段落\n选中文字后可用上方按钮加粗、插入链接或图片\nCtrl / Cmd + S：保存草稿'} /><div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-3 text-[10px] text-[var(--xh-admin-subtle)]"><span>支持表格、任务列表、公式、代码高亮；复杂格式可随时查看右侧预览。</span><strong>草稿会自动备份到当前浏览器</strong></div></AdminCard>}
          {view !== 'edit' && <AdminCard className="min-h-[740px] overflow-auto p-6"><div className="mb-5 flex items-center justify-between border-b border-[var(--xh-admin-border)] pb-4"><h2 className="font-black">实时预览</h2><StatusBadge tone="neutral">和公开页面一致</StatusBadge></div>{preview ? <article className="prose max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: preview }} /> : <div className="grid min-h-[560px] place-items-center text-center"><div><Eye className="mx-auto text-[var(--xh-admin-subtle)]" size={30} /><h3 className="mt-4 font-black">预览会出现在这里</h3><p className="mt-2 text-xs leading-6 text-[var(--xh-admin-subtle)]">在左侧写下正文后会自动刷新，<br />不需要手动保存或重新打开页面。</p><AdminButton type="button" className="mt-5" onClick={() => textarea.current?.focus()}>开始写正文</AdminButton></div></div>}</AdminCard>}
        </div>
      </div>
    </div>

    {historyOpen && <div className="admin-dialog-backdrop" onMouseDown={() => setHistoryOpen(false)}><aside className="admin-card fixed bottom-0 right-0 top-0 w-full max-w-md overflow-y-auto rounded-none p-6" onMouseDown={event => event.stopPropagation()}><div className="flex items-center justify-between"><div><p className="admin-eyebrow">Revision history</p><h2 className="text-xl font-black">版本历史</h2></div><AdminButton variant="ghost" onClick={() => setHistoryOpen(false)}><X size={18} /></AdminButton></div><div className="mt-8 space-y-3">{revisions.map((revision, index) => <button key={revision.id} onClick={() => void restore(revision.id)} className="block w-full rounded-2xl border border-[var(--xh-admin-border)] admin-bg-surface-solid p-4 text-left transition hover:border-[var(--xh-admin-accent)]"><strong className="text-sm">版本 {revisions.length - index}</strong><p className="mt-1 text-xs text-[var(--xh-admin-subtle)]">{new Date(revision.createdAt).toLocaleString('zh-CN')}</p><span className="mt-3 inline-block text-xs font-black text-[var(--xh-admin-accent)]">恢复此版本</span></button>)}{!revisions.length && <p className="py-16 text-center text-sm text-[var(--xh-admin-subtle)]">保存修改后会产生历史版本</p>}</div></aside></div>}
    <MediaCropPicker open={imagePicker !== null} preset={imagePicker === 'cover' ? { title: '文章封面', width: 1200, height: 675, description: '调整取景位置，生成适合文章卡片的 16:9 图片' } : { title: '正文图片', width: 1400, height: 900, description: '可以裁剪后插入，也可以直接使用原图' }} onClose={() => setImagePicker(null)} onSelect={url => { if (imagePicker === 'cover') { set('cover', url); setMessage('封面图片已添加'); } else { insert(`\n![图片说明](${url})\n`); setMessage('图片已插入正文，可以把“图片说明”改成图片内容'); } setImagePicker(null); }} />
    <AlbumMediaPicker open={momentPicker} existingUrls={form.images} onClose={() => setMomentPicker(false)} onSelect={items => set('images', [...form.images, ...items.map(item => item.url)].slice(0, 30))} />
  </AdminPage>;
}
