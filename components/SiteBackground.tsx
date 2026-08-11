'use client';

import { usePathname } from 'next/navigation';
import BackgroundSlider from './BackgroundSlider';
import { useSiteConfig } from './SiteConfigProvider';
import { useTheme } from './ThemeProvider';

export default function SiteBackground() {
  const pathname = usePathname();
  const config = useSiteConfig();
  const { siteTheme } = useTheme();

  // CMS has its own visual system and must never inherit public-page backgrounds.
  if (pathname.startsWith('/admin')) return null;

  if (siteTheme === 'fantasy') {
    return <div className="fixed inset-0 z-[-1] pointer-events-none overflow-hidden" aria-hidden>
      {!config.useGradient && <BackgroundSlider className="z-0" />}
      <div className="absolute inset-0 z-[1] bg-white/30 dark:bg-slate-900/40 backdrop-blur-md transition-colors duration-1000" />
      <div className="absolute inset-0 z-[2] opacity-60 dark:opacity-20 mix-blend-color transition-opacity duration-1000 transform-gpu" style={{ background: `linear-gradient(-45deg, ${config.themeColors.join(', ')})`, backgroundSize: '400% 400%', animation: 'gradientMove 15s ease infinite' }} />
      <div className="absolute top-[-10%] left-[-10%] z-[3] w-[40%] h-[40%] bg-white/40 dark:bg-indigo-900/20 blur-[100px] rounded-full md:mix-blend-overlay" />
      <div className="absolute bottom-[-10%] right-[-10%] z-[3] w-[40%] h-[40%] bg-indigo-400/30 dark:bg-purple-900/30 blur-[100px] rounded-full md:mix-blend-overlay" />
    </div>;
  }

  // The minimal homepage keeps the original cream canvas and a single hero image.
  if (pathname === '/') return <div className="minimal-page-background fixed inset-0 z-[-1] pointer-events-none" aria-hidden />;

  // Other minimal public pages retain the full-screen rotating background.
  return <div className="fixed inset-0 z-[-1] pointer-events-none overflow-hidden" aria-hidden>
    {!config.useGradient && <BackgroundSlider className="z-0" />}
    <div className="minimal-page-background-over-image absolute inset-0 z-[1]" />
  </div>;
}
