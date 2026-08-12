'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Camera, ChevronRight, FileText, FolderKanban, Hand, MessageCircle, RadioTower, Rocket, ShipWheel } from 'lucide-react';
import type { TreeOverview, TreeRecord } from '@/lib/cms-types';

type Zone = 'post' | 'chatter' | 'moment' | 'message' | 'collection';

const zones: Array<{ id: Zone; label: string; sub: string; marker: string; icon: typeof Rocket }> = [
  { id: 'post', label: '研究甲板', sub: '深度文章', marker: 'archive-zone-post', icon: FileText },
  { id: 'chatter', label: '通讯舰岛', sub: '杂谈随笔', marker: 'archive-zone-chatter', icon: MessageCircle },
  { id: 'moment', label: '观测雷达', sub: '说说记录', marker: 'archive-zone-moment', icon: RadioTower },
  { id: 'message', label: '访客接收舱', sub: '访客留言', marker: 'archive-zone-message', icon: ShipWheel },
  { id: 'collection', label: '机库收藏', sub: '相册 · 项目 · 友链', marker: 'archive-zone-collection', icon: FolderKanban },
];

function matchesZone(record: TreeRecord, zone: Zone) {
  return zone === 'collection' ? ['album', 'project', 'friend'].includes(record.type) : record.type === zone;
}

export default function DijiangModel({ overview }: { overview: TreeOverview }) {
  const [zone, setZone] = useState<Zone>('post');
  const active = zones.find(item => item.id === zone) || zones[0];
  const records = useMemo(() => overview.records.filter(record => matchesZone(record, zone)), [overview.records, zone]);

  return <section className="carrier-workspace" aria-labelledby="carrier-title">
    <header className="tree-stage-heading carrier-heading"><div><span className="tree-kicker">DIJIANG MEMORY ARCHIVE</span><h2 id="carrier-title"><Rocket />帝江号档案舰</h2><p>承载本月创作与访客讯号；选择舱区，即可沿舰体航迹查阅档案。</p></div><span className="carrier-status"><i />航行稳定 · {overview.month}</span></header>

    <div className="archive-carrier-console">
      <nav className="archive-zone-rail" aria-label="档案舰舱区">
        <div className="archive-zone-rail-title"><span>DECK INDEX</span><strong>舱区索引</strong></div>
        {zones.map(item => {
          const Icon = item.icon;
          const count = overview.records.filter(record => matchesZone(record, item.id)).length;
          return <button key={item.id} className={zone === item.id ? 'active' : ''} onClick={() => setZone(item.id)} aria-pressed={zone === item.id}><Icon /><span><strong>{item.label}</strong><small>{count} 份档案</small></span><ChevronRight /></button>;
        })}
        <div className="archive-zone-help"><Hand /><span><strong>选择舱区</strong><small>高亮舰体模块并读取档案</small></span></div>
      </nav>

      <div className="archive-carrier-stage">
        <Image src="/images/tree/dijiang-archive-carrier.png" alt="帝江号档案舰三维全息视图" fill priority sizes="(max-width: 767px) 100vw, 1100px" />
        <div className="archive-carrier-vignette" />
        {zones.map(item => {
          const Icon = item.icon;
          return <button key={item.id} className={`archive-ship-marker ${item.marker} ${zone === item.id ? 'active' : ''}`} onClick={() => setZone(item.id)} aria-label={`打开${item.label}`}><i /><span><Icon />{item.label}</span></button>;
        })}
        <span className={`archive-deck-highlight ${active.marker}`} aria-hidden />
        <div className="archive-stage-guide"><span><i />帝江号 · 航行姿态稳定</span><span>点击舰体标记或左侧舱区</span></div>
      </div>

      <section className="archive-record-preview" aria-live="polite">
        <header><div><span className="tree-kicker">ACTIVE DECK</span><h3>{active.label}</h3><p>{active.sub} · {records.length} 份档案</p></div></header>
        <div className="archive-record-strip">{records.length ? records.slice(0, 3).map(record => <Link key={record.id} href={record.href} className="archive-record-card">
          <div className="archive-record-media">{record.image ? <img src={record.image} alt="" loading="lazy" decoding="async" /> : <Camera />}</div>
          <div><span>{record.type === 'message' ? (record.source === 'github' ? 'GitHub' : '本站') : record.type}</span><strong>{record.title}</strong><p>{record.description}</p><time>{record.date.slice(0, 10)}</time></div><ChevronRight />
        </Link>) : <div className="archive-record-empty">这个舱区在 {overview.month} 尚无档案。</div>}</div>
      </section>
    </div>
  </section>;
}
