'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, FolderOpen, ImagePlus, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import type { MediaAsset } from '@/lib/cms-types';
import { AdminButton, AdminCard, AdminField, AdminInput, AdminNotice, AdminPage, AdminTextarea, ConfirmDialog, PageHeader, StatusBadge } from './AdminUI';
import AlbumMediaPicker from './AlbumMediaPicker';

type ResourceType = 'albums' | 'friends' | 'projects';
type ResourceValue = string | number | string[] | Array<{ id: string; url: string; caption: string; sortOrder: number }> | null;
type ResourceItem = Record<string, ResourceValue>;
const labels = { albums: '相册', friends: '友链', projects: '项目' };
const empty: Record<ResourceType, ResourceItem> = { albums: { id: '', title: '', description: '', cover: '', date: '', sortOrder: 0, photos: [] }, friends: { id: '', name: '', url: '', description: '', avatar: '', themeColor: 'rgba(99, 102, 241, 0.5)', sortOrder: 0 }, projects: { id: '', name: '', description: '', icon: '🚀', githubUrl: '', tags: [], sortOrder: 0 } };
type PendingDelete = { id: string; permanent: boolean } | null;

function photosToText(photos: ResourceItem['photos']) { return Array.isArray(photos) ? photos.map(photo => typeof photo === 'object' && 'url' in photo ? `${photo.url}${photo.caption ? ` | ${photo.caption}` : ''}` : '').filter(Boolean).join('\n') : ''; }
function textToPhotos(value: string) { return value.split('\n').map(line => line.trim()).filter(Boolean).map((line, index) => { const [url, ...caption] = line.split('|'); return { id: '', url: url.trim(), caption: caption.join('|').trim(), sortOrder: index }; }); }

