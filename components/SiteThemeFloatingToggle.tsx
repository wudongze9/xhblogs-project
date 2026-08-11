"use client";

import { usePathname } from 'next/navigation';
import { useTheme } from './ThemeProvider';

export default function SiteThemeFloatingToggle() {
  const pathname = usePathname();
  const { siteTheme, toggleSiteTheme } = useTheme();

  if (pathname.startsWith('/admin')) return null;

  return (
    <button
      type="button"
      onClick={toggleSiteTheme}
      className="site-theme-floating-toggle"
      aria-label={`切换到${siteTheme === 'fantasy' ? '暖简' : '幻想'}主题`}
      title={`切换到${siteTheme === 'fantasy' ? '暖简' : '幻想'}主题`}
    >
      <span aria-hidden>{siteTheme === 'fantasy' ? '☕' : '✨'}</span>
      <span>{siteTheme === 'fantasy' ? '暖简' : '幻想'}</span>
    </button>
  );
}
