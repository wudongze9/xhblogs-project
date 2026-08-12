'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Beaker, CalendarDays, Camera, FileText, Flame, MessageCircle, Rocket, ScrollText, Sparkles, X } from 'lucide-react';
import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import AlchemyLab from './AlchemyLab';
import DijiangModel from './DijiangModel';
import TreeCommunications from './TreeCommunications';
import type { TreeAchievement, TreeOverview } from '@/lib/cms-types';
import './tree.css';

type Mode = 'alchemy' | 'carrier';

const achievementIcons: Record<TreeAchievement['group'], typeof Award> = {
  level: Award,
  post: FileText,
  chatter: ScrollText,
  moment: MessageCircle,
  photo: Camera,
  friend: Sparkles,
};

export default function CreativeWorkshopClient({ initialOverview }: { initialOverview: TreeOverview }) {
  const [mode, setMode] = useState<Mode>('alchemy');
  const [overview, setOverview] = useState(initialOverview);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem('xhblogs-tree-mode');
    if (saved === 'carrier' || saved === 'alchemy') setMode(saved);
  }, []);

  function changeMode(next: Mode) {
    setMode(next);
    window.localStorage.setItem('xhblogs-tree-mode', next);
  }

  async function changeMonth(month: string) {
    if (month === overview.month) return;
    setLoadingMonth(true);
    try {
      const response = await fetch(`/api/tree/overview?month=${encodeURIComponent(month)}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('无法读取该月份的忆航档案');
      setOverview(await response.json());
    } finally {
      setLoadingMonth(false);
    }
  }

  const stats = [
    { label: '文章', value: overview.stats.post, icon: FileText },
    { label: '杂谈', value: overview.stats.chatter, icon: ScrollText },
    { label: '说说', value: overview.stats.moment, icon: MessageCircle },
    { label: '照片', value: overview.stats.photo, icon: Camera },
    { label: '留言', value: overview.stats.message, icon: Sparkles },
  ];

  return (
    <div className="tree-page min-h-screen relative pb-32 overflow-x-hidden">
      <Navbar />
      <PageTransition>
        <main className="tree-shell">
          <section className="tree-command-card" aria-label="忆航星域档案">
            <div className="tree-command-title">
              <span className="tree-kicker">MEMORY VOYAGE ARCHIVE</span>
              <h1><Sparkles />忆航星域</h1>
              <p>让创作凝结为忆晶，由帝江号载入星图，在时间航迹中持续生长。</p>
            </div>

            <div className="tree-command-progress">
              <div className="tree-rank"><span>LV.</span><strong>{overview.level}</strong></div>
              <div>
                <div className="tree-progress-line"><strong>{overview.title}</strong><span>{overview.remainingExp} / {overview.expNeededForNextLevel} EXP</span></div>
                <div className="tree-progress"><i style={{ width: `${overview.progressPercent}%` }} /></div>
                <small><Flame />连续创作 {overview.streakDays} 天 · 今日 +{overview.todayExp} EXP</small>
              </div>
            </div>

            <div className="tree-command-stats">
              {stats.map(item => {
                const Icon = item.icon;
                return <div key={item.label}><Icon /><strong>{item.value}</strong><span>{item.label}</span></div>;
              })}
            </div>

            <div className="tree-command-actions">
              <div className="tree-mode-switch" aria-label="忆航星域模式">
                <button className={mode === 'alchemy' ? 'active' : ''} onClick={() => changeMode('alchemy')}><Beaker />忆晶培育舱</button>
                <button className={mode === 'carrier' ? 'active' : ''} onClick={() => changeMode('carrier')}><Rocket />帝江号档案舰</button>
              </div>
              <label className="tree-month-select"><CalendarDays /><select aria-label="航行月份" value={overview.month} disabled={loadingMonth} onChange={event => changeMonth(event.target.value)}>{overview.availableMonths.map(month => <option key={month}>{month}</option>)}</select></label>
              <button className="tree-codex-button" onClick={() => setCatalogOpen(true)}><Award />徽章图鉴</button>
            </div>
          </section>

          <AnimatePresence mode="wait">
            <motion.div key={mode} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .24 }} className="tree-mode-content">
              {mode === 'alchemy' ? <AlchemyLab overview={overview} /> : <DijiangModel overview={overview} />}
            </motion.div>
          </AnimatePresence>

          <TreeCommunications month={overview.month} />
        </main>
      </PageTransition>

      {catalogOpen && <div className="tree-modal-backdrop" role="presentation" onMouseDown={() => setCatalogOpen(false)}><div className="tree-modal" role="dialog" aria-modal="true" aria-label="徽章图鉴" onMouseDown={event => event.stopPropagation()}><header><div><span className="tree-kicker">ACHIEVEMENT CODEX</span><h2>徽章图鉴</h2><p>徽章由真实发布、照片收藏和友链记录自动解锁。</p></div><button onClick={() => setCatalogOpen(false)} aria-label="关闭"><X /></button></header><div className="achievement-grid">{overview.achievements.map(badge => { const Icon = achievementIcons[badge.group]; const progress = Math.min(100, badge.target ? badge.current / badge.target * 100 : 0); return <article key={badge.id} className={badge.unlockedAt ? 'unlocked' : 'locked'}><div className="achievement-icon"><Icon /></div><div><strong>{badge.title}</strong><p>{badge.condition}</p><div className="achievement-progress"><i style={{ width: `${progress}%` }} /></div><small>{Math.min(badge.current, badge.target)}/{badge.target}{badge.unlockedAt ? ` · ${badge.unlockedAt.slice(0, 10)} 解锁` : ''}</small></div></article>; })}</div></div></div>}
    </div>
  );
}
