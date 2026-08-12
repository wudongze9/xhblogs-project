'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { FlaskConical, Sparkles } from 'lucide-react';
import type { TreeOverview, TreeRecord } from '@/lib/cms-types';

const labels: Partial<Record<TreeRecord['type'], string>> = {
  post: '深度文章',
  chatter: '杂谈随笔',
  moment: '瞬间思绪',
};

function MemoryFlask({ record }: { record: TreeRecord }) {
  const [active, setActive] = useState(false);
  const color = record.type === 'post' ? '#3b82f6' : record.type === 'chatter' ? '#f59e0b' : '#10b981';
  const fillHeight = 58 + (record.title.length % 24);
  return (
    <motion.div className="memory-flask-wrap original-flask-wrap" whileHover={{ y: -10, scale: 1.15 }} onHoverStart={() => setActive(true)} onHoverEnd={() => setActive(false)} style={{ '--flask-color': color } as React.CSSProperties}>
      <Link href={record.href} className="original-memory-flask" aria-label={`${labels[record.type]}：${record.title}`} onFocus={() => setActive(true)} onBlur={() => setActive(false)}>
        <AnimatePresence>{active && <motion.span className="original-flask-aura" initial={{ opacity: 0, y: 0, scale: .5 }} animate={{ opacity: .8, y: -30, scale: 1.5 }} exit={{ opacity: 0, y: -10, scale: .8 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }} />}</AnimatePresence>
        <motion.span className="original-flask-cork" animate={{ y: active ? -14 : 0, x: active ? 12 : 0, rotate: active ? 45 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }} />
        <span className="original-flask-glass">
          <span className="original-flask-liquid" style={{ height: `${fillHeight}%` }}>
            <svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><path className="original-wave wave-one" d="M 0 15 Q 25 5 50 15 T 100 15 T 150 15 T 200 15 L 200 100 L 0 100 Z" /><path className="original-wave wave-two" d="M 0 20 Q 25 30 50 20 T 100 20 T 150 20 T 200 20 L 200 100 L 0 100 Z" /></svg>
            <i /><i />
          </span>
          <span className="original-flask-highlight" />
        </span>
        <span className="original-flask-outline" />
      </Link>
      <div className={`flask-tooltip ${active ? 'visible' : ''}`} role="tooltip"><span>{labels[record.type]}</span><strong>{record.title}</strong><p>{record.description || '点击打开这份记忆'}</p><time>{record.date.slice(0, 10)}</time></div>
    </motion.div>
  );
}

function VisitorNote({ record, index }: { record: TreeRecord; index: number }) {
  return <a href={record.href || '/guestbook'} className={`alchemy-sticky note-${index % 4}`}><strong>{record.author || '匿名访客'}</strong><p>{record.description}</p><time>{record.date.slice(5, 10)}</time></a>;
}

export default function AlchemyLab({ overview }: { overview: TreeOverview }) {
  const creative = useMemo(() => overview.records.filter(record => record.type === 'post' || record.type === 'chatter' || record.type === 'moment'), [overview.records]);
  const messages = useMemo(() => overview.records.filter(record => record.type === 'message').slice(0, 4), [overview.records]);
  const shelves = useMemo(() => {
    const result: TreeRecord[][] = [];
    for (let index = 0; index < creative.length; index += 6) result.push(creative.slice(index, index + 6));
    return result;
  }, [creative]);

  return <section className="alchemy-workspace" aria-labelledby="alchemy-title">
    <header className="tree-stage-heading"><div><span className="tree-kicker">MEMORY CRYSTAL NURSERY</span><h2 id="alchemy-title"><FlaskConical />忆晶培育舱</h2><p>{overview.month} 的文章、杂谈与说说，在这里凝结为会呼吸的忆晶。</p></div><span className="tree-stage-count">{creative.length} 枚忆晶</span></header>

    <div className="alchemy-cabinet">
      <div className="alchemy-cabinet-top"><span>YIHANG · MEMORY CRYSTAL VAULT</span><i /></div>
      {shelves.length ? shelves.map((records, shelfIndex) => <div className="alchemy-shelf-row" key={`${overview.month}-${shelfIndex}`}>
        <div className="alchemy-flasks">{records.map(record => <MemoryFlask key={record.id} record={record} />)}</div>
        <div className="alchemy-wood-shelf"><i /><i /></div>
      </div>) : <div className="alchemy-empty"><Sparkles /><strong>本月还没有凝结忆晶</strong><p>发布文章、杂谈或说说后，第一枚忆晶会自动出现在培育架上。</p><div className="empty-shelf"><i /><i /><i /></div></div>}

      {messages.length > 0 && <aside className="alchemy-notes" aria-label="访客便签"><span className="tree-kicker">VISITOR NOTES</span><div>{messages.map((record, index) => <VisitorNote key={record.id} record={record} index={index} />)}</div></aside>}
    </div>
  </section>;
}
