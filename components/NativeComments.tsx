'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CornerUpLeft, LoaderCircle, MessageCircle, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import type { CommentTargetType, SiteComment } from '@/lib/cms-types';

type Notice={tone:'success'|'error';text:string}|null;

export default function NativeComments({targetType,targetId,compact=false}:{targetType:CommentTargetType;targetId:string;compact?:boolean}){
  const [items,setItems]=useState<SiteComment[]>([]);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [author,setAuthor]=useState('');const [content,setContent]=useState('');const [website,setWebsite]=useState('');const [replyTo,setReplyTo]=useState<SiteComment|null>(null);const [notice,setNotice]=useState<Notice>(null);const [ownedTokens,setOwnedTokens]=useState<Record<string,string>>({});
  useEffect(()=>{try{setAuthor(localStorage.getItem('xhblogs-comment-author')||'');setOwnedTokens(JSON.parse(localStorage.getItem('xhblogs-comment-tokens')||'{}'));}catch{}},[]);
  useEffect(()=>{let active=true;setLoading(true);fetch(`/api/comments?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`,{cache:'no-store'}).then(response=>response.ok?response.json():Promise.reject()).then(data=>{if(active)setItems(data.items||[]);}).catch(()=>{if(active)setNotice({tone:'error',text:'评论暂时读取失败，请稍后重试'});}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[targetId,targetType]);
  const children=useMemo(()=>{const map=new Map<string,SiteComment[]>();items.forEach(item=>{if(item.parentId){const list=map.get(item.parentId)||[];list.push(item);map.set(item.parentId,list);}});return map;},[items]);
  const roots=items.filter(item=>!item.parentId||!items.some(parent=>parent.id===item.parentId));

  async function submit(event:FormEvent){event.preventDefault();if(content.trim().length<2){setNotice({tone:'error',text:'请至少写下两个字'});return;}setBusy(true);setNotice(null);try{const response=await fetch('/api/comments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({targetType,targetId,parentId:replyTo?.id||null,author,content,website})});const data=await response.json();if(!response.ok)throw new Error(data.error||'提交失败');if(data.item?.id&&data.authorToken){const next={...ownedTokens,[data.item.id]:data.authorToken};setOwnedTokens(next);localStorage.setItem('xhblogs-comment-tokens',JSON.stringify(next));}if(data.item?.status==='approved')setItems(current=>[...current,data.item]);localStorage.setItem('xhblogs-comment-author',author.trim());setContent('');setReplyTo(null);setNotice({tone:'success',text:data.message||'评论已提交'});}catch(error){setNotice({tone:'error',text:error instanceof Error?error.message:'提交失败，请稍后重试'});}finally{setBusy(false);}}
  async function remove(item:SiteComment){const token=ownedTokens[item.id];if(!token||!confirm('确定删除这条评论吗？'))return;const response=await fetch(`/api/comments/${item.id}`,{method:'DELETE',headers:{'x-comment-token':token}});if(response.ok){setItems(current=>current.filter(candidate=>candidate.id!==item.id&&candidate.parentId!==item.id));setNotice({tone:'success',text:'评论已删除'});}else{const data=await response.json().catch(()=>({}));setNotice({tone:'error',text:data.error||'删除失败'});}}
  function commentCard(item:SiteComment,depth=0):React.ReactNode{return <article key={item.id} className={`native-comment-card ${depth?'is-reply':''}`}><div className="native-comment-avatar" aria-hidden>{item.isAdmin?'序':(item.author.trim()[0]||'访')}</div><div className="native-comment-body"><header><strong>{item.author}</strong>{item.isAdmin&&<span className="native-comment-admin"><ShieldCheck size={12}/>作者</span>}<time>{new Date(item.createdAt).toLocaleString('zh-CN')}</time></header><p>{item.content}</p><div className="native-comment-actions"><button type="button" onClick={()=>{setReplyTo(item);setNotice(null);}}><CornerUpLeft size={13}/>回复</button>{ownedTokens[item.id]&&<button type="button" onClick={()=>void remove(item)}><Trash2 size={13}/>删除</button>}</div>{(children.get(item.id)||[]).map(child=>commentCard(child,Math.min(depth+1,2)))}</div></article>;}

  return <section className={`native-comments ${compact?'is-compact':''}`} aria-label="站内评论">
    <div className="native-comments-heading"><div><span>ON-SITE DISCUSSION</span><h2><MessageCircle/>站内评论</h2><p>无需注册。正常评论自动公开，可疑内容会进入审核。</p></div><strong>{items.length}<small> 条讨论</small></strong></div>
    <form className="native-comment-form" onSubmit={submit}>
      {replyTo&&<div className="native-reply-target"><span>正在回复 <strong>{replyTo.author}</strong></span><button type="button" onClick={()=>setReplyTo(null)} aria-label="取消回复"><X size={15}/></button></div>}
      <label><span>你的称呼 <small>可选</small></span><input value={author} onChange={event=>setAuthor(event.target.value)} maxLength={30} autoComplete="nickname" placeholder="匿名访客" /></label>
      <label><span>{replyTo?'回复内容':'想说的话'} <small>必填</small></span><textarea value={content} onChange={event=>setContent(event.target.value)} maxLength={1000} rows={compact?3:4} placeholder={replyTo?`回复 ${replyTo.author}…`:'分享你的想法、问题或补充…'} /></label>
      <input className="native-comment-honeypot" tabIndex={-1} autoComplete="off" aria-hidden value={website} onChange={event=>setWebsite(event.target.value)} />
      <div className="native-comment-form-footer"><span>{content.length}/1000</span><button disabled={busy||content.trim().length<2}>{busy?<LoaderCircle className="animate-spin"/>:<Send/>}{busy?'提交中':'提交评论'}</button></div>
      {notice&&<p className={`native-comment-notice ${notice.tone}`} role="status">{notice.text}</p>}
    </form>
    <div className="native-comment-list">{loading?<div className="native-comment-empty"><LoaderCircle className="animate-spin"/>正在读取讨论…</div>:roots.length?roots.map(item=>commentCard(item)):<div className="native-comment-empty"><MessageCircle/><strong>还没有公开评论</strong><span>来成为第一个参与讨论的人吧。</span></div>}</div>
  </section>;
}
