"use client";

import { useMemo } from 'react';
import { useSiteConfig } from './SiteConfigProvider';
import { useTheme } from './ThemeProvider';
import { deterministicCss, deterministicUnit } from '@/lib/deterministic-random';

interface DanmakuItem {
  id: number;
  text: string;
  top: string;
  duration: string;
  delay: string;
}

export default function DanmakuBackground() {
  const siteConfig = useSiteConfig();
  const { siteTheme } = useTheme();
  const danmakus = useMemo<DanmakuItem[]>(() => {
    const list = siteConfig.danmakuList || [];
    if (list.length === 0) return [];

    const generatedDanmakus: DanmakuItem[] = [];
    const count = siteTheme === 'minimal' ? 6 : 15;

    for (let i = 0; i < count; i++) {
      generatedDanmakus.push({
        id: i,
        text: list[Math.floor(deterministicUnit(i, 0) * list.length)],
        // 现在容器本身只有 30vh 高，这里的 0-100% 就是在这个 30vh 内部随机
        // 我们留一点边距 10-90，防止字被切掉一半
        top: deterministicCss(deterministicUnit(i, 1) * 80 + 10, '%'),
        duration: deterministicCss(deterministicUnit(i, 2) * 20 + 25, 's'),
        delay: deterministicCss(deterministicUnit(i, 3) * 20, 's'),
      });
    }
    return generatedDanmakus;
  }, [siteConfig.danmakuList, siteTheme]);

  return (
    // 🌟 终极限制：去掉了 bottom-0，换成了 h-[30vh] 强制锁死容器高度！
    // 并且加上 z-0 确保它在卡片矩阵的后面
    <div className="fixed top-28 h-[30vh] left-0 right-0 overflow-hidden pointer-events-none z-0">
      {danmakus.map((item) => (
        <div
          key={item.id}
          className={`site-effect-danmaku absolute whitespace-nowrap font-bold tracking-wider select-none ${siteTheme === 'minimal' ? 'text-stone-600/10 dark:text-stone-100/[0.06] text-sm' : 'text-white/30 dark:text-white/10 text-lg'}`}
          style={{
            top: item.top,
            right: '-100%',
            animation: `float-left ${item.duration} linear ${item.delay} infinite`,
          }}
        >
          {item.text}
        </div>
      ))}

      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes float-left {
          0% {
            right: -100%;
            transform: translateX(100%);
          }
          100% {
            right: 100%;
            transform: translateX(-100%);
          }
        }
      `}} />
    </div>
  );
}
