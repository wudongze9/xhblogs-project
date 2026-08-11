"use client";

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Archive, CalendarDays, Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Code2, Droplets, Image, Info, LoaderCircle, MapPin, MessageCircle, RotateCcw, Search, Sun, Thermometer, Users, Wind, X } from 'lucide-react';
import { useSiteConfig } from './SiteConfigProvider';

type WeatherPayload = {
  code: string;
  message?: string;
  location: { name: string; latitude: number; longitude: number; timezone: string };
  current?: { temperature: number | null; apparentTemperature: number | null; humidity: number | null; weatherCode: number; windSpeed: number | null };
  daily?: Array<{ date: string; weatherCode: number; max: number | null; min: number | null; precipitationProbability: number | null }>;
};

type WeatherLocation = WeatherPayload['location'];
type CityResult = WeatherLocation & { id: number; country: string; admin1: string };

export function MinimalNavigationCard() {
  const links = [
    ['/timeline', '归档', Archive], ['/moments', '说说', MessageCircle], ['/photowall', '照片墙', Image],
    ['/projects', '开源项目', Code2], ['/friends', '友链', Users], ['/about', '关于', Info],
  ] as const;
  return <section className="minimal-card p-5"><h2 className="font-black">导航</h2><nav className="mt-3 space-y-1">{links.map(([href, label, Icon]) => <Link key={href} href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-stone-600 transition hover:bg-amber-50 hover:text-amber-700 dark:text-stone-300 dark:hover:bg-amber-950/30 dark:hover:text-amber-300"><Icon size={15} strokeWidth={1.8} /><span>{label}</span></Link>)}</nav></section>;
}

export function MinimalClockCard() {
  const { weatherLocation } = useSiteConfig();
  const [time, setTime] = useState('00:00:00');
  const [date, setDate] = useState('');
  useEffect(() => {
    function update() {
      const now = new Date();
      try {
        setTime(new Intl.DateTimeFormat('zh-CN', { timeZone: weatherLocation.timezone, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now));
        setDate(new Intl.DateTimeFormat('zh-CN', { timeZone: weatherLocation.timezone, month: 'long', day: 'numeric', weekday: 'short' }).format(now));
      } catch {
        setTime(now.toLocaleTimeString('zh-CN', { hour12: false }));
        setDate(now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }));
      }
    }
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [weatherLocation.timezone]);
  return <section className="minimal-card px-5 py-6 text-center"><div className="font-mono text-3xl font-black tracking-[0.13em] text-slate-800 dark:text-stone-100">{time}</div><p className="mt-2 text-xs font-medium text-stone-400">{date} · {weatherLocation.name}</p></section>;
}

export function MinimalSiteStatsCard({ latestUpdate }: { latestUpdate: string }) {
  const { buildDate } = useSiteConfig();
  const currentEpochDay = useSyncExternalStore(subscribeToDay, getEpochDay, () => 0);
  const days = (() => {
    const start = new Date(buildDate).getTime();
    return Number.isFinite(start) && currentEpochDay ? Math.max(0, currentEpochDay - Math.floor(start / 86400000)) : 0;
  })();
  return <section className="minimal-card p-5"><h2 className="border-l-4 border-amber-500 pl-3 font-black">站点统计</h2><div className="mt-4 space-y-3 text-sm"><div className="flex items-center justify-between"><span className="text-stone-500">⏱️ 运行天数</span><strong>{days} 天</strong></div><div className="flex items-center justify-between gap-3"><span className="shrink-0 text-stone-500">📝 最后更新</span><strong className="truncate text-xs">{latestUpdate || '暂无'}</strong></div></div></section>;
}

export function MinimalWeatherCard() {
  const [data, setData] = useState<WeatherPayload | null>(null);
  const [error, setError] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<WeatherLocation | null | undefined>(undefined);
  const [choosing, setChoosing] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState<CityResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('xhblogs-weather-location') || 'null') as unknown;
      setSelectedLocation(isWeatherLocation(stored) ? stored : null);
    } catch {
      setSelectedLocation(null);
    }
  }, []);

  useEffect(() => {
    if (selectedLocation === undefined) return;
    let active = true;
    async function load() {
      setError('');
      try {
        const params = selectedLocation ? new URLSearchParams({
          name: selectedLocation.name,
          latitude: String(selectedLocation.latitude),
          longitude: String(selectedLocation.longitude),
          timezone: selectedLocation.timezone,
        }) : null;
        const response = await fetch(`/api/weather${params ? `?${params}` : ''}`);
        const payload = await response.json() as WeatherPayload;
        if (!response.ok || payload.code !== '200') throw new Error(payload.message || '天气服务暂不可用');
        if (active) setData(payload);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : '天气服务暂不可用');
      }
    }
    void load();
    const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [selectedLocation]);

  useEffect(() => {
    if (selectedLocation === undefined) return;
    if (selectedLocation) localStorage.setItem('xhblogs-weather-location', JSON.stringify(selectedLocation));
    else localStorage.removeItem('xhblogs-weather-location');
  }, [selectedLocation]);

  async function searchCities(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (keyword.trim().length < 2) { setSearchError('请输入至少两个字符'); return; }
    setSearching(true);
    setSearchError('');
    try {
      const response = await fetch(`/api/weather/locations?q=${encodeURIComponent(keyword.trim())}`);
      const payload = await response.json() as { locations?: CityResult[]; error?: string };
      if (!response.ok) throw new Error(payload.error || '城市搜索失败');
      setResults(payload.locations || []);
      if (!payload.locations?.length) setSearchError('没有找到匹配的城市');
    } catch (cityError) {
      setSearchError(cityError instanceof Error ? cityError.message : '城市搜索失败');
    } finally {
      setSearching(false);
    }
  }

  function chooseCity(city: CityResult) {
    setSelectedLocation({ name: city.name, latitude: city.latitude, longitude: city.longitude, timezone: city.timezone });
    setChoosing(false);
    setResults([]);
    setKeyword('');
  }

  function restoreDefault() {
    setSelectedLocation(null);
    setChoosing(false);
    setResults([]);
    setKeyword('');
  }

  const current = data?.current;
  return <section className="minimal-card overflow-hidden p-5">
    {choosing ? <div className="rounded-2xl border border-white/70 bg-white/65 p-4 shadow-inner dark:border-white/10 dark:bg-stone-800/65">
      <div className="flex items-start justify-between gap-3"><div><h2 className="font-black">选择天气城市</h2><p className="mt-1 text-[10px] text-stone-400">搜索后会保存到当前浏览器</p></div><button type="button" onClick={() => setChoosing(false)} aria-label="关闭城市选择" className="grid h-8 w-8 place-items-center rounded-full bg-stone-100 text-stone-500 transition hover:bg-stone-200 dark:bg-stone-700"><X size={15} /></button></div>
      <form onSubmit={searchCities} className="mt-4 flex gap-2"><label className="relative min-w-0 flex-1"><span className="sr-only">城市名称</span><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" /><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="例如：杭州、深圳" className="w-full rounded-xl border border-stone-200 bg-white/80 py-2.5 pl-9 pr-3 text-xs outline-none focus:border-amber-400 dark:border-stone-700 dark:bg-stone-900/70" /></label><button disabled={searching} className="rounded-xl bg-amber-500 px-3 text-xs font-black text-white transition hover:bg-amber-600 disabled:opacity-60">{searching ? '搜索中' : '搜索'}</button></form>
      {searchError && <p className="mt-2 text-xs font-bold text-rose-500">{searchError}</p>}
      {results.length > 0 && <div className="mt-3 max-h-52 space-y-1 overflow-y-auto">{results.map((city) => <button key={city.id} type="button" onClick={() => chooseCity(city)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-amber-50 dark:hover:bg-amber-950/30"><span className="min-w-0"><strong className="block truncate text-sm">{city.name}</strong><small className="block truncate text-[10px] text-stone-400">{[city.admin1, city.country].filter(Boolean).join(' · ')}</small></span><span className="shrink-0 text-[10px] font-bold text-amber-600">选择</span></button>)}</div>}
      <button type="button" onClick={restoreDefault} className="mx-auto mt-4 flex items-center gap-1.5 text-[11px] font-bold text-stone-500 transition hover:text-amber-600"><RotateCcw size={13} />恢复站点默认城市</button>
    </div> : <>
      <div className="flex items-center justify-between gap-3"><h2 className="flex min-w-0 items-center gap-2 font-black"><MapPin size={16} className="shrink-0 text-amber-500" /><span className="truncate">{data?.location.name || '所在地天气'}</span></h2><button type="button" onClick={() => setChoosing(true)} className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 transition hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/50">切换城市⌄</button></div>
      {!data && !error && <div className="flex h-44 items-center justify-center gap-2 text-sm text-stone-400"><LoaderCircle className="animate-spin" size={20} />正在获取天气</div>}
      {error && <div className="flex h-36 flex-col items-center justify-center text-center"><Cloud size={34} className="mb-3 text-stone-300" /><p className="text-sm font-bold text-stone-500">{error}</p><p className="mt-1 text-[11px] text-stone-400">请稍后刷新重试</p></div>}
      {data && current && <div className="mt-6 flex items-center justify-between"><div><div className="flex items-start"><strong className="text-5xl font-black tracking-tighter">{round(current.temperature)}</strong><span className="mt-1 text-lg">°</span></div><p className="mt-1 text-sm font-bold text-stone-500">{weatherText(current.weatherCode)}</p></div><div className="grid h-20 w-20 place-items-center rounded-3xl bg-amber-50 text-amber-500 shadow-inner dark:bg-amber-950/30">{weatherIcon(current.weatherCode, 42)}</div></div>}
    </>}
    {data && current && <>
      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-stone-200/60 pt-4 text-center dark:border-stone-700/60"><WeatherMetric icon={<Thermometer size={13} />} label="体感" value={`${round(current.apparentTemperature)}°`} /><WeatherMetric icon={<Droplets size={13} />} label="湿度" value={`${round(current.humidity)}%`} /><WeatherMetric icon={<Wind size={13} />} label="风速" value={`${round(current.windSpeed)} km/h`} /></div>
      <div className="mt-4 grid grid-cols-4 gap-1.5">{data.daily?.map((day, index) => <div key={day.date} className="rounded-xl bg-white/55 px-1 py-2 text-center dark:bg-stone-800/60"><p className={`text-[10px] font-bold ${index === 0 ? 'text-amber-600' : 'text-stone-400'}`}>{index === 0 ? '现在' : weekday(day.date)}</p><div className="my-2 flex justify-center text-stone-500 dark:text-stone-300">{weatherIcon(day.weatherCode, 17)}</div><p className="text-[10px] font-black">{round(day.max)}° <span className="font-medium text-stone-400">{round(day.min)}°</span></p><p className="mt-1 text-[9px] font-bold text-sky-500">{round(day.precipitationProbability)}%</p></div>)}</div>
      <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="mt-3 block text-right text-[9px] text-stone-300 transition hover:text-amber-500">天气数据：Open‑Meteo</a>
    </>}
  </section>;
}

export function MinimalCalendarCard() {
  const { weatherLocation } = useSiteConfig();
  const [parts, setParts] = useState({ year: 0, month: 0, day: 0 });
  useEffect(() => {
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: weatherLocation.timezone, year: 'numeric', month: 'numeric', day: 'numeric' });
    const values = Object.fromEntries(formatter.formatToParts(new Date()).map((part) => [part.type, part.value]));
    setParts({ year: Number(values.year), month: Number(values.month), day: Number(values.day) });
  }, [weatherLocation.timezone]);
  if (!parts.year) return <section className="minimal-card h-72 animate-pulse p-5" />;
  const days = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
  const firstDay = new Date(Date.UTC(parts.year, parts.month - 1, 1)).getUTCDay();
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)];
  return <section className="minimal-card p-5"><h2 className="flex items-center gap-2 font-black"><CalendarDays size={16} className="text-amber-500" />{parts.year}年 {parts.month}月</h2><div className="mt-5 grid grid-cols-7 gap-y-2 text-center text-[11px]"><>{['日', '一', '二', '三', '四', '五', '六'].map((day) => <span key={day} className="font-bold text-stone-400">{day}</span>)}</>{cells.map((day, index) => <span key={index} className={`mx-auto grid h-7 w-7 place-items-center rounded-lg ${day === parts.day ? 'bg-amber-500 font-black text-white shadow-md shadow-amber-500/25' : 'text-stone-600 dark:text-stone-300'}`}>{day}</span>)}</div></section>;
}

