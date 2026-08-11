"use client";

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSiteConfig } from './SiteConfigProvider';

type SocialKind = 'github' | 'email' | 'qq' | 'wechat' | 'xiaohongshu';

export default function MinimalProfileCard({ postCount, chatterCount, photoCount }: { postCount: number; chatterCount: number; photoCount: number }) {
  const config = useSiteConfig();
  const router = useRouter();
  const [notice, setNotice] = useState('');
  const social = config.social;

  async function copy(value: string, label: string) {
    if (!value) {
      setNotice(`${label}尚未设置`);
      window.setTimeout(() => setNotice(''), 1800);
      return;
    }
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else {
        const input = document.createElement('textarea');
        input.value = value;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
      }
      setNotice(`${label}已复制`);
    } catch {
      setNotice(`复制失败：${value}`);
    }
    window.setTimeout(() => setNotice(''), 1800);
  }

  const items: Array<{ kind: SocialKind; value: string; copy?: boolean; label: string }> = [
    { kind: 'github', value: social.github, label: 'GitHub' },
    { kind: 'email', value: social.email, label: '邮箱', copy: true },
    { kind: 'qq', value: social.qq, label: 'QQ', copy: true },
    { kind: 'wechat', value: social.wechat, label: '微信', copy: true },
    { kind: 'xiaohongshu', value: social.xiaohongshu, label: '小红书' },
  ];

  return (
    <section
      className="minimal-card minimal-profile-card group relative flex cursor-pointer flex-col items-center overflow-hidden p-6 text-center"
      onClick={() => router.push('/about')}
      aria-label="查看个人档案"
    >
      <div className="mb-4 h-24 w-24 rounded-2xl bg-gradient-to-tr from-amber-300 to-orange-300 p-1 shadow-[0_14px_34px_rgba(184,111,43,0.24)] transition-transform duration-500 group-hover:rotate-3 group-hover:scale-105">
        <img src={config.avatarUrl} alt={config.authorName} className="h-full w-full rounded-xl bg-white object-cover" />
      </div>
      <h1 className="mb-1 text-xl font-black tracking-tight text-stone-800 dark:text-stone-100">{config.authorName}</h1>
      <p className="mb-4 text-xs font-medium leading-relaxed text-stone-500 dark:text-stone-400">{config.bio}</p>

      <div className="mb-4 flex flex-wrap justify-center gap-2" onClick={(event) => event.stopPropagation()}>
        {items.map((item) => (
          item.copy || !item.value ? (
            <button key={item.kind} type="button" title={item.value ? `${item.label}（点击复制）` : `${item.label}（尚未设置）`} onClick={() => copy(item.value, item.label)} className="minimal-social-button">
              <SocialIcon kind={item.kind} />
            </button>
          ) : (
            <a key={item.kind} href={item.value} target="_blank" rel="noopener noreferrer" title={item.label} className="minimal-social-button">
              <SocialIcon kind={item.kind} />
            </a>
          )
        ))}
      </div>

      <div className="grid w-full grid-cols-3 border-t border-stone-200/60 pt-3 dark:border-stone-700/60">
        <MinimalStat count={postCount} label="文章" />
        <MinimalStat count={chatterCount} label="杂谈" bordered />
        <MinimalStat count={photoCount} label="照片" />
      </div>
      <div aria-live="polite" className={`pointer-events-none absolute bottom-20 rounded-full bg-stone-900/85 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg transition-all ${notice ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>{notice}</div>
    </section>
  );
}

function MinimalStat({ count, label, bordered = false }: { count: number; label: string; bordered?: boolean }) {
  return <div className={`text-center ${bordered ? 'border-x border-stone-200/60 dark:border-stone-700/60' : ''}`}><strong className="block text-lg font-black text-amber-600 dark:text-amber-400">{count}</strong><span className="text-[10px] text-stone-500 dark:text-stone-400">{label}</span></div>;
}

function SocialIcon({ kind }: { kind: SocialKind }) {
  const common = 'h-4 w-4 shrink-0';
  if (kind === 'github') return <svg className={common} fill="currentColor" viewBox="0 0 24 24" aria-hidden><path d="M12 .297C5.37.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.757-1.333-1.757-1.089-.745.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.418-1.305.762-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>;
  if (kind === 'email') return <svg className={common} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>;
  if (kind === 'qq') return <svg className={common} fill="currentColor" viewBox="0 0 24 24"><path d="M12 2c-4.418 0-8 3.582-8 8 0 1.25.289 2.433.805 3.49-1.024 1.708-1.53 3.843-1.021 5.308.203.585.806.84 1.341.57.828-.418 1.625-1.025 2.296-1.722 1.335.539 2.862.854 4.579.854s3.243-.315 4.578-.854c.671.697 1.468 1.304 2.296 1.722.535.27 1.138.015 1.341-.57.509-1.465.003-3.6-1.021-5.308A7.94 7.94 0 0020 10c0-4.418-3.582-8-8-8z" /></svg>;
  if (kind === 'wechat') return <svg className={common} fill="currentColor" viewBox="0 0 24 24"><path d="M8.7 2.2C3.9 2.2 0 5.5 0 9.5c0 2.2 1.2 4.2 3 5.6l-.4 1.7c-.1.4.3.7.6.5l2-1.1c1.1.4 2.3.7 3.5.7.3 0 .5 0 .8-.1-.9-2.6.1-5 1.9-6.4 1.7-1.4 3.9-2 5.8-1.8-.6-3.6-4.2-6.4-8.5-6.4zm8.2 6.7c-3.9 0-7.1 2.7-7.1 6.1s3.2 6.1 7.1 6.1c.8 0 1.5-.1 2.2-.3l1.9 1.1c.3.2.7-.1.6-.5l-.4-1.5C23 18.8 24 17 24 15c0-3.4-3.2-6.1-7.1-6.1z" /></svg>;
  return <svg className={common} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 12l10 5 10-5M2 17l10 5 10-5" /></svg>;
}
