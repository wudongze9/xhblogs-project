import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';

export function proxy(request:NextRequest){
  const incoming=request.headers.get('x-request-id');const id=incoming&&/^[a-zA-Z0-9._-]{8,100}$/.test(incoming)?incoming:randomUUID();
  const headers=new Headers(request.headers);headers.set('x-request-id',id);
  const response=NextResponse.next({request:{headers}});response.headers.set('x-request-id',id);return response;
}
export const config={matcher:'/api/:path*'};
