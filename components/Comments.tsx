'use client';

import { usePathname } from 'next/navigation';
import NativeComments from './NativeComments';
import type { CommentTargetType } from '@/lib/cms-types';

export default function Comments() {
  const pathname = usePathname();
  const targetType:CommentTargetType=pathname.startsWith('/posts/')?'post':pathname.startsWith('/chatter/')?'chatter':pathname.startsWith('/moments')?'moment':'page';
  return <NativeComments targetType={targetType} targetId={pathname.replace(/\/$/,'')||'/'} />;
}
