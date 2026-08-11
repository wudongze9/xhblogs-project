'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronRight, FileText, FolderKanban, MessageCircle, RadioTower, Rocket, Search, ShipWheel, X } from 'lucide-react';
import type { TreeOverview, TreeRecord } from '@/lib/cms-types';

type Zone = 'post' | 'chatter' | 'moment' | 'message' | 'collection';

const zones: Array<{ id: Zone; label: string; sub: string; left: string; top: string; icon: typeof Rocket }> = [
  { id: 'post', label: '研究甲板', sub: '深度文章', left: '28%', top: '66%', icon: FileText },
  { id: 'chatter', label: '通讯舰岛', sub: '杂谈随笔', left: '66%', top: '34%', icon: MessageCircle },
  { id: 'moment', label: '观测雷达', sub: '说说记录', left: '79%', top: '18%', icon: RadioTower },
  { id: 'message', label: '访客接收舱', sub: '访客留言', left: '80%', top: '69%', icon: ShipWheel },
  { id: 'collection', label: '机库收藏', sub: '相册 · 项目 · 友链', left: '44%', top: '82%', icon: FolderKanban },
];

function matchesZone(record: TreeRecord, zone: Zone) {
  return zone === 'collection' ? ['album', 'project', 'friend'].includes(record.type) : record.type === zone;
}

type ProjectedPoint = { x: number; y: number; z: number; phase: number };

