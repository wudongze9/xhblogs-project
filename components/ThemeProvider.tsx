"use client";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';

export type SiteTheme = 'fantasy' | 'minimal';

type ThemeContextValue = {
  isDark: boolean;
  toggleTheme: () => void;
  siteTheme: SiteTheme;
  setSiteTheme: (theme: SiteTheme) => void;
  toggleSiteTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  isDark: true,
  toggleTheme: () => {},
  siteTheme: 'fantasy',
  setSiteTheme: () => {},
  toggleSiteTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // 默认设为 true，这样在读取到配置前，如果是夜间模式就不会闪烁
  const [isDark, setIsDark] = useState(true);
  const [siteTheme, updateSiteTheme] = useState<SiteTheme>('fantasy');
  const mounted = useSyncExternalStore(subscribeToHydration, () => true, () => false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedTheme = localStorage.getItem('blog-theme');
      const isDarkMode = savedTheme !== 'light';
      setIsDark(isDarkMode);

      const savedSiteTheme = localStorage.getItem('xhblogs-site-theme');
      const nextSiteTheme: SiteTheme = savedSiteTheme === 'minimal' ? 'minimal' : 'fantasy';
      updateSiteTheme(nextSiteTheme);

      const root = document.documentElement;
      root.classList.toggle('dark', isDarkMode);
      root.dataset.siteTheme = nextSiteTheme;
      if (nextSiteTheme === 'minimal') root.classList.add('splash-seen');
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // 极其重要：监听 isDark 状态，只要它变了，立刻强制更新 html 标签，防止路由切换丢失
  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark, mounted]);

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    localStorage.setItem('blog-theme', newDark ? 'dark' : 'light');
  };

  const setSiteTheme = (theme: SiteTheme) => {
    updateSiteTheme(theme);
    localStorage.setItem('xhblogs-site-theme', theme);
    document.documentElement.dataset.siteTheme = theme;
    if (theme === 'minimal') document.documentElement.classList.add('splash-seen');
  };

  const toggleSiteTheme = () => setSiteTheme(siteTheme === 'fantasy' ? 'minimal' : 'fantasy');

  // 在客户端挂载完成前，为了防止闪屏，先隐藏内容
  if (!mounted) {
    return <div className="invisible">{children}</div>;
  }

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, siteTheme, setSiteTheme, toggleSiteTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

function subscribeToHydration() {
  return () => {};
}
