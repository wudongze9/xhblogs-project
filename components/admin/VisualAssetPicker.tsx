'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Crop, ImagePlus, Search, Trash2, UploadCloud, X } from 'lucide-react';
import type { MediaAsset, MediaFolder } from '@/lib/cms-types';
import { AdminButton, AdminInput } from './AdminUI';

export type CropPreset = { title: string; width: number; height: number; description: string };

export function MediaCropPicker({ open, preset, onClose, onSelect }: { open: boolean; preset: CropPreset; onClose: () => void; onSelect: (url: string) => void }) {
  const [items, setItems] = useState<MediaAsset[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [folder, setFolder] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const uploadInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    void fetch('/api/admin/media').then(response => response.ok ? response.json() : Promise.reject()).then(data => { setItems(data.items || []); setFolders(data.folders || []); }).catch(() => setMessage('媒体库读取失败'));
  }, [open]);

  const shown = useMemo(() => items.filter(item => (folder === 'all' || (folder === 'uncategorized' ? !item.folderId : item.folderId === folder)) && item.originalName.toLowerCase().includes(query.toLowerCase())), [items, query, folder]);
  const pageCount = Math.max(1, Math.ceil(shown.length / 12));
  const currentPage = Math.min(page, pageCount);
  const paged = shown.slice((currentPage - 1) * 12, currentPage * 12);

  if (!open) return null;

  function choose(item: MediaAsset) { setSelected(item); setPosition({ x: 50, y: 50 }); setMessage(''); }
  function close() { if (busy) return; setSelected(null); setQuery(''); setFolder('all'); setPage(1); setMessage(''); onClose(); }

  async function cropAndSelect() {
    if (!selected || busy) return;
    setBusy(true); setMessage('正在生成裁剪图片…');
    try {
      const image = await loadImage(new URL(selected.url, window.location.origin).href);
      const canvas = document.createElement('canvas');
      canvas.width = preset.width; canvas.height = preset.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('浏览器不支持图片裁剪');
      const sourceAspect = image.naturalWidth / image.naturalHeight;
      const targetAspect = preset.width / preset.height;
      let cropWidth = image.naturalWidth;
      let cropHeight = image.naturalHeight;
      if (sourceAspect > targetAspect) cropWidth = cropHeight * targetAspect;
      else cropHeight = cropWidth / targetAspect;
      const sourceX = (image.naturalWidth - cropWidth) * (position.x / 100);
      const sourceY = (image.naturalHeight - cropHeight) * (position.y / 100);
      context.drawImage(image, sourceX, sourceY, cropWidth, cropHeight, 0, 0, preset.width, preset.height);
      const blob = await canvasToBlob(canvas);
      const form = new FormData();
      const stem = selected.originalName.replace(/\.[^.]+$/, '').slice(0, 180) || 'image';
      form.set('file', new File([blob], `${stem}-crop-${Date.now()}.webp`, { type: 'image/webp' }));
      if (selected.folderId) form.set('folderId', selected.folderId);
      const response = await fetch('/api/admin/media', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok || !data.item?.url) throw new Error(data.error || '裁剪图片上传失败');
      setSelected(null); setMessage(''); setPosition({ x: 50, y: 50 });
      onSelect(data.item.url);
    } catch (error) { setMessage(error instanceof Error ? error.message : '裁剪失败'); }
    finally { setBusy(false); }
  }

  async function uploadImage(files: FileList | null) {
    const file = files?.[0];
    if (!file || busy) return;
    setBusy(true); setMessage('正在上传图片…');
    try {
      const form = new FormData();
      form.set('file', file);
      if (folder !== 'all' && folder !== 'uncategorized') form.set('folderId', folder);
      const response = await fetch('/api/admin/media', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok || !data.item?.url) throw new Error(data.error || '图片上传失败');
      setItems(current => [data.item, ...current]);
      setMessage('上传完成，现在可以直接使用或裁剪');
      choose(data.item);
    } catch (error) { setMessage(error instanceof Error ? error.message : '图片上传失败'); }
    finally { setBusy(false); if (uploadInput.current) uploadInput.current.value = ''; }
  }

  return <div className="admin-dialog-backdrop" onMouseDown={close}>
    <section className="admin-asset-picker admin-card" onMouseDown={event => event.stopPropagation()}>
      <header className="admin-asset-picker-header"><div><p className="admin-eyebrow">Media picker</p><h2>{selected ? `裁剪为${preset.title}` : '添加图片'}</h2><p>{selected ? preset.description : '可以直接上传新图片，也可以从已有媒体库中选择'}</p></div><button type="button" onClick={close} aria-label="关闭"><X /></button></header>
      {selected ? <div className="admin-crop-workspace">
        <div className="admin-crop-preview" style={{ aspectRatio: `${preset.width}/${preset.height}` }}><img src={selected.url} alt={selected.originalName} style={{ objectPosition: `${position.x}% ${position.y}%` }} /><span>{preset.width} × {preset.height}</span></div>
        <div className="admin-crop-controls">
          <label><span>横向取景</span><input type="range" min="0" max="100" value={position.x} onChange={event => setPosition(current => ({ ...current, x: Number(event.target.value) }))} /></label>
          <label><span>纵向取景</span><input type="range" min="0" max="100" value={position.y} onChange={event => setPosition(current => ({ ...current, y: Number(event.target.value) }))} /></label>
        </div>
        {message && <p className={message.includes('失败') ? 'admin-asset-error' : 'admin-asset-message'}>{message}</p>}
        <div className="admin-asset-actions"><AdminButton onClick={() => setSelected(null)}>重新选择</AdminButton><AdminButton onClick={() => { const url = selected.url; setSelected(null); onSelect(url); }}>使用原图</AdminButton><AdminButton variant="primary" busy={busy} onClick={() => void cropAndSelect()}><Crop size={15} />裁剪并使用</AdminButton></div>
      </div> : <>
        <div className="admin-asset-filter"><select value={folder} onChange={event => { setFolder(event.target.value); setPage(1); }} aria-label="选择媒体文件夹"><option value="all">全部图片</option><option value="uncategorized">未分类</option>{folders.map(item => <option key={item.id} value={item.id}>{item.name}（{item.itemCount}）</option>)}</select><label className="admin-search-field"><Search size={16} /><AdminInput value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="搜索媒体库文件…" /></label><input ref={uploadInput} className="sr-only" type="file" accept="image/*" onChange={event => void uploadImage(event.target.files)} /><AdminButton type="button" variant="primary" busy={busy} onClick={() => uploadInput.current?.click()}><UploadCloud size={15} />上传新图片</AdminButton></div>
        {message && <p className={message.includes('失败') ? 'admin-asset-error' : 'admin-asset-message'}>{message}</p>}
        <div className="admin-asset-grid">{paged.map(item => <button type="button" key={item.id} onClick={() => choose(item)}><img src={item.url} alt={item.originalName} /><span>{item.originalName}</span></button>)}</div>
        {!paged.length && <div className="admin-asset-empty"><ImagePlus /><strong>媒体库中没有匹配图片</strong></div>}
        {pageCount > 1 && <footer className="admin-asset-pagination"><span>第 {currentPage}/{pageCount} 页 · 共 {shown.length} 张</span><div><AdminButton disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={14} />上一页</AdminButton><AdminButton disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>下一页<ChevronRight size={14} /></AdminButton></div></footer>}
      </>}
    </section>
  </div>;
}