function PointCloudShip({ onReady, onError, reduced, active }: { onReady: () => void; onError: () => void; reduced: boolean; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  const reducedRef = useRef(reduced);
  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => { reducedRef.current = reduced; }, [reduced]);
  useEffect(() => {
    const controller = new AbortController();
    let animation = 0;
    let resizeObserver: ResizeObserver | null = null;
    let points: ProjectedPoint[] = [];
    let lastFrame = 0;
    let bounds = { minX: 0, maxX: 1, minY: 0, maxY: 1 };

    const render = (time = 0) => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext('2d');
      if (!canvas || !context || !points.length) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, rect.width < 768 ? 1 : 1.25);
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      const scale = Math.min(width * .58 / Math.max(1, bounds.maxX - bounds.minX), height * .72 / Math.max(1, bounds.maxY - bounds.minY));
      const centerX = width * .5 - ((bounds.minX + bounds.maxX) / 2) * scale;
      const centerY = height * .49 + ((bounds.minY + bounds.maxY) / 2) * scale;
      const floatY = reducedRef.current ? 0 : Math.sin(time * .0013) * 5;
      const styles = getComputedStyle(canvas);
      const particleColor = styles.getPropertyValue('--carrier-particle-rgb').trim() || '125,211,252';
      const accentColor = styles.getPropertyValue('--carrier-particle-accent-rgb').trim() || '196,181,253';
      const paths = Array.from({ length: 8 }, () => new Path2D());
      context.globalCompositeOperation = 'lighter';
      for (const point of points) {
        const pulse = reducedRef.current ? .66 : .18 + ((Math.sin(time * .0032 + point.phase) + 1) / 2) * .58;
        const depth = Math.max(0, Math.min(1, (point.z + 5) / 10));
        const radius = .5 + depth * .68;
        const colorOffset = point.phase > 5.45 ? 4 : 0;
        const alphaBucket = Math.min(3, Math.floor(pulse * 4));
        paths[colorOffset + alphaBucket].arc(centerX + point.x * scale, centerY - point.y * scale + floatY, radius, 0, Math.PI * 2);
      }
      const alphas = [.24, .4, .58, .76];
      for (let index = 0; index < paths.length; index += 1) {
        context.fillStyle = `rgba(${index < 4 ? particleColor : accentColor},${alphas[index % 4]})`;
        context.fill(paths[index]);
      }
      context.globalCompositeOperation = 'source-over';
    };

    const tick = (time: number) => {
      if (activeRef.current && time - lastFrame >= 42) { render(time); lastFrame = time; }
      if (!reducedRef.current) animation = requestAnimationFrame(tick);
    };

    fetch('/spaceship.bin', { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('帝江号模型加载失败');
      return response.arrayBuffer();
    }).then(buffer => {
      const raw = new Float32Array(buffer);
      const count = Math.floor(raw.length / 3);
      if (!count) throw new Error('帝江号模型数据为空');
      let centerX = 0, centerY = 0, centerZ = 0;
      for (let index = 0; index < count * 3; index += 3) { centerX += raw[index]; centerY += raw[index + 1]; centerZ += raw[index + 2]; }
      centerX /= count; centerY /= count; centerZ /= count;
      let radius = 0;
      for (let index = 0; index < count * 3; index += 3) {
        raw[index] -= centerX; raw[index + 1] -= centerY; raw[index + 2] -= centerZ;
        radius = Math.max(radius, Math.hypot(raw[index], raw[index + 1], raw[index + 2]));
      }
      const normalize = radius ? 5 / radius : 1;
      const stride = Math.max(1, Math.ceil(count / (window.innerWidth < 768 ? 8000 : 18000)));
      const rx = Math.PI / .9, ry = -.2, rz = 3;
      const sinX = Math.sin(rx), cosX = Math.cos(rx), sinY = Math.sin(ry), cosY = Math.cos(ry), sinZ = Math.sin(rz), cosZ = Math.cos(rz);
      points = [];
      for (let index = 0; index < count; index += stride) {
        const offset = index * 3;
        const x0 = raw[offset] * normalize, y0 = raw[offset + 1] * normalize, z0 = raw[offset + 2] * normalize;
        const x1 = x0, y1 = y0 * cosX - z0 * sinX, z1 = y0 * sinX + z0 * cosX;
        const x2 = x1 * cosY + z1 * sinY, y2 = y1, z2 = -x1 * sinY + z1 * cosY;
        const x3 = x2 * cosZ - y2 * sinZ, y3 = x2 * sinZ + y2 * cosZ;
        const seeded = Math.sin((index + 1) * 12.9898) * 43758.5453;
        points.push({ x: x3, y: y3, z: z2, phase: (seeded - Math.floor(seeded)) * Math.PI * 2 });
      }
      bounds = points.reduce((result, point) => ({
        minX: Math.min(result.minX, point.x), maxX: Math.max(result.maxX, point.x),
        minY: Math.min(result.minY, point.y), maxY: Math.max(result.maxY, point.y),
      }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
      resizeObserver = new ResizeObserver(() => render(performance.now()));
      if (canvasRef.current) resizeObserver.observe(canvasRef.current);
      render(performance.now());
      onReady();
      if (!reducedRef.current) animation = requestAnimationFrame(tick);
    }).catch(error => { if (error?.name !== 'AbortError') onError(); });
    return () => { controller.abort(); cancelAnimationFrame(animation); resizeObserver?.disconnect(); };
  }, [onError, onReady]);

  return <canvas ref={canvasRef} className="carrier-point-canvas" aria-label="帝江号原版粒子舰船" />;
}

function CarrierFallback({ reason }: { reason: 'mobile' | 'reduced' | 'error' }) {
  const label = reason === 'error' ? '点云模型暂不可用，已切换节能视图' : reason === 'mobile' ? '移动端节能视图' : '已减少动态效果';
  return <div className="carrier-fallback" role="img" aria-label="帝江号舰船等距示意图"><div className="carrier-fallback-glow" /><div className="carrier-fallback-island" /><div className="carrier-fallback-deck"><i /><i /><i /></div><div className="carrier-fallback-hull" /><span>{label}</span></div>;
}

