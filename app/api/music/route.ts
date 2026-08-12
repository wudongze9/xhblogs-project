import { NextRequest, NextResponse } from 'next/server';

const NET_EASE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121 Safari/537.36',
  Referer: 'https://music.163.com/',
};
type DetailSong={id:number;name?:string;ar?:Array<{name?:string}>;artists?:Array<{name?:string}>;al?:{picUrl?:string};album?:{picUrl?:string}};
type SongResult={id:string;name?:string;artist?:string;author?:string;cover?:string;pic?:string;url?:string;lrc?:string;error?:string};

async function fetchJson(url:string){const response=await fetch(url,{headers:NET_EASE_HEADERS,signal:AbortSignal.timeout(8_000),next:{revalidate:3600}});if(!response.ok)throw new Error(`upstream_${response.status}`);return response.json();}

export async function GET(request:NextRequest){
  const raw=request.nextUrl.searchParams.get('ids')||'';
  const ids=[...new Set(raw.split(',').map(id=>id.trim()).filter(id=>/^\d{1,20}$/.test(id)))].slice(0,50);
  if(!ids.length)return NextResponse.json({error:'Missing or invalid ids parameter'},{status:400});
  try{
    const c=encodeURIComponent(JSON.stringify(ids.map(id=>({id:Number(id)}))));
    const detail=await fetchJson(`https://music.163.com/api/v3/song/detail?c=${c}`) as {code?:number;songs?:DetailSong[]};
    if(detail.code!==200||!Array.isArray(detail.songs))throw new Error(`detail_${detail.code||'invalid'}`);
    const byId=new Map(detail.songs.map(song=>[String(song.id),song]));
    const results:SongResult[]=await Promise.all(ids.map(async id=>{
      const song=byId.get(id);if(!song)return{id,error:'not_found'};
      const artist=song.ar?.[0]?.name||song.artists?.[0]?.name||'未知歌手';const cover=song.al?.picUrl||song.album?.picUrl||'';
      let lrc='';try{const lyric=await fetchJson(`https://music.163.com/api/song/lyric?id=${id}&lv=-1&kv=-1&tv=-1`) as {lrc?:{lyric?:string}};lrc=lyric.lrc?.lyric||''}catch{}
      return{id,name:song.name||`歌曲 ${id}`,artist,author:artist,cover,pic:cover,url:`/api/music/stream/${id}`,lrc};
    }));
    return NextResponse.json(results,{headers:{'Cache-Control':'public, max-age=300, stale-while-revalidate=3600'}});
  }catch(error){
    console.warn(JSON.stringify({event:'music.metadata.failed',reason:error instanceof Error?error.message:'unknown'}));
    return NextResponse.json(ids.map(id=>({id,error:'temporarily_unavailable'})),{status:502});
  }
}
