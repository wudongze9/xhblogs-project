'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ListMusic, Pause, Pin, Play, Plus, Save, Trash2 } from 'lucide-react';
import { AdminButton, AdminCard, AdminNotice, AdminPage, AdminTextarea, PageHeader, StatusBadge } from './AdminUI';

type Song = { id: string; name?: string; artist?: string; cover?: string; url?: string; error?: string };

function parseMusicId(input: string) {
  const value = input.trim();
  if (/^\d{1,20}$/.test(value)) return value;
  try {
    const url = new URL(value);
    const queryId = url.searchParams.get('id');
    if (queryId && /^\d{1,20}$/.test(queryId)) return queryId;
    return url.pathname.match(/\/song\/(\d{1,20})/)?.[1] || '';
  } catch {
    return value.match(/(?:id=|song\/)(\d{1,20})/)?.[1] || '';
  }
}

function parseMusicIds(input: string) {
  return [...new Set(input.split(/[\s,，;；]+/).map(parseMusicId).filter(Boolean))];
}

export default function MusicManager({ initialIds }: { initialIds: string[] }) {
  const router = useRouter();
  const [ids, setIds] = useState(initialIds);
  const [songs, setSongs] = useState<Record<string, Song>>({});
  const [input, setInput] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function loadSongs(targetIds: string[]) {
    if (!targetIds.length) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/music?ids=${encodeURIComponent(targetIds.join(','))}`);
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || '读取歌曲信息失败');
      setSongs((current) => ({ ...current, ...Object.fromEntries(data.map((song: Song) => [String(song.id), song])) }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '读取歌曲信息失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadSongs(initialIds); }, [initialIds]);
  useEffect(() => () => audioRef.current?.pause(), []);

  async function addSongs() {
    if (saving || importing) return;
    const parsedIds = parseMusicIds(input);
    if (!parsedIds.length) return setMessage('请输入网易云歌曲 ID 或歌曲链接，每行一首');
    const uniqueNewIds = parsedIds.filter(id => !ids.includes(id));
    const duplicateCount = parsedIds.length - uniqueNewIds.length;
    const availableSlots = Math.max(0, 50 - ids.length);
    const targetIds = uniqueNewIds.slice(0, availableSlots);
    const overflowCount = uniqueNewIds.length - targetIds.length;
    if (!targetIds.length) return setMessage(availableSlots === 0 ? '歌单已达到 50 首上限' : `输入的 ${duplicateCount} 首歌曲都已在歌单中`);
    setImporting(true);
    setMessage(`正在验证 ${targetIds.length} 首歌曲…`);
    try {
      const validated: Song[] = [];
      for (let index = 0; index < targetIds.length; index += 20) {
        const chunk = targetIds.slice(index, index + 20);
        setMessage(`正在验证 ${Math.min(index + chunk.length, targetIds.length)}/${targetIds.length} 首歌曲…`);
        const response = await fetch(`/api/music?ids=${encodeURIComponent(chunk.join(','))}`);
        const data = await response.json();
        if (!response.ok || !Array.isArray(data)) throw new Error(data.error || '读取歌曲信息失败');
        validated.push(...data.filter((song: Song) => song && !song.error && song.url));
      }
      const validById = new Map(validated.map(song => [String(song.id), song]));
      const validIds = targetIds.filter(id => validById.has(id));
      const failedCount = targetIds.length - validIds.length;
      if (!validIds.length) throw new Error('没有找到可用歌曲，请检查歌曲链接或 ID');
      const nextIds = [...ids, ...validIds];
      setSongs(current => ({ ...current, ...Object.fromEntries(validIds.map(id => [id, validById.get(id)!])) }));
      setIds(nextIds); setDirty(true);
      const summary = `成功导入 ${validIds.length} 首${duplicateCount ? `，跳过重复 ${duplicateCount} 首` : ''}${failedCount ? `，不可用 ${failedCount} 首` : ''}${overflowCount ? `，超出 50 首上限 ${overflowCount} 首` : ''}`;
      if (await persist(nextIds, `${summary}，已自动发布`)) setInput('');
      else setIds(ids);
    } catch (error) { setMessage(error instanceof Error ? error.message : '批量导入失败'); }
    finally { setImporting(false); }
  }

  async function move(index: number, offset: number) {
    if (saving) return;
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= ids.length) return;
    const previous = [...ids]; const next = [...ids];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    setIds(next);
    setDirty(true);
    if (!await persist(next, '歌曲顺序已自动保存')) setIds(previous);
  }

  async function pin(id: string) {
    if (saving) return;
    const previous = [...ids]; const next = [id, ...ids.filter((value) => value !== id)];
    setIds(next); setDirty(true);
    if (!await persist(next, '已置顶并设为默认播放歌曲')) setIds(previous);
  }

  function stopPreview() {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    audioRef.current = null;
    setPreviewId(null);
  }

  async function remove(id: string) {
    if (saving) return;
    if (previewId === id) stopPreview();
    const previous = [...ids]; const next = ids.filter((value) => value !== id);
    setIds(next); setDirty(true);
    if (!await persist(next, '歌曲已删除并自动发布')) setIds(previous);
  }

  async function togglePreview(song: Song) {
    if (!song.url) return setMessage('这首歌曲没有可用的试听地址');
    if (previewId === song.id) return stopPreview();
    stopPreview();
    setMessage('');
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = .7;
    audio.src = song.url;
    audioRef.current = audio;
    setPreviewId(song.id);

    const finish = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
        setPreviewId(null);
      }
    };
    audio.addEventListener('ended', finish, { once: true });

    try {
      await audio.play();
    } catch (error) {
      finish();
      const mediaCode = audio.error?.code;
      const reason = error instanceof DOMException ? error.name : '';
      if (reason === 'NotAllowedError') {
        setMessage('浏览器禁止了音频播放，请允许本站播放声音后重试');
      } else if (mediaCode === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        setMessage('浏览器不支持当前歌曲的音频格式');
      } else {
        setMessage('歌曲源暂时无法播放，请稍后重试');
      }
    }
  }

  async function persist(nextIds: string[], successMessage: string) {
    setSaving(true); setMessage('正在保存…');
    try {
      const response = await fetch('/api/admin/music', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: nextIds }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '保存失败');
      setDirty(false); setMessage(successMessage);
      router.refresh();
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : '保存失败'); return false; }
    finally { setSaving(false); }
  }

  async function save() { await persist(ids, '歌单已保存并发布'); }

  return (
    <AdminPage>
      <PageHeader title="音乐管理" description="歌单顺序会同步到两个公开主题的播放器" actions={<div className="flex items-center gap-2"><StatusBadge tone={dirty ? 'danger' : 'success'}>{saving ? '自动保存中…' : dirty ? '保存失败' : '已启用自动保存'}</StatusBadge>{dirty && <AdminButton variant="primary" busy={saving} onClick={() => void save()}><Save size={15} />重试保存</AdminButton>}</div>} />
      <AdminCard className="mb-5 p-5">
        <label className="font-black" htmlFor="music-input">批量添加网易云歌曲</label>
        <div className="admin-inline-form mt-3"><AdminTextarea id="music-input" rows={3} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') void addSongs(); }} placeholder={'每行粘贴一个歌曲链接或歌曲 ID\n也支持使用逗号分隔'} /><AdminButton variant="primary" busy={importing} onClick={() => void addSongs()}><Plus size={16} />验证并批量添加</AdminButton></div>
        <p className="mt-3 text-xs text-[var(--xh-admin-subtle)]">支持纯 ID、music.163.com 歌曲链接；每行一首或使用逗号分隔。按 Ctrl/⌘ + Enter 可提交。</p>
      </AdminCard>
      {message && <div className="mb-4"><AdminNotice tone={message.includes('失败') || message.includes('没有找到') || message.includes('阻止') ? 'error' : 'success'}>{message}</AdminNotice></div>}
      {loading && <AdminCard className="mb-4 h-24 animate-pulse admin-bg-muted" />}
      <AdminCard className="overflow-hidden">
        {ids.length === 0 ? <div className="p-14 text-center"><ListMusic className="mx-auto text-[var(--xh-admin-subtle)]" /><h2 className="mt-4 font-black">歌单为空</h2><p className="mt-2 text-xs text-[var(--xh-admin-subtle)]">先添加一首网易云歌曲。</p></div> : ids.map((id, index) => {
          const song = songs[id] || { id };
          return <article key={id} className="flex flex-col gap-4 border-b border-[var(--xh-admin-border)] p-4 last:border-0 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4"><div className="w-8 shrink-0 text-center text-sm font-black text-[var(--xh-admin-subtle)]">{String(index + 1).padStart(2, '0')}</div>{song.cover ? <img src={song.cover} alt="" className="h-18 w-18 shrink-0 rounded-2xl object-cover"/> : <div className="h-18 w-18 shrink-0 animate-pulse rounded-2xl admin-bg-muted"/>}<div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate font-black">{song.error ? '歌曲暂时不可用' : song.name || `歌曲 ${id}`}</h2>{index === 0 && <StatusBadge tone="accent">默认播放</StatusBadge>}</div><p className="mt-1 truncate text-xs text-[var(--xh-admin-subtle)]">{song.artist || `网易云 ID：${id}`}</p></div></div>
            <div className="flex flex-wrap items-center justify-end gap-1"><AdminButton variant="ghost" onClick={() => void togglePreview(song)} disabled={!song.url || saving}>{previewId === id ? <Pause size={14} /> : <Play size={14} />}{previewId === id ? '停止' : '试听'}</AdminButton><AdminButton variant="ghost" onClick={() => void pin(id)} disabled={index === 0 || saving}><Pin size={14} />置顶</AdminButton><AdminButton variant="ghost" onClick={() => void move(index, -1)} disabled={index === 0 || saving}><ArrowUp size={14} /></AdminButton><AdminButton variant="ghost" onClick={() => void move(index, 1)} disabled={index === ids.length - 1 || saving}><ArrowDown size={14} /></AdminButton><AdminButton variant="ghost" className="text-[var(--xh-admin-danger)]" onClick={() => void remove(id)} disabled={saving}><Trash2 size={14} />删除</AdminButton></div>
          </article>;
        })}
      </AdminCard>
    </AdminPage>
  );
}
