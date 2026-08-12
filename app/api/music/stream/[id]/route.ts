const headers={
  'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121 Safari/537.36',
  Referer:'https://music.163.com/',
};

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;if(!/^\d{1,20}$/.test(id))return new Response('Invalid song id',{status:400});
  try{
    const redirect=await fetch(`https://music.163.com/song/media/outer/url?id=${id}.mp3`,{headers,redirect:'manual',signal:AbortSignal.timeout(8_000)});
    const location=redirect.headers.get('location');if(!location)return new Response('Audio unavailable',{status:404});
    const target=new URL(location);if(!target.hostname.endsWith('.music.126.net'))return new Response('Unexpected audio source',{status:502});target.protocol='https:';
    const upstream=await fetch(target,{headers:{...headers,...(request.headers.get('range')?{Range:request.headers.get('range')!}:{})},redirect:'manual',signal:AbortSignal.timeout(15_000)});
    if(!upstream.ok&&upstream.status!==206)return new Response('Audio unavailable',{status:upstream.status===404?404:502});
    const responseHeaders=new Headers();for(const name of ['content-type','content-length','content-range','accept-ranges','etag','last-modified']){const value=upstream.headers.get(name);if(value)responseHeaders.set(name,value)}
    responseHeaders.set('Cache-Control','public, max-age=3600, stale-while-revalidate=86400');responseHeaders.set('X-Content-Type-Options','nosniff');
    return new Response(upstream.body,{status:upstream.status,headers:responseHeaders});
  }catch{return new Response('Audio source temporarily unavailable',{status:502});}
}
