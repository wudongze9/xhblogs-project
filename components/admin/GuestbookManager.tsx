'use client';

import { Check, CheckSquare2, Clock3, CornerUpLeft, ExternalLink, MessageCircle, MessageSquareHeart, Send, ShieldOff, Square, Trash2, UserCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { GuestbookMessage, GuestbookStatus, SiteComment } from '@/lib/cms-types';
import { AdminButton, AdminCard, AdminNotice, AdminPage, AdminPagination, AdminTextarea, PageHeader, StatusBadge } from './AdminUI';

type Result<T> = { items: T[]; total: number; page: number; pageCount: number };
type Source = 'comments' | 'guestbook';
type ModerationAction = 'approved' | 'rejected' | 'delete' | 'trust' | 'block' | 'neutral';
const statuses: { value: GuestbookStatus; label: string }[] = [{ value: 'pending', label: '待审核' }, { value: 'approved', label: '已公开' }, { value: 'rejected', label: '已拒绝' }];
const targetNames: Record<string, string> = { post: '文章', chatter: '杂谈', moment: '说说', page: '页面', workshop: '交流区' };

export default function GuestbookManager({ initialComments, initialGuestbook }: { initialComments: Result<SiteComment>; initialGuestbook: Result<GuestbookMessage> }) {
  const [source, setSource] = useState<Source>('comments');
  const [items, setItems] = useState<Array<SiteComment | GuestbookMessage>>(initialComments.items);
  const [status, setStatus] = useState<GuestbookStatus>('pending');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(initialComments.total);
  const [pageCount, setPageCount] = useState(initialComments.pageCount);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [replying, setReplying] = useState<SiteComment | null>(null);
  const [reply, setReply] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  async function load(nextSource: Source = source, nextStatus: GuestbookStatus = status, nextPage = 1) {
    setBusy('load'); setNotice(''); setSelected(new Set());
    const response = await fetch(`/api/admin/${nextSource === 'comments' ? 'comments' : 'guestbook'}?status=${nextStatus}&page=${nextPage}`);
    const data = await response.json(); setBusy('');
    if (!response.ok) { setNotice(data.error || '读取失败'); return; }
    setSource(nextSource); setStatus(nextStatus); setPage(data.page); setPageCount(data.pageCount); setTotal(data.total); setItems(data.items); setReplying(null);
  }

  async function update(id: string, nextStatus?: GuestbookStatus) {
    setBusy(id);
    const endpoint = `/api/admin/${source === 'comments' ? 'comments' : 'guestbook'}/${id}`;
    const response = await fetch(endpoint, nextStatus ? { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStatus }) } : { method: 'DELETE' });
    const data = await response.json(); setBusy('');
    if (!response.ok) { setNotice(data.error || '操作失败'); return; }
    const success = nextStatus === 'approved' ? '内容已公开' : nextStatus === 'rejected' ? '内容已拒绝' : '内容已删除';
    await load(source, status, page); setNotice(success);
  }

  async function runModeration(action: ModerationAction, ids: string[]) {
    if (!ids.length) return;
    if ((action === 'delete' || action === 'block') && !window.confirm(action === 'delete' ? `确定删除选中的 ${ids.length} 条内容吗？` : '屏蔽后，该访客当前待审内容也会被拒绝，确定继续吗？')) return;
    setBusy('bulk'); setNotice('');
    const response = await fetch('/api/admin/moderation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source, ids, action }) });
    const data = await response.json(); setBusy('');
    if (!response.ok) { setNotice(data.error || '批量操作失败'); return; }
    const labels: Record<ModerationAction, string> = { approved: '已批量公开', rejected: '已批量拒绝', delete: '已批量删除', trust: '已设为可信访客', block: '已屏蔽访客', neutral: '已恢复普通访客' };
    await load(source, status, page); setNotice(`${labels[action]}，处理 ${data.changed || ids.length} 条`);
  }

  async function sendReply() {
    if (!replying || reply.trim().length < 2) return;
    setBusy('reply');
    const response = await fetch('/api/admin/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ parentId: replying.id, content: reply }) });
    const data = await response.json(); setBusy('');
    if (!response.ok) { setNotice(data.error || '回复失败'); return; }
    setReply(''); setReplying(null); await load('comments', status, page); setNotice('作者回复已直接公开');
  }

  function switchSource(next: Source) {
    const seeded = next === 'comments' ? initialComments : initialGuestbook;
    setSource(next); setStatus('pending'); setPage(1); setItems(seeded.items); setTotal(seeded.total); setPageCount(seeded.pageCount); setNotice(''); setReplying(null); setSelected(new Set());
  }

  function toggle(id: string) { setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }
  function toggleAll() { setSelected(selected.size === items.length ? new Set() : new Set(items.map(item => item.id))); }

  return <AdminPage>
    <PageHeader eyebrow="Interaction center" title="互动管理" description="正常互动自动公开；这里只需要处理系统标记出的可疑内容。" actions={<AdminButton onClick={() => window.open('/guestbook', '_blank')}><ExternalLink size={15} />查看留言墙</AdminButton>} />
    {notice && <div className="mb-4"><AdminNotice tone={notice.includes('失败') ? 'error' : 'success'}>{notice}</AdminNotice></div>}
    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <button type="button" onClick={() => switchSource('comments')} className={`admin-card flex min-h-20 items-center gap-3 p-4 text-left ${source === 'comments' ? 'border-[var(--xh-admin-accent)] admin-bg-accent-soft' : ''}`}><MessageCircle className="text-[var(--xh-admin-accent)]" /><span><strong className="block text-sm">内容评论</strong><small className="text-[var(--xh-admin-subtle)]">文章、杂谈、说说与交流区</small></span></button>
      <button type="button" onClick={() => switchSource('guestbook')} className={`admin-card flex min-h-20 items-center gap-3 p-4 text-left ${source === 'guestbook' ? 'border-[var(--xh-admin-accent)] admin-bg-accent-soft' : ''}`}><MessageSquareHeart className="text-[var(--xh-admin-accent)]" /><span><strong className="block text-sm">留言墙</strong><small className="text-[var(--xh-admin-subtle)]">访客写给你的公开便签</small></span></button>
    </div>
    <AdminCard className="guestbook-admin-toolbar">{statuses.map(tab => <button key={tab.value} type="button" className={status === tab.value ? 'active' : ''} onClick={() => void load(source, tab.value)}>{tab.label}</button>)}<span>共 {total} 条</span></AdminCard>
    {items.length > 0 && <AdminCard className="guestbook-bulk-toolbar"><button type="button" onClick={toggleAll}>{selected.size === items.length ? <CheckSquare2 size={17} /> : <Square size={17} />}{selected.size ? `已选 ${selected.size} 条` : '选择本页'}</button>{selected.size > 0 && <><AdminButton busy={busy === 'bulk'} onClick={() => void runModeration('approved', [...selected])}><Check size={15} />批量通过</AdminButton><AdminButton busy={busy === 'bulk'} onClick={() => void runModeration('rejected', [...selected])}><X size={15} />批量拒绝</AdminButton><AdminButton variant="danger" busy={busy === 'bulk'} onClick={() => void runModeration('delete', [...selected])}><Trash2 size={15} />批量删除</AdminButton></>}</AdminCard>}
    <AdminCard className="guestbook-admin-list">
      {busy === 'load' ? <div className="guestbook-admin-empty">正在读取互动…</div> : items.length === 0 ? <div className="guestbook-admin-empty"><MessageSquareHeart size={28} /><strong>这里暂时没有内容</strong></div> : items.map(item => {
        const comment = 'targetType' in item ? item : null;
        return <article key={item.id}>
          <button type="button" className="guestbook-select" onClick={() => toggle(item.id)} aria-label={selected.has(item.id) ? '取消选择' : '选择'}>{selected.has(item.id) ? <CheckSquare2 /> : <Square />}</button>
          <div className="guestbook-admin-note" data-tone={comment ? 1 : (item as GuestbookMessage).noteStyle % 4}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {comment && <><StatusBadge tone="accent">{targetNames[comment.targetType]}</StatusBadge><a href={comment.targetId} target="_blank" className="max-w-md truncate text-xs font-black text-[var(--xh-admin-accent)]">{comment.targetId}</a>{comment.parentId && <StatusBadge tone="neutral">回复</StatusBadge>}{comment.isAdmin && <StatusBadge tone="success">作者</StatusBadge>}</>}
              <StatusBadge tone={item.riskScore >= 40 ? 'danger' : item.riskScore > 0 ? 'warning' : 'neutral'}>风险 {item.riskScore}</StatusBadge>
              <StatusBadge tone={item.moderationSource === 'automatic' ? 'accent' : 'neutral'}>{item.moderationSource === 'automatic' ? '自动判断' : '人工处理'}</StatusBadge>
              {item.visitorState !== 'neutral' && <StatusBadge tone={item.visitorState === 'trusted' ? 'success' : 'danger'}>{item.visitorState === 'trusted' ? '可信访客' : '已屏蔽'}</StatusBadge>}
            </div>
            <p>{item.content}</p>
            {item.moderationReasons.length > 0 && <div className="guestbook-risk-reasons">{item.moderationReasons.map(reason => <span key={reason}>{reason}</span>)}</div>}
            <footer><strong>{item.author}</strong><span><Clock3 size={13} />{new Date(item.createdAt).toLocaleString('zh-CN')}</span></footer>
          </div>
          <div className="guestbook-admin-actions">
            <StatusBadge tone={item.status === 'approved' ? 'success' : item.status === 'rejected' ? 'danger' : 'warning'}>{item.status === 'approved' ? '已公开' : item.status === 'rejected' ? '已拒绝' : '待审核'}</StatusBadge>
            {item.status !== 'approved' && <AdminButton busy={busy === item.id} onClick={() => void update(item.id, 'approved')}><Check size={15} />通过</AdminButton>}
            {item.status !== 'rejected' && <AdminButton busy={busy === item.id} onClick={() => void update(item.id, 'rejected')}><X size={15} />拒绝</AdminButton>}
            {item.visitorState !== 'trusted' && <AdminButton busy={busy === 'bulk'} onClick={() => void runModeration('trust', [item.id])}><UserCheck size={15} />信任访客</AdminButton>}
            {item.visitorState !== 'blocked' && <AdminButton busy={busy === 'bulk'} onClick={() => void runModeration('block', [item.id])}><ShieldOff size={15} />屏蔽访客</AdminButton>}
            {item.visitorState !== 'neutral' && <AdminButton busy={busy === 'bulk'} onClick={() => void runModeration('neutral', [item.id])}>恢复普通</AdminButton>}
            {comment && item.status === 'approved' && !comment.isAdmin && <AdminButton onClick={() => { setReplying(comment); setReply(''); }}><CornerUpLeft size={15} />作者回复</AdminButton>}
            <AdminButton variant="danger" busy={busy === item.id} onClick={() => void update(item.id)}><Trash2 size={15} />删除</AdminButton>
          </div>
        </article>;
      })}
    </AdminCard>
    <AdminPagination page={page} pageCount={pageCount} total={total} onChange={next => void load(source, status, next)} />
    {replying && <div className="admin-dialog-backdrop" onMouseDown={() => setReplying(null)}><AdminCard className="w-full max-w-xl p-5" onMouseDown={event => event.stopPropagation()}><div className="flex items-center justify-between"><div><p className="admin-eyebrow">Author reply</p><h2 className="text-xl font-black">回复 {replying.author}</h2></div><AdminButton variant="ghost" onClick={() => setReplying(null)}><X size={18} /></AdminButton></div><blockquote className="mt-5 rounded-xl admin-bg-muted p-4 text-xs leading-6 text-[var(--xh-admin-subtle)]">{replying.content}</blockquote><AdminTextarea className="mt-4" rows={5} value={reply} onChange={event => setReply(event.target.value)} placeholder="以作者身份公开回复…" /><div className="mt-4 flex justify-end gap-2"><AdminButton onClick={() => setReplying(null)}>取消</AdminButton><AdminButton variant="primary" busy={busy === 'reply'} disabled={reply.trim().length < 2} onClick={() => void sendReply()}><Send size={15} />公开回复</AdminButton></div></AdminCard></div>}
  </AdminPage>;
}
