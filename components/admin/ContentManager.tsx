'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Edit3, FilePlus2, FileText, Search, Trash2, Undo2 } from 'lucide-react';
import type { ContentEntry, ContentKind } from '@/lib/cms-types';
import { AdminButton, AdminCard, AdminInput, AdminNotice, AdminPage, AdminPagination, AdminSelect, ConfirmDialog, PageHeader, StatusBadge } from './AdminUI';

const names: Record<ContentKind, string> = { post: '文章', chatter: '杂谈', moment: '说说', about: '关于我' };
type PendingAction = { id: string; mode: 'trash' | 'restore' | 'delete'; title: string } | null;
const PAGE_SIZE = 4;

export default function ContentManager() {
  const [items, setItems] = useState<ContentEntry[]>([]);
  const [trashItems, setTrashItems] = useState<ContentEntry[]>([]);
  const [kind, setKind] = useState<'all' | ContentKind>('all');
  const [trash, setTrash] = useState(false);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const duplicateSequence = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (kind !== 'all') params.set('kind', kind);
    const [regular, deleted] = await Promise.all([
      fetch(`/api/admin/content?${params}`),
      fetch(`/api/admin/content?${new URLSearchParams({ ...(kind !== 'all' ? { kind } : {}), trash: 'true' })}`),
    ]);
    if (regular.ok) setItems((await regular.json()).items);
    if (deleted.ok) setTrashItems((await deleted.json()).items);
    setLoading(false);
  }, [kind]);

  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);

  async function runAction(target: NonNullable<PendingAction>) {
    const response = await fetch(`/api/admin/content/${target.id}${target.mode === 'delete' ? '?permanent=true' : ''}`, {
      method: target.mode === 'restore' ? 'PATCH' : 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: target.mode === 'restore' ? JSON.stringify({ action: 'restore' }) : undefined,
    });
    setMessage(response.ok ? target.mode === 'restore' ? '内容已恢复' : target.mode === 'delete' ? '内容已永久删除' : '内容已移入回收站' : '操作失败，请稍后重试');
    setPendingAction(null);
    if (response.ok) await load();
  }

  async function duplicate(item: ContentEntry) {
    duplicateSequence.current += 1;
    const stamp = `${item.id.slice(0, 6)}-${duplicateSequence.current}`;
    const response = await fetch('/api/admin/content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...item, id: undefined, slug: `${item.slug}-copy-${stamp}`, title: `${item.title}（副本）`, status: 'draft', date: new Date().toISOString() }) });
    setMessage(response.ok ? '已复制为草稿' : '复制失败');
    if (response.ok) await load();
  }

  const source = trash ? trashItems : items;
  const shown = useMemo(() => source.filter(item => `${item.title} ${item.slug}`.toLowerCase().includes(query.toLowerCase())), [source, query]);
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedItems = shown.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const published = items.filter(item => item.status === 'published').length;
  const drafts = items.length - published;

  return <AdminPage>
    <PageHeader title="内容管理" description="整理文章、杂谈、说说和关于页面" actions={<Link href="/admin/content/new"><AdminButton variant="primary"><FilePlus2 size={16} />新建内容</AdminButton></Link>} />

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[['全部内容', items.length, '最近收录'], ['已发布', published, '公开可见'], ['草稿', drafts, '等待完成'], ['回收站', trashItems.length, '可恢复内容']].map(([label, value, hint]) => <AdminCard key={String(label)} className="p-5"><p className="text-xs font-bold text-[var(--xh-admin-subtle)]">{label}</p><div className="mt-2 flex items-end justify-between"><strong className={`text-3xl ${label === '回收站' ? 'text-[var(--xh-admin-danger)]' : 'text-[var(--xh-admin-accent)]'}`}>{value}</strong><span className="text-[10px] text-[var(--xh-admin-subtle)]">{hint}</span></div></AdminCard>)}
    </div>

    <AdminCard className="admin-filter-toolbar mt-5 p-3">
      <label className="admin-search-field"><Search size={16} /><AdminInput value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="搜索标题或 slug…" /></label>
      <AdminSelect value={kind} onChange={event => { setKind(event.target.value as 'all' | ContentKind); setPage(1); }} className="admin-filter-select"><option value="all">全部类型</option>{Object.entries(names).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</AdminSelect>
      <AdminButton variant={trash ? 'primary' : 'secondary'} onClick={() => { setTrash(value => !value); setPage(1); }}><Trash2 size={15} />{trash ? '返回内容' : '回收站'}</AdminButton>
    </AdminCard>

    {message && <div className="mt-4"><AdminNotice tone={message.includes('失败') ? 'error' : 'success'}>{message}</AdminNotice></div>}

    <AdminCard className="mt-5 overflow-hidden">
      {loading ? <div className="grid gap-3 p-5">{[1,2,3,4].map(item => <div key={item} className="h-24 animate-pulse rounded-2xl admin-bg-muted" />)}</div> : pagedItems.map(item => <article key={item.id} className="group flex flex-col gap-4 border-b border-[var(--xh-admin-border)] p-4 last:border-0 md:flex-row md:items-center">
        <div className="h-20 w-full shrink-0 overflow-hidden rounded-2xl admin-bg-muted md:w-24">{item.cover ? <img src={item.cover} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xl font-black text-[var(--xh-admin-accent)]">{names[item.kind].slice(0, 1)}</div>}</div>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><StatusBadge tone="accent">{names[item.kind]}</StatusBadge><StatusBadge tone={item.status === 'published' ? 'success' : 'warning'}>{item.status === 'published' ? '已发布' : '草稿'}</StatusBadge></div><h2 className="mt-2 truncate text-base font-black">{item.title || '（无标题）'}</h2><p className="mt-1 truncate text-xs text-[var(--xh-admin-subtle)]">/{item.slug} · {new Date(item.updatedAt || item.date).toLocaleString('zh-CN')}</p></div>
        <div className="flex flex-wrap gap-1 md:justify-end">{trash ? <><AdminButton variant="ghost" onClick={() => setPendingAction({ id: item.id, mode: 'restore', title: item.title })}><Undo2 size={14} />恢复</AdminButton><AdminButton variant="ghost" className="text-[var(--xh-admin-danger)]" onClick={() => setPendingAction({ id: item.id, mode: 'delete', title: item.title })}><Trash2 size={14} />永久删除</AdminButton></> : <><Link href={`/admin/content/${item.id}`}><AdminButton variant="ghost"><Edit3 size={14} />编辑</AdminButton></Link><AdminButton variant="ghost" onClick={() => void duplicate(item)}><Copy size={14} />复制</AdminButton><AdminButton variant="ghost" className="text-[var(--xh-admin-danger)]" onClick={() => setPendingAction({ id: item.id, mode: 'trash', title: item.title })}><Trash2 size={14} />删除</AdminButton></>}</div>
      </article>)}
      {!loading && shown.length === 0 && <div className="p-14 text-center"><FileText className="mx-auto text-[var(--xh-admin-subtle)]" /><h2 className="mt-4 font-black">{trash ? '回收站为空' : '暂无匹配内容'}</h2><p className="mt-2 text-xs text-[var(--xh-admin-subtle)]">尝试调整筛选条件，或者新建一条内容。</p></div>}
    </AdminCard>
    {!loading && <AdminPagination page={currentPage} pageCount={pageCount} total={shown.length} onChange={setPage} />}

    <ConfirmDialog open={Boolean(pendingAction)} title={pendingAction?.mode === 'delete' ? '永久删除内容？' : pendingAction?.mode === 'restore' ? '恢复这条内容？' : '移入回收站？'} description={pendingAction?.mode === 'delete' ? `“${pendingAction?.title}”永久删除后无法恢复。` : `即将处理“${pendingAction?.title}”。`} confirmLabel={pendingAction?.mode === 'delete' ? '永久删除' : pendingAction?.mode === 'restore' ? '确认恢复' : '移入回收站'} danger={pendingAction?.mode !== 'restore'} onClose={() => setPendingAction(null)} onConfirm={() => pendingAction && void runAction(pendingAction)} />
  </AdminPage>;
}