export function VisualImageField({ label, value, aspect = '16/9', onChange, onBrowse }: { label: string; value: string; aspect?: string; onChange: (value: string) => void; onBrowse: () => void }) {
  return <div className="admin-visual-field"><div className="admin-visual-field-head"><strong>{label}</strong><AdminButton type="button" onClick={onBrowse}><ImagePlus size={14} />媒体库选择/裁剪</AdminButton></div><div className="admin-visual-preview" style={{ aspectRatio: aspect }}>{value ? <img src={value} alt="" /> : <span>暂未选择图片</span>}</div><AdminInput value={value} onChange={event => onChange(event.target.value)} placeholder="也可以手动输入图片地址" /></div>;
}

export function BackgroundImageEditor({ values, onChange, onPick, title = '背景图片', description = '两个主题会按顺序轮播', addLabel = '添加背景', firstLabel = '背景 1', removableMinimum = 0 }: { values: string[]; onChange: (values: string[]) => void; onPick: (index: number) => void; title?: string; description?: string; addLabel?: string; firstLabel?: string; removableMinimum?: number }) {
  return <div className="admin-background-editor"><div className="admin-visual-field-head"><div><strong>{title}</strong><small>{description}</small></div><AdminButton type="button" disabled={values.length >= 20} onClick={() => onPick(values.length)}><ImagePlus size={14} />{addLabel}</AdminButton></div><div className="admin-background-list">{values.map((value, index) => <article key={`${value}-${index}`}><div className="admin-background-thumb"><img src={value} alt="" /><span>{index === 0 ? firstLabel : `轮播 ${index + 1}`}</span></div><AdminInput value={value} onChange={event => onChange(values.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /><div><AdminButton type="button" variant="ghost" onClick={() => onPick(index)}><Crop size={14} />选择/裁剪</AdminButton><AdminButton type="button" variant="ghost" disabled={values.length <= removableMinimum} className="text-[var(--xh-admin-danger)]" onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} />移除</AdminButton></div></article>)}</div></div>;
}

export function ColorPaletteEditor({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  function update(index: number, value: string) { onChange(values.map((item, itemIndex) => itemIndex === index ? value : item)); }
  return <div className="admin-color-editor"><div className="admin-visual-field-head"><div><strong>主题颜色</strong><small>点击色块打开取色器，也可以直接输入色号</small></div><AdminButton type="button" disabled={values.length >= 8} onClick={() => onChange([...values, '#f59e0b'])}>添加颜色</AdminButton></div><div className="admin-gradient-preview" style={{ background: `linear-gradient(120deg, ${values.join(',')})` }} /><div className="admin-color-list">{values.map((value, index) => <label key={index}><input type="color" value={normalizeColor(value)} onChange={event => update(index, event.target.value)} /><AdminInput value={value} onChange={event => update(index, event.target.value)} /><button type="button" disabled={values.length <= 2} onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))} aria-label="删除颜色"><Trash2 size={14} /></button></label>)}</div></div>;
}

function normalizeColor(value: string) { return /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'; }
function loadImage(url: string) { return new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.crossOrigin = 'anonymous'; image.onload = () => resolve(image); image.onerror = () => reject(new Error('图片读取失败，请重新选择')); image.src = url; }); }
function canvasToBlob(canvas: HTMLCanvasElement) { return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片裁剪失败')), 'image/webp', .9)); }
