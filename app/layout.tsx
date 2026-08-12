import 'katex/dist/katex.min.css';
import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Serif_SC } from "next/font/google";
import "./globals.css";
import "./admin.css";
import { ThemeProvider } from "../components/ThemeProvider";
import BackgroundEffects from "../components/BackgroundEffects";
import { MusicProvider } from "../components/MusicProvider";
import FloatingPlayer from "../components/FloatingPlayer";
import { getPublicRuntimeSiteConfig } from '@/lib/site-config-store';
import { SiteConfigProvider } from '@/components/SiteConfigProvider';
import ClickEffect from "../components/ClickEffect";
import SiteBackground from "../components/SiteBackground";
import GlobalToolbox from "../components/GlobalToolbox";
import SplashScreen from "../components/SplashScreen";
import CyberCat from '../components/CyberCat';
import DanmakuBackground from '../components/DanmakuBackground';

import MobileBackButton from '../components/MobileBackButton';
import SiteThemeFloatingToggle from '@/components/SiteThemeFloatingToggle';
import ThemeOnly from '@/components/ThemeOnly';

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const notoSerif = Noto_Serif_SC({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-serif",
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const runtimeConfig = getPublicRuntimeSiteConfig();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return {
    metadataBase: new URL(siteUrl),
    title: runtimeConfig.title,
    description: runtimeConfig.bio,
    alternates: { canonical: '/' },
    openGraph: { type: 'website', url: '/', title: runtimeConfig.title, description: runtimeConfig.bio, images: runtimeConfig.defaultPostCover ? [runtimeConfig.defaultPostCover] : [] },
    icons: {
      icon: runtimeConfig.faviconUrl,
      apple: runtimeConfig.faviconUrl,
    },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const runtimeConfig = getPublicRuntimeSiteConfig();

  return (
    <html lang="zh-CN" className={`${geistSans.variable} ${geistMono.variable} ${notoSerif.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <style
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
              #app-mount-root { opacity: 0; visibility: hidden; pointer-events: none; }
              html.splash-seen #app-mount-root { opacity: 1 !important; visibility: visible !important; pointer-events: auto !important; }
            `
          }}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var siteTheme = localStorage.getItem('xhblogs-site-theme') === 'minimal' ? 'minimal' : 'fantasy';
                document.documentElement.dataset.siteTheme = siteTheme;
                if (sessionStorage.getItem('hasSeenSplash') === 'true') {
                  document.documentElement.classList.add('splash-seen');
                }
                if (siteTheme === 'minimal') document.documentElement.classList.add('splash-seen');
              } catch (e) {}
            `
          }}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                var effectLevel = reduceMotion ? 'static' : (window.innerWidth < 768 || (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'high');
                document.documentElement.classList.add('effects-' + effectLevel);
              } catch (e) {}
            `
          }}
        />
      </head>

      <body className="w-screen overflow-x-hidden min-h-full flex flex-col relative transition-colors duration-1000 bg-slate-50 dark:bg-slate-950 font-serif">
        <SiteConfigProvider config={runtimeConfig}>
          <ThemeProvider>

          <ThemeOnly theme="fantasy"><SplashScreen /></ThemeOnly>

          <MusicProvider>
            <div id="app-mount-root" className="flex-1 flex flex-col transition-opacity duration-1000">
              <SiteBackground />

              <div className="hidden md:block absolute inset-0 w-full h-full pointer-events-none">
                <BackgroundEffects />
              </div>

              <div className="hidden md:block">
                <DanmakuBackground />
              </div>

              <div className="relative z-10 flex-1 flex flex-col">
                {children}
              </div>

              <div className="hidden md:block">
                <FloatingPlayer />
              </div>

              <div className="hidden md:block">
                <GlobalToolbox />
              </div>

              <div className="md:hidden block">
                <MobileBackButton />
              </div>

              <div className="hidden md:block">
                <ClickEffect />
              </div>
              <SiteThemeFloatingToggle />
            </div>

            <style suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `
              @keyframes gradientMove { 
                0% { background-position: 0% 50%; } 
                50% { background-position: 100% 50%; } 
                100% { background-position: 0% 50%; } 
              }
            `}} />
          </MusicProvider>

          <div className="hidden md:block">
            <CyberCat />
          </div>

          </ThemeProvider>
        </SiteConfigProvider>
      </body>
    </html>
  );
}
