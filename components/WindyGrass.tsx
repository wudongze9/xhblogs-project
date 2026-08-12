"use client";
import { useMemo } from 'react';
import { useTheme } from './ThemeProvider';
import { deterministicCss, deterministicUnit } from '@/lib/deterministic-random';

interface WildBlade { id: number; height: string; width: string; outerWidth: string; delay: string; duration: string; opacity: string; left: string; isLeftCurve: boolean; }

export default function WindyGrass() {
  // 订阅日夜状态
  const { isDark, siteTheme } = useTheme();

  const blades = useMemo<WildBlade[]>(() => {
    const count = siteTheme === 'minimal' ? 36 : 150;
    const generated: WildBlade[] = Array.from({ length: count }).map((_, i) => ({
      id: i,
      height: deterministicCss(30 + deterministicUnit(i, 0) * 50, 'px'),
      width: deterministicCss(1 + deterministicUnit(i, 1) * 2, 'px'),
      outerWidth: deterministicCss((1 + deterministicUnit(i, 1) * 2) * 4, 'px'),
      delay: deterministicCss(deterministicUnit(i, 2) * -10, 's'),
      duration: deterministicCss(3 + deterministicUnit(i, 3) * 4, 's'),
      opacity: deterministicCss(0.2 + deterministicUnit(i, 4) * 0.4),
      left: deterministicCss((i / count) * 100 + (deterministicUnit(i, 5) - 0.5) * 0.5, '%'),
      isLeftCurve: deterministicUnit(i, 6) > 0.5
    }));
    return generated;
  }, [siteTheme]);

  if (siteTheme === 'minimal') {
    return (
      <div className="minimal-bottom-ambience fixed inset-x-0 bottom-0 z-[8] h-24 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="minimal-bottom-glow" />
        <svg className="minimal-bottom-wave-track is-soft" viewBox="0 0 2880 110" preserveAspectRatio="none">
          <path d="M0 70 C240 24 480 96 720 58 C960 20 1200 92 1440 70 C1680 24 1920 96 2160 58 C2400 20 2640 92 2880 70 L2880 110 L0 110 Z" />
        </svg>
        <svg className="minimal-bottom-wave-track is-ribbon" viewBox="0 0 2880 110" preserveAspectRatio="none">
          <path d="M0 82 C240 108 480 48 720 80 C960 108 1200 48 1440 82 C1680 108 1920 48 2160 80 C2400 108 2640 48 2880 82 L2880 110 L0 110 Z" />
        </svg>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 left-0 w-full h-32 pointer-events-none z-10 overflow-hidden transition-colors duration-1000">
      <style>{`@keyframes swayWildGrass { 0% { transform: rotate(-5deg); } 100% { transform: rotate(15deg); } }`}</style>
      {blades.map(blade => (
        <div key={blade.id} className="site-effect-grass absolute bottom-0 origin-bottom flex items-end"
             style={{ left: blade.left, height: blade.height, width: blade.outerWidth, opacity: blade.opacity,
             animation: `swayWildGrass ${blade.duration} ease-in-out infinite alternate`, animationDelay: blade.delay }}>
          <div
            // 白天变绿，晚上变白
            className={`w-full h-full transition-all duration-1000 ${isDark ? 'bg-gradient-to-t from-white/80 to-transparent' : 'bg-gradient-to-t from-emerald-500/80 to-transparent'}`}
            style={{ width: blade.width, borderRadius: blade.isLeftCurve ? '100% 0 0 100%' : '0 100% 100% 0', transform: blade.isLeftCurve ? 'translateX(50%)' : 'translateX(-50%)' }}
          ></div>
        </div>
      ))}
    </div>
  );
}
