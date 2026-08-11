import type { Metadata } from 'next';
import Navbar from '@/components/Navbar';
import GuestbookWall from '@/components/GuestbookWall';
import { listGuestbookMessages } from '@/lib/cms-store';

export const metadata:Metadata={title:'留言墙｜想对我说',description:'留下一张写给星辉手札的便签。'};

export default function GuestbookPage(){const result=listGuestbookMessages({status:'approved',page:1,limit:20});return <div className="min-h-screen pb-20"><Navbar/><main className="relative z-10 mx-auto w-[92%] max-w-[1500px] pt-28"><GuestbookWall initialMessages={result.items} initialPageCount={result.pageCount}/><p className="mt-6 text-center text-xs tracking-[.18em] text-slate-500 dark:text-slate-300">♡ 感谢你的到来，愿你在这里遇见美好 ♡</p></main></div>}
