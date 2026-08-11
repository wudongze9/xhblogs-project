'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, FolderOpen, ImagePlus, Search, X } from 'lucide-react';
import type { MediaAsset, MediaFolder } from '@/lib/cms-types';
import { AdminButton, AdminInput } from './AdminUI';

const PAGE_SIZE = 12;

export default function AlbumMediaPicker({ open, existingUrls, onClose, onSelect }: { open: boolean; existingUrls: string[]; onClose: () => void; onSelect: (items: MediaAsset[]) => void }) {
  const [items, setItems] = useState<MediaAsset[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [folder, setFolder] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    void fetch('/api/admin/media').then(response => response.ok ? response.json() : Promise.reject()).then(data => {
      setSelected(new Set()); setPage(1); setMessage('');
      setItems(data.items || []); setFolders(data.folders || []);
    }).catch(() => setMessage('媒体库读取失败，请稍后重试'));
  }, [open]);

  const shown = useMemo(() => items.filter(item => (folder === 'all' || (folder === 'uncategorized' ? !item.folderId : item.folderId === folder)) && item.originalName.toLowerCase().includes(query.toLowerCase())), [items, folder, query]);
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const paged = shown.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  if (!open) return null;

  function toggle(id: string) { setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }
  function confirm() { onSelect(items.filter(item => selected.has(item.id) && !existingUrls.includes(item.url))); onClose(); }

  return <div className="admin-dialog-backdrop admin-album-picker-backdrop" role="presentation" onMouseDown={onClose}>
    <section className="admin-card admin-album-picker" role="dialog" aria-modal="true" aria-labelledby="album-media-picker-title" onMouseDown={event => event.stopPropagation()}>
      <header className="admin-asset-picker-header"><div><p className="admin-eyebrow">Album media picker</p><h2 id="album-media-picker-title">从媒体库选择相册照片</h2><p>可以跨文件夹选择多张图片，已在相册中的图片会自动跳过。</p></div><button type="button" onClick={onClose} aria-label="关闭"><X /></button></header>
      <div className="admin-asset-filter"><select value={folder} onChange={event => { setFolder(event.target.value); setPage(1); }}><option value="all">全部图片</option><option value="uncategorized">未分类</option>{folders.map(item => <option key={item.id} value={item.id}>{item.name}（{item.itemCount}）</option>)}</select><label className="admin-search-field"><Search size={16} /><AdminInput value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="搜索图片文件名…" /></label></div>
      {message ? <div className="admin-asset-empty"><ImagePlus /><strong>{message}</strong></div> : <div className="admin-album-picker-grid">{paged.map(item => { const checked = selected.has(item.id); const alreadyAdded = existingUrls.includes(item.url); return <button type="button" key={item.id} disabled={alreadyAdded} className={`${checked ? 'is-selected' : ''} ${alreadyAdded ? 'is-added' : ''}`} onClick={() => toggle(item.id)}><span className="admin-album-picker-image"><img src={item.url} alt={item.originalName} />{checked && <i><Check size={16} /></i>}{alreadyAdded && <em>已添加</em>}</span><strong>{item.originalName}</strong></button>; })}</div>}
      {!message && !paged.length && <div className="admin-asset-empty"><FolderOpen /><strong>当前文件夹没有匹配图片</strong></div>}
      <footer className="admin-album-picker-footer"><div><span>已选择 {selected.size} 张</span>{pageCount > 1 && <span>第 {currentPage} / {pageCount} 页</span>}</div><div>{pageCount > 1 && <><AdminButton disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={14} />上一页</AdminButton><AdminButton disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>下一页<ChevronRight size={14} /></AdminButton></>}<AdminButton onClick={onClose}>取消</AdminButton><AdminButton variant="primary" disabled={!selected.size} onClick={confirm}><Check size={15} />添加到相册</AdminButton></div></footer>
    </section>
  </div>;
}
