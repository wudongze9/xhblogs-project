"use client";

import { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';

interface Post {
  slug: string;
  href?: string;
  kind?: 'post' | 'chatter' | 'moment';
  title?: string;
  description?: string;
  content?: string;
  tags?: string[];
  date?: string;
  cover?: string;
  formattedDate?: string;
  searchSnippet?: string;
}

const escapeRegExp = (string: string) => {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const Highlight = ({ text = '', query = '' }) => {
  if (!query.trim() || !text) return <>{text}</>;

  const safeQuery = escapeRegExp(query);
  const regex = new RegExp(`(${safeQuery})`, 'gi');
  const parts = String(text).split(regex);

  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark key={i} className="bg-yellow-300 dark:bg-yellow-500/80 text-slate-900 dark:text-white px-1 mx-[1px] rounded-[4px] shadow-sm font-bold transition-all">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
};

function plainText(value = '') {
  return value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~|\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchingSnippet(post: Post, query: string) {
  const description = plainText(post.description);
  if (description.toLowerCase().includes(query)) return description;
  const body = plainText(post.content);
  const matchAt = body.toLowerCase().indexOf(query);
  if (matchAt < 0) return description;
  const start = Math.max(0, matchAt - 34);
  const end = Math.min(body.length, matchAt + query.length + 70);
  return `${start > 0 ? '…' : ''}${body.slice(start, end)}${end < body.length ? '…' : ''}`;
}

export default function SearchBar({ posts = [], variant = 'fantasy' }: { posts: Post[]; variant?: 'fantasy' | 'minimal' }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();

    return posts.filter(post => {
      const titleMatch = (post.title || '').toLowerCase().includes(query);
      const descMatch = (post.description || '').toLowerCase().includes(query);
      const contentMatch = plainText(post.content).toLowerCase().includes(query);
      const tagMatch = (post.tags || []).some(tag => tag.toLowerCase().includes(query));

      return titleMatch || descMatch || contentMatch || tagMatch;
    }).slice(0, 10).map(post => ({ ...post, searchSnippet: matchingSnippet(post, query) }));
  }, [searchQuery, posts]);

  const minimal = variant === 'minimal';

  return (
    <div className={`relative z-[100] mx-auto w-full max-w-2xl ${minimal ? '' : 'mb-10'}`} ref={containerRef}>
      <form className="relative group" onSubmit={(e) => e.preventDefault()}>

        {/* 先渲染 Input */}
        <input
          type="text"
          className={minimal
            ? 'minimal-search relative z-0 w-full rounded-2xl py-5 pl-14 pr-6 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20'
            : 'relative z-0 w-full rounded-3xl border border-white/40 bg-white/50 py-4 pl-14 pr-6 text-lg font-medium text-slate-800 shadow-xl backdrop-blur-xl transition-all placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-white/10 dark:bg-slate-800/50 dark:text-slate-200 dark:placeholder-slate-400'}
          placeholder="搜索标题、正文、描述或标签…"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          autoComplete="off"
          spellCheck="false"
        />

        {/* 🌟 核心修复：把放大镜放在 input 之后，并且加上 z-10 强制置顶！ */}
        <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none select-none z-10">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors drop-shadow-sm"
          >
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </div>

      </form>

      <AnimatePresence>
        {isOpen && searchQuery.trim() !== '' && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className={`absolute left-0 right-0 top-full z-20 mt-3 max-h-[450px] overflow-y-auto overflow-x-hidden border shadow-2xl backdrop-blur-3xl ${minimal ? 'rounded-2xl border-[#ead8ca] bg-[#fffaf5]/95 dark:border-stone-700 dark:bg-stone-900/95' : 'rounded-3xl border-white/50 bg-white/90 dark:border-slate-700/50 dark:bg-slate-900/90'}`}
          >
            {searchResults.length > 0 ? (
              <div className="flex flex-col py-3">
                {searchResults.map((post) => (
                  <Link
                    href={post.href || `/posts/${post.slug}`}
                    key={post.slug}
                    onClick={() => setIsOpen(false)}
                    className="px-6 py-5 hover:bg-indigo-50/80 dark:hover:bg-indigo-500/10 transition-colors group border-b border-slate-100/50 dark:border-slate-800/50 last:border-0 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <h4 className="text-lg font-bold text-slate-800 dark:text-slate-200 transition-colors line-clamp-1">
                        <Highlight text={post.title} query={searchQuery} />
                      </h4>
                      <div className="flex shrink-0 items-center gap-2">
                        {post.kind && <span className="rounded-full bg-amber-100 px-2 py-1 text-[9px] font-black text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">{post.kind === 'post' ? '文章' : post.kind === 'chatter' ? '杂谈' : '说说'}</span>}
                        {post.date && (
                          <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-400 dark:bg-slate-800/80">
                            {post.date.split(' ')[0]}
                          </span>
                        )}
                      </div>
                    </div>

                    {post.searchSnippet && (
                      <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        <Highlight text={post.searchSnippet} query={searchQuery} />
                      </p>
                    )}

                    {post.tags && post.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {post.tags.map(tag => (
                          <span key={tag} className="flex items-center text-[10px] font-bold px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-md">
                            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-0.5 opacity-60">
                              <line x1="4" y1="9" x2="20" y2="9"></line><line x1="4" y1="15" x2="20" y2="15"></line><line x1="10" y1="3" x2="8" y2="21"></line><line x1="16" y1="3" x2="14" y2="21"></line>
                            </svg>
                            <Highlight text={tag} query={searchQuery} />
                          </span>
                        ))}
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            ) : (
              <div className="px-6 py-12 text-center flex flex-col items-center gap-3">
                <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-slate-400">
                    <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                </div>
                <p className="text-slate-500 dark:text-slate-400 font-medium">
                  数据海中未发现关于 &ldquo;<span className="text-indigo-500 font-bold">{searchQuery}</span>&rdquo; 的踪迹
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
