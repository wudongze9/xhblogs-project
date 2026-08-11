'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ExternalLink, FileText, FolderKanban, IdCard, Images, LogOut, Menu, MessageSquareHeart, Moon, Music2, Settings, Sun, UserRound, X } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';

const links = [
  { label: '内容管理', href: '/admin/content', icon: FileText },
  { label: '媒体库', href: '/admin/media', icon: Images },
  { label: '音乐管理', href: '/admin/music', icon: Music2 },
  { label: '互动管理', href: '/admin/guestbook', icon: MessageSquareHeart },
  { label: '相册 / 友链 / 项目', href: '/admin/resources', icon: FolderKanban },
  { label: '站点设置', href: '/admin/settings', icon: Settings },
  { label: '个人档案', href: '/admin/profile', icon: UserRound },
  { label: '关于页面', href: '/admin/about', icon: IdCard },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('admin-route-active');
    return () => document.documentElement.classList.remove('admin-route-active');
  }, []);

  if (pathname === '/admin/login') return <div className="xh-admin">{children}</div>;

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.replace('/admin/login');
    router.refresh();
  }

  const navigation = <>
    {links.map(({ label, href, icon: Icon }) => <Link key={href} href={href} onClick={() => setMobileOpen(false)} className={`admin-nav-link ${pathname.startsWith(href) ? 'active' : ''}`}><Icon size={16} strokeWidth={1.8} /><span>{label}</span></Link>)}
  </>;

  return <div className="xh-admin admin-shell">
    <aside className="admin-sidebar">
      <Link href="/admin/content" className="admin-brand">XH CMS</Link>
      <p className="admin-brand-subtitle">个人博客管理后台</p>
      <nav className="admin-nav" aria-label="后台导航">{navigation}</nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-sidebar-quick-actions">
          <Link href="/" target="_blank" className="admin-view-site"><ExternalLink size={14} /><span>公开博客</span></Link>
          <button type="button" className="admin-view-site" onClick={toggleTheme}>{isDark ? <Sun size={14} /> : <Moon size={14} />}<span>{isDark ? '日间' : '夜间'}</span></button>
        </div>
        <div className="admin-sidebar-account">
          <span><small>当前管理员</small><strong>Xinghuisama</strong></span>
          <button type="button" onClick={logout} aria-label="退出登录" title="退出登录"><LogOut size={16} /></button>
        </div>
      </div>
    </aside>

    <header className="admin-mobile-bar">
      <Link href="/admin/content" className="admin-brand">XH CMS</Link>
      <button type="button" onClick={() => setMobileOpen(value => !value)} aria-label={mobileOpen ? '关闭菜单' : '打开菜单'}>{mobileOpen ? <X /> : <Menu />}</button>
    </header>
    {mobileOpen && <nav className="admin-mobile-menu" aria-label="移动后台导航">{navigation}<button type="button" className="admin-nav-link" onClick={toggleTheme}>{isDark ? <Sun size={16} /> : <Moon size={16} />}切换明暗</button><button type="button" className="admin-nav-link" onClick={logout}>退出登录</button></nav>}

    <div className="admin-workspace">{children}</div>
  </div>;
}
