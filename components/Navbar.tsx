"use client";

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, PanInfo } from 'framer-motion';
import { Moon, Settings2, Sun } from 'lucide-react';
import { useSiteConfig } from './SiteConfigProvider';
import { useTheme } from './ThemeProvider';

export default function Navbar() {
  const { siteTheme } = useTheme();
  return siteTheme === 'minimal' ? <MinimalNavbar /> : <FantasyNavbar />;
}

function FantasyNavbar() {
  const siteConfig = useSiteConfig();
  const { isDark, toggleTheme } = useTheme();
  const [showNav, setShowNav] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  // --- 🌟 物理引擎：菜单转动逻辑 ---
  const wheelRef = useRef<HTMLDivElement>(null);
  const rawRotation = useMotionValue(0);
  const smoothRotation = useSpring(rawRotation, { stiffness: 200, damping: 25 });
  const inverseRotation = useTransform(smoothRotation, (r) => -r);

  const handlePan = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!wheelRef.current) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const currX = info.point.x;
    const currY = info.point.y;
    const prevX = currX - info.delta.x;
    const prevY = currY - info.delta.y;
    const prevAngle = Math.atan2(prevY - centerY, prevX - centerX);
    const currAngle = Math.atan2(currY - centerY, currX - centerX);
    let deltaAngle = (currAngle - prevAngle) * (180 / Math.PI);
    if (deltaAngle > 180) deltaAngle -= 360;
    if (deltaAngle < -180) deltaAngle += 360;
    rawRotation.set(rawRotation.get() + deltaAngle);
  };

  // --- 🌟 物理引擎：手机端按钮拖拽逻辑 ---
  const dragY = useMotionValue(0);
  const [constraints, setConstraints] = useState({ top: 0, bottom: 0 });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const updateConstraints = () => {
        const vh = window.innerHeight;
        setConstraints({ top: -(vh / 2) + 80, bottom: (vh / 2) - 80 });
      };
      const initial = window.setTimeout(updateConstraints, 0);
      window.addEventListener('resize', updateConstraints, { passive: true });
      return () => { window.clearTimeout(initial); window.removeEventListener('resize', updateConstraints); };
    }
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen) rawRotation.set(0);
  }, [isMobileMenuOpen, rawRotation]);

  // 控制 PC 端导航栏
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY && currentScrollY > 80) {
        setShowNav(false);
      } else {
        setShowNav(true);
      }
      setLastScrollY(currentScrollY);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  const navLinks = [
    { name: '首页', href: '/' },
    { name: '项目', href: '/projects' },
    { name: '归档', href: '/timeline' },
    { name: '照片墙', href: '/photowall' },
    { name: '音乐', href: '/music' },
    { name: '灵境', href: '/tree' },
    { name: '说说', href: '/moments' },
    { name: '杂谈', href: '/chatter' },
    { name: '留言', href: '/guestbook' },
    { name: '友链', href: '/friends' },
    { name: '关于', href: '/about' },
  ];

  const mobileNavLinks = [
    ...navLinks,
    { name: '管理', href: '/admin/content' },
  ];

  return (
    <>
      {/* PC端导航栏 */}
      <header className={`hidden lg:block w-full fixed top-0 left-0 right-0 z-50 transition-all duration-500 border-b ${showNav ? 'translate-y-0' : '-translate-y-full'} bg-white/55 dark:bg-slate-900/60 backdrop-blur-xl border-white/30 dark:border-white/5 shadow-sm`}>
        <div className="w-full max-w-[1500px] mx-auto h-[72px] flex items-center justify-between gap-6 px-8 box-border">
          <Link href="/" className="shrink-0 text-2xl font-black text-slate-800 dark:text-white tracking-tighter hover:text-indigo-600 dark:hover:text-indigo-400 transition-all duration-300">
            {siteConfig.navTitle || siteConfig.authorName}
            <span className="text-indigo-500 mx-1">{siteConfig.navSuffix || 'の'}</span>
            {siteConfig.navAfter || '宝藏之地'}
          </Link>
          <div className="flex min-w-0 items-center gap-4">
          <nav className="flex items-center gap-4 text-sm font-bold xl:gap-6">
            {/* PC端依然使用全量的 navLinks */}
            {navLinks.map((link) => {
              const isActive = pathname === link.href || pathname === `${link.href}/`;
              return (
                <Link key={link.href} href={link.href} className={`relative py-1 transition-colors ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-200 hover:text-indigo-600'}`}>
                  {link.name}
                  {isActive && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-indigo-500 rounded-full animate-pulse"></span>}
                </Link>
              );
            })}
          </nav>
          <span className="h-5 w-px bg-slate-300/70 dark:bg-slate-600/70" />
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/admin/content" className="inline-flex h-10 items-center gap-2 rounded-full border border-indigo-200/80 bg-white/70 px-4 text-xs font-black text-indigo-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-50 dark:border-indigo-400/20 dark:bg-slate-800/80 dark:text-indigo-300 dark:hover:bg-indigo-950/60"><Settings2 size={15} />管理后台</Link>
            <button type="button" onClick={toggleTheme} className="grid h-10 w-10 place-items-center rounded-full border border-slate-200/80 bg-white/70 text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:text-indigo-600 dark:border-slate-600 dark:bg-slate-800/80 dark:text-amber-300" aria-label={isDark ? '切换到日间模式' : '切换到夜间模式'} title={isDark ? '切换到日间模式' : '切换到夜间模式'}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
          </div>
          </div>
        </div>
      </header>

      {/* 📱 手机端：可拖拽吸附的触发球 */}
      <div className="lg:hidden">
        <motion.button
          drag="y"
          dragConstraints={constraints}
          dragElastic={0.1}
          dragMomentum={false}
          style={{ y: dragY }}
          onClick={() => {
            if (Math.abs(dragY.getVelocity()) < 10) {
              setIsMobileMenuOpen(true);
            }
          }}
          className={`fixed top-1/2 right-0 -translate-y-1/2 w-12 h-28 bg-indigo-500/80 backdrop-blur-xl rounded-l-full shadow-[-5px_0_20px_rgba(99,102,241,0.4)] z-[60] flex items-center justify-center transition-all duration-500 border-y border-l border-white/30 touch-none ${isMobileMenuOpen ? 'translate-x-full opacity-0 pointer-events-none' : 'translate-x-0 opacity-100'}`}
        >
          <div className="flex flex-col gap-1.5 items-center justify-center mr-2">
            <div className="w-1.5 h-1.5 bg-white/90 rounded-full"></div>
            <div className="w-1.5 h-1.5 bg-white/90 rounded-full"></div>
            <div className="w-1.5 h-1.5 bg-white/90 rounded-full"></div>
          </div>
        </motion.button>

        {/* 2. 居中展开的巨型全圆转轴 */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[65]"
              />

              <motion.div
                initial={{ scale: 0.5, opacity: 0, rotate: -90 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.5, opacity: 0, rotate: 90 }}
                transition={{ type: 'spring', damping: 20, stiffness: 150 }}
                className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] z-[70] pointer-events-none"
              >
                <motion.div
                  ref={wheelRef}
                  style={{ rotate: smoothRotation }}
                  onPan={handlePan}
                  className="w-full h-full rounded-full border border-white/30 dark:border-slate-500/50 bg-white/40 dark:bg-slate-800/50 backdrop-blur-3xl shadow-[0_0_50px_rgba(0,0,0,0.3)] pointer-events-auto relative cursor-grab active:cursor-grabbing"
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-700 border-4 border-slate-300 dark:border-slate-500 flex items-center justify-center shadow-inner z-10">
                    <button onClick={() => setIsMobileMenuOpen(false)} className="w-12 h-12 rounded-full bg-indigo-500 flex items-center justify-center text-white font-black shadow-lg hover:bg-red-500 hover:rotate-90 transition-all duration-300 active:scale-95">
                      ✕
                    </button>
                  </div>

                  {/* 🌟 手机端轮盘渲染：使用过滤后的 mobileNavLinks */}
                  {mobileNavLinks.map((link, index) => {
                    const isActive = pathname === link.href || pathname === `${link.href}/`;
                    // 🌟 角度计算也会基于过滤后的长度，保证图标自动均匀排布！
                    const angle = index * (360 / mobileNavLinks.length);

                    return (
                      <div
                        key={link.href}
                        className="absolute top-1/2 left-1/2 w-14 h-14 -ml-7 -mt-7 flex items-center justify-center"
                        style={{
                          transform: `rotate(${angle}deg) translateY(-115px) rotate(${-angle}deg)`
                        }}
                      >
                        <motion.div style={{ rotate: inverseRotation }} className="w-full h-full">
                          <Link
                            href={link.href}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={`flex items-center justify-center w-full h-full rounded-full transition-all duration-300 ${
                              isActive 
                                ? 'bg-indigo-500 text-white shadow-[0_0_15px_rgba(99,102,241,0.8)] scale-110' 
                                : 'bg-white/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200 shadow-md hover:scale-110 border border-white/50 dark:border-slate-600'
                            }`}
                          >
                            <span className="text-[11px] font-black">{link.name}</span>
                          </Link>
                        </motion.div>
                      </div>
                    );
                  })}
                </motion.div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function MinimalNavbar() {
  const siteConfig = useSiteConfig();
  const pathname = usePathname();
  const { isDark, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const links = [
    ['首页', '/'], ['项目', '/projects'], ['归档', '/timeline'], ['照片墙', '/photowall'],
    ['音乐', '/music'], ['灵境', '/tree'], ['说说', '/moments'], ['杂谈', '/chatter'], ['留言', '/guestbook'],
    ['友链', '/friends'], ['关于', '/about'],
  ];

  return (
    <header className="minimal-navbar fixed inset-x-0 top-0 z-50 border-b border-stone-200/70 bg-[#fffaf4]/85 backdrop-blur-2xl dark:border-stone-800 dark:bg-stone-950/80">
      <div className="mx-auto flex h-[72px] max-w-[1500px] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-8">
        <Link href="/" className="minimal-brand shrink-0 whitespace-nowrap text-[clamp(1rem,5vw,1.5rem)] font-black tracking-tight text-stone-900 dark:text-stone-50" aria-label={`${siteConfig.navTitle || siteConfig.authorName}${siteConfig.navSuffix || '·'}${siteConfig.navAfter || '数字花园'}首页`}>
          <span>{siteConfig.navTitle || siteConfig.authorName}</span>
          <span className="mx-1 text-amber-600">{siteConfig.navSuffix || '·'}</span>
          <span>{siteConfig.navAfter || '数字花园'}</span>
        </Link>
        <nav className="hidden items-center gap-5 lg:flex xl:gap-7">
          {links.map(([name, href]) => {
            const active = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
            return <Link key={href} href={href} className={`relative py-2 text-sm font-bold transition ${active ? 'text-amber-700 dark:text-amber-400' : 'text-stone-600 hover:text-amber-700 dark:text-stone-300'}`}>{name}{active && <span className="absolute inset-x-1 -bottom-0.5 h-0.5 rounded-full bg-amber-500" />}</Link>;
          })}
          <span className="h-5 w-px bg-stone-300 dark:bg-stone-700" />
          <Link href="/admin/content" className="inline-flex h-10 items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 text-xs font-black text-amber-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-100 dark:border-amber-700/40 dark:bg-amber-950/50 dark:text-amber-300"><Settings2 size={15} />管理后台</Link>
          <button type="button" onClick={toggleTheme} className="grid h-10 w-10 place-items-center rounded-full border border-stone-200 bg-white/75 text-stone-600 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:text-amber-600 dark:border-stone-700 dark:bg-stone-900/75 dark:text-amber-300" aria-label={isDark ? '切换到日间模式' : '切换到夜间模式'} title={isDark ? '切换到日间模式' : '切换到夜间模式'}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </nav>
        <button type="button" onClick={() => setOpen(value => !value)} className="rounded-xl border border-stone-200 px-3 py-2 text-sm font-bold text-stone-700 dark:border-stone-700 dark:text-stone-200 lg:hidden" aria-expanded={open}>菜单</button>
      </div>
      {open && (
        <nav className="grid grid-cols-4 gap-2 border-t border-stone-200/70 bg-[#fffaf4] p-4 dark:border-stone-800 dark:bg-stone-950 lg:hidden">
          {links.map(([name, href]) => <Link key={href} href={href} onClick={() => setOpen(false)} className="rounded-xl px-2 py-3 text-center text-xs font-bold text-stone-700 hover:bg-amber-100 dark:text-stone-200 dark:hover:bg-stone-800">{name}</Link>)}
          <Link href="/admin/content" onClick={() => setOpen(false)} className="flex items-center justify-center gap-1 rounded-xl bg-amber-100 px-2 py-3 text-xs font-black text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"><Settings2 size={14} />管理</Link>
          <button type="button" onClick={toggleTheme} className="flex items-center justify-center rounded-xl px-2 py-3 text-amber-700 dark:text-amber-400" aria-label={isDark ? '切换到日间模式' : '切换到夜间模式'}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </nav>
      )}
    </header>
  );
}