export default function ResourceManager() {
  const [type, setType] = useState<ResourceType>('albums');
  const [items, setItems] = useState<ResourceItem[]>([]);
  const [form, setForm] = useState<ResourceItem>({ ...empty.albums });
  const [photoText, setPhotoText] = useState('');
  const [message, setMessage] = useState('');
  const [trash, setTrash] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [albumPickerOpen, setAlbumPickerOpen] = useState(false);

  const load = useCallback(async () => { const response = await fetch(`/api/admin/resources/${type}${trash ? '?trash=true' : ''}`); if (response.ok) setItems((await response.json()).items); }, [type, trash]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  useEffect(() => {
    if (!editorOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !saving) setEditorOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKeyDown); };
  }, [editorOpen, saving]);
  function selectType(value: ResourceType) { setType(value); setForm({ ...empty[value] }); setPhotoText(''); setMessage(''); setAlbumPickerOpen(false); setEditorOpen(false); }
  function toggleTrash() { setTrash(value => !value); setForm({ ...empty[type] }); setPhotoText(''); setMessage(''); setEditorOpen(false); }
  function setField(key: string, value: ResourceValue) { setForm(current => ({ ...current, [key]: value })); }
  function edit(item: ResourceItem) { setForm(item); setPhotoText(type === 'albums' ? photosToText(item.photos) : ''); setMessage(''); setEditorOpen(true); }
  function resetForm() { setForm({ ...empty[type] }); setPhotoText(''); }
  function create() { resetForm(); setMessage(''); setEditorOpen(true); }
  function addAlbumMedia(media: MediaAsset[]) { if (!media.length) return; const existing = textToPhotos(photoText); const urls = new Set(existing.map(photo => photo.url)); const added = media.filter(item => !urls.has(item.url)).map(item => `${item.url} | ${item.originalName.replace(/\.[^.]+$/, '')}`); setPhotoText([photoText.trim(), ...added].filter(Boolean).join('\n')); if (!(typeof form.cover === 'string' && form.cover) && media[0]) setField('cover', media[0].url); setMessage(`已从媒体库加入 ${added.length} 张照片`); }

  async function save() { setSaving(true); const payload = type === 'albums' ? { ...form, photos: textToPhotos(photoText) } : form; try { const response = await fetch(`/api/admin/resources/${type}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); const data = await response.json(); setMessage(response.ok ? `${labels[type]}保存成功` : data.error || '保存失败'); if (response.ok) { resetForm(); setEditorOpen(false); await load(); } } catch { setMessage('网络异常，保存失败'); } finally { setSaving(false); } }
  async function restore(id: string) { const response = await fetch(`/api/admin/resources/${type}/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'restore' }) }); setMessage(response.ok ? '内容已恢复' : '恢复失败'); if (response.ok) await load(); }
  async function remove() { if (!pendingDelete) return; const response = await fetch(`/api/admin/resources/${type}/${pendingDelete.id}${pendingDelete.permanent ? '?permanent=true' : ''}`, { method: 'DELETE' }); setMessage(response.ok ? pendingDelete.permanent ? '已永久删除' : '已移入回收站' : '删除失败'); setPendingDelete(null); if (response.ok) await load(); }

  const stringValue = (key: string) => typeof form[key] === 'string' ? form[key] as string : '';
  return <AdminPage>
    <PageHeader title="相册 / 友链 / 项目" description="使用结构化表单管理公开页面资源" actions={<AdminButton variant={trash ? 'primary' : 'secondary'} onClick={toggleTrash}><Trash2 size={15} />{trash ? '返回内容' : '回收站'}</AdminButton>} />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{(Object.keys(labels) as ResourceType[]).map(value => <AdminButton key={value} variant={type === value ? 'primary' : 'secondary'} onClick={() => selectType(value)}>{labels[value]}</AdminButton>)}</div>{!trash && <AdminButton variant="primary" onClick={create}><Plus size={15} />新增{labels[type]}</AdminButton>}</div>
    {message && <div className="mb-4"><AdminNotice tone={message.includes('失败') ? 'error' : 'success'}>{message}</AdminNotice></div>}
    <div className="admin-resource-grid is-list-only">
      <AdminCard className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--xh-admin-border)] p-5"><div><h2 className="font-black">已有{labels[type]}</h2><p className="mt-1 text-xs text-[var(--xh-admin-subtle)]">共 {items.length} 项</p></div>{trash && <StatusBadge tone="danger">回收站</StatusBadge>}</div>
        <div className="divide-y divide-[var(--xh-admin-border)]">{items.map(item => <article key={String(item.id)} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"><div className="grid h-16 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl admin-bg-muted">{type === 'albums' && typeof item.cover === 'string' && item.cover ? <img src={item.cover} alt="" className="h-full w-full object-cover" /> : <FolderOpen className="text-[var(--xh-admin-accent)]" />}</div><div className="min-w-0 flex-1"><h3 className="truncate font-black">{String(item.title || item.name || '未命名')}</h3><p className="mt-1 truncate text-xs text-[var(--xh-admin-subtle)]">{String(item.description || item.id)}</p></div><div className="flex gap-1">{trash ? <><AdminButton variant="ghost" onClick={() => void restore(String(item.id))}><RotateCcw size={14} />恢复</AdminButton><AdminButton variant="ghost" className="text-[var(--xh-admin-danger)]" onClick={() => setPendingDelete({ id: String(item.id), permanent: true })}><Trash2 size={14} />永久删除</AdminButton></> : <><AdminButton variant="ghost" onClick={() => edit(item)}><Edit3 size={14} />编辑</AdminButton><AdminButton variant="ghost" className="text-[var(--xh-admin-danger)]" onClick={() => setPendingDelete({ id: String(item.id), permanent: false })}><Trash2 size={14} />删除</AdminButton></>}</div></article>)}{!items.length && <p className="p-14 text-center text-sm text-[var(--xh-admin-subtle)]">暂无{labels[type]}</p>}</div>
      </AdminCard>
    </div>
    {editorOpen && !trash && <div className="admin-dialog-backdrop admin-resource-modal-backdrop" role="presentation" onMouseDown={() => !saving && setEditorOpen(false)}>
      <section className={`admin-resource-modal ${type === 'albums' ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="resource-editor-title" onMouseDown={event => event.stopPropagation()}>
        <header className="admin-resource-modal-header"><div><p className="admin-eyebrow">Structured editor</p><h2 id="resource-editor-title">{form.id ? '编辑' : '新增'}{labels[type]}</h2><p>按照示例填写，保存后会立即同步到公开页面。</p></div><button type="button" onClick={() => setEditorOpen(false)} disabled={saving} aria-label="关闭编辑器"><X size={20} /></button></header>
        <div className="admin-resource-modal-body">
          {message.includes('失败') && <AdminNotice tone="error">{message}</AdminNotice>}
          <div className="admin-resource-form-grid">
            <AdminField label="唯一 ID" hint="公开资源的唯一标识，只能使用字母、数字、- 和 _"><AdminInput autoFocus value={stringValue('id')} placeholder={type === 'albums' ? '例如：campus-life' : type === 'friends' ? '例如：friend-name' : '例如：my-ai-project'} onChange={event => setField('id', event.target.value)} /></AdminField>
            <AdminField label={type === 'albums' ? '相册标题' : type === 'friends' ? '网站名称' : '项目名称'}><AdminInput value={stringValue(type === 'albums' ? 'title' : 'name')} placeholder={type === 'albums' ? '例如：大学生活' : type === 'friends' ? '例如：星海小站' : '例如：个人博客管理系统'} onChange={event => setField(type === 'albums' ? 'title' : 'name', event.target.value)} /></AdminField>
            <AdminField label="描述" className="admin-resource-span-full" hint={type === 'albums' ? '简要说明这一组照片记录的主题' : type === 'friends' ? '介绍对方网站的内容或特色' : '概括项目解决的问题、技术方案或主要功能'}><AdminTextarea rows={3} value={stringValue('description')} placeholder={type === 'albums' ? '例如：记录校园、课堂与朋友们的日常瞬间。' : type === 'friends' ? '例如：分享编程、摄影与生活随笔的个人博客。' : '例如：基于 Next.js 和 SQLite 构建的可编辑个人博客系统。'} onChange={event => setField('description', event.target.value)} /></AdminField>
            {type === 'albums' && <><AdminField label="封面地址" hint="封面为空时，第一张媒体库照片会自动成为封面"><AdminInput value={stringValue('cover')} placeholder="例如：https://example.com/cover.jpg 或 /media/图片ID" onChange={event => setField('cover', event.target.value)} /></AdminField><AdminField label="日期" hint="用于相册卡片展示"><AdminInput value={stringValue('date')} placeholder="例如：2026.08" onChange={event => setField('date', event.target.value)} /></AdminField><div className="admin-resource-span-full admin-album-photo-actions"><div><strong>相册照片</strong><small>推荐从媒体库多选，也可以在下方继续手动编辑。</small></div><AdminButton type="button" variant="primary" onClick={() => setAlbumPickerOpen(true)}><ImagePlus size={15} />从媒体库选择照片</AdminButton></div>{textToPhotos(photoText).length > 0 && <div className="admin-resource-span-full admin-album-selected-photos">{textToPhotos(photoText).map((photo, index) => <article key={`${photo.url}-${index}`}><img src={photo.url} alt={photo.caption || `相册照片 ${index + 1}`} /><span><strong>{photo.caption || `照片 ${index + 1}`}</strong><small>{photo.url}</small></span><button type="button" aria-label="移除照片" onClick={() => setPhotoText(textToPhotos(photoText).filter((_, itemIndex) => itemIndex !== index).map(item => `${item.url}${item.caption ? ` | ${item.caption}` : ''}`).join('\n'))}><X size={14} /></button></article>)}</div>}<AdminField className="admin-resource-span-full" label="图片地址与说明（高级编辑）" hint="每行一张：图片地址 | 照片说明；可以修改说明或调整行顺序"><AdminTextarea rows={5} value={photoText} placeholder={'例如：\n/media/图片ID | 校园林荫道\nhttps://example.com/photo-2.jpg | 毕业合影'} onChange={event => setPhotoText(event.target.value)} /></AdminField></>}
            {type === 'friends' && <><AdminField label="网站地址" hint="点击友链时访问的地址"><AdminInput value={stringValue('url')} placeholder="例如：https://example.com" onChange={event => setField('url', event.target.value)} /></AdminField><AdminField label="头像地址" hint="可以使用媒体库路径或互联网图片"><AdminInput value={stringValue('avatar')} placeholder="例如：/media/图片ID" onChange={event => setField('avatar', event.target.value)} /></AdminField><AdminField label="主题色" hint="支持 HEX、RGB 或 RGBA"><AdminInput value={stringValue('themeColor')} placeholder="例如：#d97706 或 rgba(217,119,6,.5)" onChange={event => setField('themeColor', event.target.value)} /></AdminField></>}
            {type === 'projects' && <><AdminField label="GitHub / 项目地址" hint="项目详情或源码仓库链接"><AdminInput value={stringValue('githubUrl')} placeholder="例如：https://github.com/username/project" onChange={event => setField('githubUrl', event.target.value)} /></AdminField><AdminField label="图标" hint="可以输入一个 Emoji"><AdminInput value={stringValue('icon')} placeholder="例如：🚀、🤖 或 💻" onChange={event => setField('icon', event.target.value)} /></AdminField><AdminField className="admin-resource-span-full" label="标签" hint="使用英文逗号分隔多个标签"><AdminInput value={Array.isArray(form.tags) ? (form.tags as string[]).join(', ') : ''} placeholder="例如：Next.js, TypeScript, SQLite, AI" onChange={event => setField('tags', event.target.value.split(',').map(value => value.trim()).filter(Boolean))} /></AdminField></>}
            <AdminField label="排序" hint="数字越小越靠前，通常从 0 开始"><AdminInput type="number" value={typeof form.sortOrder === 'number' ? form.sortOrder : 0} placeholder="例如：0" onChange={event => setField('sortOrder', Number(event.target.value))} /></AdminField>
          </div>
        </div>
        <footer className="admin-resource-modal-footer"><p>带有示例的内容只是填写提示，不会自动保存。</p><div><AdminButton type="button" onClick={() => setEditorOpen(false)} disabled={saving}>取消</AdminButton><AdminButton type="button" variant="primary" busy={saving} onClick={() => void save()}><Save size={15} />保存{labels[type]}</AdminButton></div></footer>
      </section>
    </div>}
    <AlbumMediaPicker open={albumPickerOpen} existingUrls={textToPhotos(photoText).map(photo => photo.url)} onClose={() => setAlbumPickerOpen(false)} onSelect={addAlbumMedia} />
    <ConfirmDialog open={Boolean(pendingDelete)} title={pendingDelete?.permanent ? '永久删除？' : '移入回收站？'} description={pendingDelete?.permanent ? '永久删除后无法恢复，请确认操作。' : '内容可在回收站中恢复。'} confirmLabel={pendingDelete?.permanent ? '永久删除' : '移入回收站'} danger onClose={() => setPendingDelete(null)} onConfirm={() => void remove()} />
  </AdminPage>;
}
