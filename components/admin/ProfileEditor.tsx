'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Code2, Mail, Save } from 'lucide-react';
import type { EditableProfile } from '@/lib/profile-schema';
import { AdminButton, AdminCard, AdminCollapsible, AdminField, AdminInput, AdminNotice, AdminTextarea } from './AdminUI';

const socialFieldMeta: Record<keyof EditableProfile['social'], { label: string; placeholder: string }> = {
  github: { label: 'GitHub 链接', placeholder: 'https://github.com/用户名' }, gitee: { label: 'Gitee 链接', placeholder: 'https://gitee.com/用户名' }, google: { label: 'Google 主页或账号邮箱', placeholder: 'https://... 或 name@gmail.com' }, email: { label: '邮箱', placeholder: 'name@example.com' }, qq: { label: 'QQ 号', placeholder: '请输入 QQ 号' }, wechat: { label: '微信号', placeholder: '请输入微信号' }, xiaohongshu: { label: '小红书主页链接', placeholder: 'https://www.xiaohongshu.com/user/profile/...' },
};

export default function ProfileEditor({ initialProfile }: { initialProfile: EditableProfile }) {
  const router = useRouter(); const [profile, setProfile] = useState(initialProfile); const [pending, setPending] = useState(false); const [message, setMessage] = useState(''); const [isError, setIsError] = useState(false);
  function updateRoot<K extends keyof Omit<EditableProfile, 'social'>>(key: K, value: EditableProfile[K]) { setProfile(current => ({ ...current, [key]: value })); }
  function updateSocial(key: keyof EditableProfile['social'], value: string) { setProfile(current => ({ ...current, social: { ...current.social, [key]: value } })); }
  async function saveProfile(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setPending(true); setMessage(''); setIsError(false); try { const response = await fetch('/api/admin/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || '保存失败'); setProfile(data.profile); setMessage('档案已保存，公开页面已刷新。'); router.refresh(); } catch (error) { setIsError(true); setMessage(error instanceof Error ? error.message : '保存失败'); } finally { setPending(false); } }

  return <form onSubmit={saveProfile} className="admin-profile-grid">
    <AdminCard className="h-fit p-5 text-center xl:sticky xl:top-5">
      <p className="admin-eyebrow">Live preview</p><div className="mx-auto mt-4 h-28 w-28 overflow-hidden rounded-[28px] border-4 border-amber-400 admin-bg-muted">{profile.avatarUrl ? <img src={profile.avatarUrl} alt="头像预览" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-3xl font-black text-[var(--xh-admin-accent)]">星</div>}</div><h2 className="mt-5 text-2xl font-black">{profile.authorName || '显示名称'}</h2><p className="mt-2 text-xs leading-6 text-[var(--xh-admin-subtle)]">{profile.bio || '个人简介将在这里显示'}</p><div className="mt-5 flex justify-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--xh-admin-border)]"><Code2 size={15} /></span><span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--xh-admin-border)]"><Mail size={15} /></span><span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--xh-admin-border)]">◉</span></div><div className="mt-6 grid grid-cols-3 border-t border-[var(--xh-admin-border)] pt-5"><div><strong className="text-xl text-[var(--xh-admin-accent)]">3</strong><small className="block text-[10px] text-[var(--xh-admin-subtle)]">文章</small></div><div><strong className="text-xl text-[var(--xh-admin-accent)]">1</strong><small className="block text-[10px] text-[var(--xh-admin-subtle)]">杂谈</small></div><div><strong className="text-xl text-[var(--xh-admin-accent)]">7</strong><small className="block text-[10px] text-[var(--xh-admin-subtle)]">照片</small></div></div>
    </AdminCard>
    <div className="space-y-5">
      <AdminCollapsible defaultOpen title="基本资料" description="公开首页个人卡片使用这些信息"><div className="grid gap-4 md:grid-cols-2"><TextField label="显示名称" value={profile.authorName} onChange={value => updateRoot('authorName', value)} /><TextField label="头像地址" value={profile.avatarUrl} onChange={value => updateRoot('avatarUrl', value)} /><TextField className="md:col-span-2" label="个人简介" value={profile.bio} onChange={value => updateRoot('bio', value)} multiline /></div></AdminCollapsible>
      <AdminCollapsible title="站点标识" description="浏览器标题、图标与导航品牌"><div className="grid gap-4 md:grid-cols-2"><TextField label="网站标题" value={profile.title} onChange={value => updateRoot('title', value)} /><TextField label="站点图标地址" value={profile.faviconUrl} onChange={value => updateRoot('faviconUrl', value)} /><TextField label="导航前缀" value={profile.navTitle} onChange={value => updateRoot('navTitle', value)} /><TextField label="导航连接符" value={profile.navSuffix} onChange={value => updateRoot('navSuffix', value)} /><TextField label="导航后缀" value={profile.navAfter} onChange={value => updateRoot('navAfter', value)} /></div></AdminCollapsible>
      <AdminCollapsible title="社交资料" description="未填写的项目不会在公开个人卡片中显示"><div className="grid gap-4 md:grid-cols-2">{(Object.keys(profile.social) as Array<keyof EditableProfile['social']>).map(key => <TextField key={key} label={socialFieldMeta[key].label} placeholder={socialFieldMeta[key].placeholder} value={profile.social[key]} onChange={value => updateSocial(key, value)} />)}</div></AdminCollapsible>
      {message && <AdminNotice tone={isError ? 'error' : 'success'}>{message}</AdminNotice>}
      <div className="sticky bottom-4 flex justify-end"><AdminButton type="submit" variant="primary" busy={pending}><Save size={16} />保存并立即发布</AdminButton></div>
    </div>
  </form>;
}

function TextField({ label, value, onChange, multiline, placeholder, className = '' }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean; placeholder?: string; className?: string }) { return <AdminField label={label} className={className}>{multiline ? <AdminTextarea value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} rows={5} /> : <AdminInput value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} />}</AdminField>; }
