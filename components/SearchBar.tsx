"use client";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';

type SearchItem={slug:string;href:string;kind:'post'|'chatter'|'moment';title:string;description:string;snippet:string;tags:string[];date:string};
function cleanSnippet(value=''){return value.replace(/<\/?mark>/g,'');}

export default function SearchBar({variant='fantasy'}:{variant?:'fantasy'|'minimal'}){
  const [query,setQuery]=useState('');const [items,setItems]=useState<SearchItem[]>([]);const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [open,setOpen]=useState(false);const containerRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{const close=(event:MouseEvent)=>{if(containerRef.current&&!containerRef.current.contains(event.target as Node))setOpen(false)};document.addEventListener('mousedown',close);return()=>document.removeEventListener('mousedown',close)},[]);
  useEffect(()=>{const value=query.trim();if(!value)return;const controller=new AbortController();const timer=setTimeout(()=>{setLoading(true);setError('');fetch(`/api/search?q=${encodeURIComponent(value)}&limit=10`,{signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'搜索失败');setItems(Array.isArray(data.items)?data.items:[])}).catch(reason=>{if(reason?.name!=='AbortError')setError('搜索暂时不可用')}).finally(()=>setLoading(false))},250);return()=>{clearTimeout(timer);controller.abort()}},[query]);
  const minimal=variant==='minimal';
  return <div ref={containerRef} className={`relative z-[100] mx-auto w-full max-w-2xl ${minimal?'':'mb-10'}`}>
    <form className="relative group" onSubmit={event=>event.preventDefault()}><input type="search" value={query} maxLength={100} onChange={event=>{const value=event.target.value;setQuery(value);setOpen(true);if(!value.trim()){setItems([]);setError('');setLoading(false)}}} onFocus={()=>setOpen(true)} autoComplete="off" placeholder="搜索标题、正文、描述或标签…" className={minimal?'minimal-search relative z-0 w-full rounded-2xl py-5 pl-14 pr-6 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20':'relative z-0 w-full rounded-3xl border border-white/40 bg-white/50 py-4 pl-14 pr-6 text-lg font-medium text-slate-800 shadow-xl backdrop-blur-xl transition-all placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-white/10 dark:bg-slate-800/50 dark:text-slate-200'} /><span className="pointer-events-none absolute inset-y-0 left-5 z-10 flex items-center text-xl text-slate-400">⌕</span></form>
    <AnimatePresence>{open&&query.trim()&&<motion.div initial={{opacity:0,y:-8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} className={`absolute left-0 right-0 top-full z-20 mt-3 max-h-[450px] overflow-y-auto border p-3 shadow-2xl backdrop-blur-3xl ${minimal?'rounded-2xl border-[#ead8ca] bg-[#fffaf5]/95 dark:border-stone-700 dark:bg-stone-900/95':'rounded-3xl border-white/50 bg-white/90 dark:border-slate-700/50 dark:bg-slate-900/90'}`}>
      {loading&&<p className="px-4 py-8 text-center text-sm text-slate-500">正在检索…</p>}{error&&<p className="px-4 py-8 text-center text-sm text-rose-500">{error}</p>}{!loading&&!error&&items.length===0&&<p className="px-4 py-8 text-center text-sm text-slate-500">未找到相关内容</p>}
      {!loading&&!error&&items.map(item=><Link href={item.href} key={`${item.kind}:${item.slug}`} onClick={()=>setOpen(false)} className="block rounded-2xl px-4 py-4 transition hover:bg-indigo-50 dark:hover:bg-indigo-500/10"><div className="flex justify-between gap-3"><strong className="line-clamp-1">{item.title}</strong><time className="shrink-0 text-[10px] text-slate-400">{item.date?.split('T')[0]}</time></div><p className="mt-2 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{cleanSnippet(item.snippet)||item.description}</p></Link>)}
    </motion.div>}</AnimatePresence>
  </div>;
}
