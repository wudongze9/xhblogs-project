'use client';
import NativeComments from './NativeComments';
export default function MomentComments({id}:{id:string}){return <NativeComments targetType="moment" targetId={id} compact />;}