export default function DijiangModel({ overview }: { overview: TreeOverview }) {
  const [zone, setZone] = useState<Zone | null>(null);
  const [query, setQuery] = useState('');
  const [reduced, setReduced] = useState(false);
  const [modelError, setModelError] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const viewport = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    const initialCheck = window.setTimeout(update, 0);
    const visibility = () => setPageVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', visibility);
    media.addEventListener('change', update);
    const observer = new IntersectionObserver(entries => setInView(entries[0]?.isIntersecting !== false), { rootMargin: '180px' });
    if (viewport.current) observer.observe(viewport.current);
    return () => { window.clearTimeout(initialCheck); observer.disconnect(); document.removeEventListener('visibilitychange', visibility); media.removeEventListener('change', update); };
  }, []);

  const records = useMemo(() => zone ? overview.records.filter(record => matchesZone(record, zone) && `${record.title} ${record.description} ${record.author || ''}`.toLowerCase().includes(query.trim().toLowerCase())) : [], [overview.records, zone, query]);
  const active = zone ? zones.find(item => item.id === zone) : null;

  function chooseZone(next: Zone) { setZone(next); setQuery(''); }
  function closeDrawer() { setZone(null); setQuery(''); }
  const handleModelReady = useCallback(() => setModelReady(true), []);
  const handleModelError = useCallback(() => setModelError(true), []);

  return <section className="carrier-workspace" aria-labelledby="carrier-title">
    <header className="tree-stage-heading carrier-heading"><div><span className="tree-kicker">DIJIANG INTERSTELLAR ARCHIVE</span><h2 id="carrier-title"><Rocket />帝江号舰船</h2><p>原版粒子舰体承载本月档案；选择信标即可打开对应舱区。</p></div><span className="carrier-status"><i />航行稳定 · {overview.month}</span></header>
    <div className={`carrier-console ${active ? 'drawer-open' : ''}`}>
      <div className="carrier-viewport" ref={viewport}>
        <div className="carrier-scanline" /><div className="carrier-route carrier-route-one" /><div className="carrier-route carrier-route-two" />
        {!modelError && <PointCloudShip reduced={reduced} active={inView && pageVisible} onReady={handleModelReady} onError={handleModelError} />}
        {modelError && <CarrierFallback reason="error" />}
        {!modelError && !modelReady && <div className="carrier-loading"><Rocket />正在唤醒帝江号点云核心…</div>}
        <div className="carrier-hotspots">{zones.map(item => { const Icon = item.icon; const count = overview.records.filter(record => matchesZone(record, item.id)).length; return <button key={item.id} style={{ left: item.left, top: item.top }} className={zone === item.id ? 'active' : ''} onClick={() => chooseZone(item.id)}><span><Icon /></span><strong>{item.label}</strong><small>{count} 份档案</small></button>; })}</div>
        <div className="carrier-legend"><span><i />帝江号 · 航行姿态稳定</span><span>{modelError ? '节能档案视图' : '原版点云 · 点击信标打开档案'}</span></div>
      </div>

      <div className="carrier-mobile-zones">{zones.map(item => { const Icon = item.icon; const count = overview.records.filter(record => matchesZone(record, item.id)).length; return <button key={item.id} className={zone === item.id ? 'active' : ''} onClick={() => chooseZone(item.id)}><Icon /><span><strong>{item.label}</strong><small>{count} 份档案</small></span></button>; })}</div>

      <AnimatePresence>{active && <motion.aside className="carrier-drawer" initial={{ x: '105%', opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '105%', opacity: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 30 }}>
        <header><div><span className="tree-kicker">ACTIVE MODULE</span><h3>{active.label}</h3><p>{active.sub} · {records.length} 条</p></div><button onClick={closeDrawer} aria-label="关闭档案"><X /></button></header>
        <label className="carrier-search"><Search /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索标题、描述或访客…" /></label>
        <div className="carrier-records">{records.length ? records.map(record => <Link key={record.id} href={record.href} className="carrier-record"><div className="carrier-record-icon">{record.image ? <img src={record.image} alt="" loading="lazy" decoding="async" /> : <Camera />}</div><div><span>{record.type === 'message' ? (record.source === 'github' ? 'GitHub' : '本站') : record.type}</span><strong>{record.title}</strong><p>{record.description}</p><time>{record.date.slice(0, 16).replace('T', ' ')}</time></div><ChevronRight /></Link>) : <div className="tree-empty">这个舱区在 {overview.month} 尚无档案。</div>}</div>
      </motion.aside>}</AnimatePresence>
    </div>
  </section>;
}
