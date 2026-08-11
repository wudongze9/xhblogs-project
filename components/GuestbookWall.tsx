'use client';

import Link from 'next/link';
import { CalendarDays, Clock3, PenLine, Pin, Send, Sparkles, UserRound } from 'lucide-react';
import { useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import type { GuestbookMessage } from '@/lib/cms-types';
import styles from './GuestbookWall.module.css';

const rotations=[-2.2,1.4,-1.1,2.4,-1.7,.8,1.9,-.5];
function formatDate(value:string){const date=new Date(value);return Number.isNaN(date.getTime())?'刚刚':date.toLocaleDateString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}).replaceAll('/','.');}
function formatTime(value:string){const date=new Date(value);return Number.isNaN(date.getTime())?'':date.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});}

export default function GuestbookWall({initialMessages,mode='full',initialPageCount=1}:{initialMessages:GuestbookMessage[];mode?:'full'|'preview';initialPageCount?:number}){
  const [messages,setMessages]=useState(initialMessages);const [page,setPage]=useState(1);const [pageCount,setPageCount]=useState(initialPageCount);
  const [author,setAuthor]=useState('');const [content,setContent]=useState('');const [website,setWebsite]=useState('');const [busy,setBusy]=useState(false);const [notice,setNotice]=useState<{tone:'ok'|'error';text:string}|null>(null);
  async function submit(event:FormEvent){event.preventDefault();if(!content.trim())return;setBusy(true);setNotice(null);try{const response=await fetch('/api/guestbook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({author,content,website})});const data=await response.json();if(!response.ok)throw new Error(data.error||'提交失败');if(data.item?.status==='approved')setMessages(current=>[data.item,...current]);setContent('');setAuthor('');setNotice({tone:'ok',text:data.message});}catch(error){setNotice({tone:'error',text:error instanceof Error?error.message:'提交失败'});}finally{setBusy(false);}}
  async function loadMore(){const next=page+1;const response=await fetch(`/api/guestbook?page=${next}&limit=20`);if(!response.ok)return;const data=await response.json();setMessages(current=>[...current,...data.items]);setPage(next);setPageCount(data.pageCount);}
  const shown=mode==='preview'?messages.slice(0,6):messages;
  return <section className={`${styles.section} ${mode==='preview'?styles.preview:''}`} aria-labelledby={`guestbook-${mode}-title`}>
    <div className={styles.heading}>
      <div><span className={styles.eyebrow}><Sparkles size={14}/> WORDS FOR ME</span><h2 id={`guestbook-${mode}-title`}>{mode==='preview'?'想对我说':'留言墙'}</h2><p>把路过时的一点心情，钉成一张留在这里的便签。</p></div>
      {mode==='preview'&&<Link href="/guestbook" className={styles.more}>进入留言墙 →</Link>}
    </div>
    <div className={styles.board}>
      {shown.length===0?<div className={styles.empty}><Pin/><strong>还没有公开留言</strong><span>来钉上第一张便签吧。</span></div>:<div className={styles.notes}>
        {shown.map(message=><article key={message.id} className={styles.note} data-tone={message.noteStyle%8} style={{'--note-rotate':`${rotations[message.noteStyle%rotations.length]}deg` } as CSSProperties}>
          <span className={styles.pin} aria-hidden="true"/><p>{message.content}</p><footer><span><UserRound size={13}/>{message.author}</span><span><CalendarDays size={13}/>{formatDate(message.createdAt)}</span><span><Clock3 size={13}/>{formatTime(message.createdAt)}</span></footer>
        </article>)}
      </div>}
      {mode==='full'&&page<pageCount&&<button type="button" className={styles.loadMore} onClick={loadMore}>↓ 向下查看更多留言</button>}
    </div>
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.formTitle}><span><PenLine size={19}/></span><strong>写一张便签</strong><i/></div>
      <label className={styles.honeypot}>网站<input value={website} onChange={event=>setWebsite(event.target.value)} tabIndex={-1} autoComplete="off"/></label>
      <div className={styles.fields}>
        <label><UserRound size={19}/><input value={author} onChange={event=>setAuthor(event.target.value)} maxLength={30} placeholder="你的名字（可选）"/></label>
        <label className={styles.messageField}><PenLine size={19}/><textarea value={content} onChange={event=>setContent(event.target.value)} maxLength={200} rows={2} placeholder="写下你想说的话……"/><button disabled={busy||!content.trim()}><Send size={16}/>{busy?'正在提交':'钉上便签'}</button></label>
      </div>
      <div className={styles.formFoot}><span>{content.length}/200</span><span>正常留言自动公开，可疑内容进入审核</span></div>
      {notice&&<p className={notice.tone==='ok'?styles.success:styles.error} role="status">{notice.text}</p>}
    </form>
  </section>;
}
