'use client';
import { usePathname } from 'next/navigation';
import NativeComments from './NativeComments';
export default function LabComments({pageId}:{pageId?:string}){const pathname=usePathname();return <NativeComments targetType="workshop" targetId={pageId||pathname} />;}