function WeatherMetric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div><p className="flex items-center justify-center gap-1 text-[9px] text-stone-400">{icon}{label}</p><strong className="mt-1 block text-[11px]">{value}</strong></div>; }
function isWeatherLocation(value: unknown): value is WeatherLocation { if (!value || typeof value !== 'object') return false; const item = value as Record<string, unknown>; return typeof item.name === 'string' && typeof item.latitude === 'number' && Number.isFinite(item.latitude) && typeof item.longitude === 'number' && Number.isFinite(item.longitude) && typeof item.timezone === 'string'; }
function round(value: number | null | undefined) { return value == null ? '--' : Math.round(value); }
function weekday(date: string) { return ['日', '一', '二', '三', '四', '五', '六'][new Date(`${date}T00:00:00`).getDay()]; }
function weatherText(code: number) { if (code === 0) return '晴'; if (code <= 3) return '多云'; if (code === 45 || code === 48) return '雾'; if (code >= 51 && code <= 67) return '有雨'; if (code >= 71 && code <= 77) return '有雪'; if (code >= 80 && code <= 82) return '阵雨'; if (code >= 85 && code <= 86) return '阵雪'; if (code >= 95) return '雷雨'; return '天气变化'; }
function weatherIcon(code: number, size: number) { if (code === 0) return <Sun size={size} />; if (code <= 3) return <CloudSun size={size} />; if (code === 45 || code === 48) return <CloudFog size={size} />; if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return <CloudRain size={size} />; if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return <CloudSnow size={size} />; if (code >= 95) return <CloudLightning size={size} />; return <Cloud size={size} />; }

function getEpochDay() { return Math.floor(Date.now() / 86400000); }
function subscribeToDay(callback: () => void) {
  const timer = window.setInterval(callback, 60 * 60 * 1000);
  return () => window.clearInterval(timer);
}
