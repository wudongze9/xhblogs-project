'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Edit3, Folder, FolderOpen, ImageIcon, Plus, Search, Trash2, UploadCloud, X } from 'lucide-react';
import type { MediaAsset, MediaFolder } from '@/lib/cms-types';
import { AdminButton, AdminCard, AdminInput, AdminNotice, AdminPage, AdminPagination, ConfirmDialog, PageHeader } from './AdminUI';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const PAGE_SIZE = 10;

export default function MediaLibrary() {
  const [items, setItems] = useState<MediaAsset[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [activeFolder, setActiveFolder] = useState<'all' | 'uncategorized' | string>('all');
  const [folderName, setFolderName] = useState('');
  const [editingFolder, setEditingFolder] = useState<MediaFolder | null>(null);
  const [deleteFolder, setDeleteFolder] = useState<MediaFolder | null>(null);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => { const response = await fetch('/api/admin/media'); if (response.ok) { const data = await response.json(); setItems(data.items || []); setFolders(data.folders || []); } }, []);
  useEffect(() => { void load(); }, [load]);

  async function upload(selectedFiles?: FileList | File[]) {
    if (!selectedFiles || uploading) return;
    const files = Array.from(selectedFiles);
    if (!files.length) return;

    const validFiles: File[] = [];
    const failures: string[] = [];
    for (const file of files) {
      if (!ALLOWED_TYPES.has(file.type)) failures.push(`${file.name}：格式不支持`);
      else if (file.size > MAX_FILE_SIZE) failures.push(`${file.name}：超过 10MB`);
      else validFiles.push(file);
    }
    if (!validFiles.length) {
      setMessage(`上传失败：${failures.join('；')}`);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setUploading(true);
    setUploadProgress({ current: 0, total: validFiles.length });
    let successCount = 0;
    try {
      for (const [index, file] of validFiles.entries()) {
        setUploadProgress({ current: index + 1, total: validFiles.length });
        setMessage(`正在上传 ${index + 1}/${validFiles.length}：${file.name}`);
        const form = new FormData();
        form.set('file', file);
        if (activeFolder !== 'all' && activeFolder !== 'uncategorized') form.set('folderId', activeFolder);
        try {
          const response = await fetch('/api/admin/media', { method: 'POST', body: form, signal: AbortSignal.timeout(60_000) });
          const contentType = response.headers.get('content-type') || '';
          const data = contentType.includes('application/json') ? await response.json() : { error: response.status === 413 ? '图片超过服务器上传限制' : `服务器返回异常（${response.status}）` };
          if (!response.ok) throw new Error(data.error || '上传失败');
          successCount += 1;
        } catch (error) {
          const reason = error instanceof Error && error.name === 'TimeoutError' ? '上传超时' : error instanceof Error ? error.message : '上传失败';
          failures.push(`${file.name}：${reason}`);
        }
      }
      if (successCount) {
        await load();
        setPage(1);
      }
      setMessage(failures.length
        ? `批量上传完成：成功 ${successCount} 张，失败 ${failures.length} 张。${failures.join('；')}`
        : `${successCount} 张图片全部上传成功`);
    } finally {
      setUploading(false);
      setUploadProgress({ current: 0, total: 0 });
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function remove() { if (!deleteTarget) return; const response = await fetch(`/api/admin/media/${deleteTarget.id}`, { method: 'DELETE' }); setMessage(response.ok ? '图片已移入回收站' : '删除失败'); setDeleteTarget(null); setSelected(null); if (response.ok) await load(); }
  async function copyPath(item: MediaAsset) { const fullUrl = new URL(item.url, window.location.origin).href; try { if (window.isSecureContext && navigator.clipboard?.writeText) await navigator.clipboard.writeText(fullUrl); else { const textarea = document.createElement('textarea'); textarea.value = fullUrl; textarea.style.position = 'fixed'; textarea.style.left = '-9999px'; document.body.appendChild(textarea); textarea.select(); if (!document.execCommand('copy')) throw new Error(); textarea.remove(); } setMessage(`完整路径已复制：${fullUrl}`); } catch { setMessage(`自动复制失败，请手动复制：${fullUrl}`); } }
  async function createFolder() { const name = folderName.trim(); if (!name) return; const response = await fetch('/api/admin/media/folders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); const data = await response.json(); setMessage(response.ok ? `文件夹“${name}”已创建` : data.error || '创建失败'); if (response.ok) { setFolderName(''); await load(); setActiveFolder(data.folder.id); setPage(1); } }
  async function renameFolder() { if (!editingFolder || !folderName.trim()) return; const response = await fetch(`/api/admin/media/folders/${editingFolder.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: folderName.trim() }) }); const data = await response.json(); setMessage(response.ok ? '文件夹已重命名' : data.error || '重命名失败'); if (response.ok) { setEditingFolder(null); setFolderName(''); await load(); } }
  async function removeFolder() { if (!deleteFolder) return; const response = await fetch(`/api/admin/media/folders/${deleteFolder.id}`, { method: 'DELETE' }); setMessage(response.ok ? '文件夹已删除，原有图片已移入未分类' : '文件夹删除失败'); if (response.ok) { if (activeFolder === deleteFolder.id) setActiveFolder('uncategorized'); await load(); } setDeleteFolder(null); }
  async function moveItem(item: MediaAsset, folderId: string) { const response = await fetch(`/api/admin/media/${item.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folderId: folderId || null }) }); setMessage(response.ok ? '图片已移动' : '移动失败'); if (response.ok) { setSelected(current => current?.id === item.id ? { ...current, folderId: folderId || null } : current); await load(); } }

  const uncategorizedCount = items.filter(item => !item.folderId).length;
  const shown = items.filter(item => (activeFolder === 'all' || (activeFolder === 'uncategorized' ? !item.folderId : item.folderId === activeFolder)) && item.originalName.toLowerCase().includes(query.toLowerCase()));
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedItems = shown.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  return <AdminPage className="admin-media-page">
    <PageHeader title="媒体库" description="使用虚拟文件夹整理、查找并复用博客图片" actions={<AdminButton variant="primary" busy={uploading} onClick={() => inputRef.current?.click()}><UploadCloud size={16} />{uploading ? `上传中 ${uploadProgress.current}/${uploadProgress.total}` : '上传图片'}</AdminButton>} />
    <input ref={inputRef} disabled={uploading} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={event => void upload(event.target.files || undefined)} />

    <div className="admin-media-workspace">
      <AdminCard className="admin-media-folders">
        <div className="admin-media-folder-head"><div><p className="admin-eyebrow">Media folders</p><h2>图片文件夹</h2></div><button type="button" onClick={() => { setEditingFolder(null); setFolderName(''); }} aria-label="新建文件夹"><Plus size={17} /></button></div>
        <div className="admin-media-folder-create"><AdminInput value={folderName} maxLength={80} onChange={event => setFolderName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void (editingFolder ? renameFolder() : createFolder()); } }} placeholder={editingFolder ? '输入新的文件夹名称' : '新文件夹名称'} /><AdminButton variant="primary" disabled={!folderName.trim()} onClick={() => void (editingFolder ? renameFolder() : createFolder())}>{editingFolder ? '保存' : '创建'}</AdminButton>{editingFolder && <AdminButton variant="ghost" onClick={() => { setEditingFolder(null); setFolderName(''); }}>取消</AdminButton>}</div>
        <nav className="admin-media-folder-list" aria-label="媒体文件夹"><button className={activeFolder === 'all' ? 'is-active' : ''} onClick={() => { setActiveFolder('all'); setPage(1); }}><FolderOpen size={16} /><span>全部图片</span><em>{items.length}</em></button><button className={activeFolder === 'uncategorized' ? 'is-active' : ''} onClick={() => { setActiveFolder('uncategorized'); setPage(1); }}><Folder size={16} /><span>未分类</span><em>{uncategorizedCount}</em></button>{folders.map(folder => <div key={folder.id} className={activeFolder === folder.id ? 'is-active' : ''}><button onClick={() => { setActiveFolder(folder.id); setPage(1); }}><Folder size={16} /><span>{folder.name}</span><em>{folder.itemCount}</em></button><span><button title="重命名" onClick={() => { setEditingFolder(folder); setFolderName(folder.name); }}><Edit3 size={13} /></button><button title="删除文件夹" onClick={() => setDeleteFolder(folder)}><Trash2 size={13} /></button></span></div>)}</nav>
        <p className="admin-media-folder-note">删除文件夹不会删除图片，图片会回到“未分类”。</p>
      </AdminCard>
      <div className="admin-media-main">
        <AdminCard className={`admin-media-upload flex cursor-pointer items-center gap-4 border-dashed transition ${dragging ? 'border-[var(--xh-admin-accent)] admin-bg-accent-soft' : ''}`} onClick={() => !uploading && inputRef.current?.click()} onDragEnter={event => { event.preventDefault(); if (!uploading) setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); void upload(event.dataTransfer.files); }}>
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl admin-bg-accent-soft text-[var(--xh-admin-accent)]"><UploadCloud size={28} /></span><div><h2 className="font-black">选择或拖拽多张图片上传</h2><p className="mt-2 text-xs text-[var(--xh-admin-subtle)]">上传到：{activeFolder === 'all' || activeFolder === 'uncategorized' ? '未分类' : folders.find(folder => folder.id === activeFolder)?.name || '未分类'} · 单张不超过 10MB</p></div>
        </AdminCard>
    {message && <div className="admin-media-message"><AdminNotice tone={message.startsWith('正在上传') ? 'info' : message.includes('失败') || message.includes('不支持') || message.includes('不能') || message.includes('超时') ? 'error' : 'success'}>{message}</AdminNotice></div>}
        <AdminCard className="admin-media-search p-2.5"><label className="admin-search-field"><Search size={16} /><AdminInput value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder={`在${activeFolder === 'all' ? '全部图片' : activeFolder === 'uncategorized' ? '未分类' : folders.find(folder => folder.id === activeFolder)?.name || '当前文件夹'}中搜索…`} /></label></AdminCard>

        <div className="admin-media-grid">{pagedItems.map(item => <AdminCard key={item.id} className="admin-media-item group overflow-hidden"><button type="button" className="block w-full" onClick={() => setSelected(item)}><img src={item.url} alt={item.originalName} className="admin-media-thumb w-full object-cover transition duration-300 group-hover:scale-[1.03]" /></button><div className="p-3"><p className="truncate text-xs font-black">{item.originalName}</p><p className="mt-1 text-[10px] text-[var(--xh-admin-subtle)]">{(item.size / 1024 / 1024).toFixed(2)} MB · {item.mimeType.replace('image/', '').toUpperCase()}</p><select className="admin-media-folder-select" value={item.folderId || ''} onChange={event => void moveItem(item, event.target.value)} aria-label={`移动 ${item.originalName} 到文件夹`}><option value="">未分类</option>{folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select><div className="mt-2 flex gap-1"><AdminButton variant="ghost" className="flex-1" onClick={() => void copyPath(item)}><Copy size={13} />复制路径</AdminButton><AdminButton variant="ghost" className="text-[var(--xh-admin-danger)]" onClick={() => setDeleteTarget(item)}><Trash2 size={13} /></AdminButton></div></div></AdminCard>)}</div>
        <AdminPagination page={currentPage} pageCount={pageCount} total={shown.length} onChange={setPage} />
        {!shown.length && <AdminCard className="mt-5 p-14 text-center"><ImageIcon className="mx-auto text-[var(--xh-admin-subtle)]" /><h2 className="mt-4 font-black">当前文件夹没有图片</h2></AdminCard>}
      </div>
    </div>

    {selected && <div className="admin-dialog-backdrop" onMouseDown={() => setSelected(null)}><AdminCard className="relative w-full max-w-3xl overflow-hidden p-4" onMouseDown={event => event.stopPropagation()}><button className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-xl bg-black/50 text-white" onClick={() => setSelected(null)}><X size={18} /></button><img src={selected.url} alt={selected.originalName} className="max-h-[65vh] w-full rounded-2xl object-contain bg-stone-100" /><div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><h2 className="truncate font-black">{selected.originalName}</h2><p className="mt-1 break-all text-xs text-[var(--xh-admin-subtle)]">{new URL(selected.url, window.location.origin).href}</p></div><AdminButton variant="primary" onClick={() => void copyPath(selected)}><Check size={15} />复制完整路径</AdminButton></div></AdminCard></div>}
    <ConfirmDialog open={Boolean(deleteTarget)} title="将图片移入回收站？" description={`“${deleteTarget?.originalName}”将不再显示在媒体库中。`} confirmLabel="移入回收站" danger onClose={() => setDeleteTarget(null)} onConfirm={() => void remove()} />
    <ConfirmDialog open={Boolean(deleteFolder)} title="删除这个文件夹？" description={`“${deleteFolder?.name}”中的图片不会被删除，将自动移入“未分类”。`} confirmLabel="删除文件夹" danger onClose={() => setDeleteFolder(null)} onConfirm={() => void removeFolder()} />
  </AdminPage>;
}
