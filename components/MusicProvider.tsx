"use client";

import { createContext, useContext, useState, useRef, useEffect, useCallback, ReactNode } from 'react';
import { useSiteConfig } from './SiteConfigProvider';

export interface LyricLine { time: number; text: string }
export interface MusicSong { id: string | number; title: string; artist: string; cover: string; src: string; lrcUrl: string | null; lyrics: LyricLine[] }
interface MusicApiSong { id?: string | number; name?: string; artist?: string; author?: string; cover?: string; pic?: string; url?: string; lrc?: string; error?: unknown }

// 【增强版 LRC 歌词解析】
function parseLrc(lrcText: string) {
  if (!lrcText || lrcText.length > 30000) return [];

  const lines = lrcText.split(/\r?\n/);
  const result: LyricLine[] = [];

  for (const line of lines) {
    const matches = [...line.matchAll(/\[(\d{2,}):(\d{2})(?:\.(\d{2,3}))?\]/g)];
    if (matches.length > 0) {
      const text = line.replace(/\[\d{2,}:\d{2}(?:\.\d{2,3})?\]/g, '').trim();

      // 剔除控制字符
      const cleanText = text.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, "");

      if (cleanText) {
        for (const match of matches) {
          const min = parseInt(match[1]);
          const sec = parseInt(match[2]);
          const ms = match[3] ? parseInt(match[3]) : 0;
          const divisor = match[3] && match[3].length === 3 ? 1000 : 100;
          const time = min * 60 + sec + ms / divisor;
          result.push({ time, text: cleanText });
        }
      }
    }
  }
  return result.sort((a, b) => a.time - b.time);
}

// 🌟 1. 扩充 Context 类型，加入 MusicPage 需要的所有属性
type PlayMode = 'loop' | 'single' | 'random';
type PersistedPlayback = { songId: string; currentIndex: number; currentTime: number; volume: number; isMuted: boolean; playMode: PlayMode; shouldResume: boolean; savedAt: string };
const PLAYBACK_STORAGE_KEY = 'xhblogs-music-playback-v1';

interface MusicContextType {
  playlist: MusicSong[];
  currentIndex: number;
  currentSong: MusicSong | undefined;
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  duration: number;
  currentLyric: string;
  isLoading: boolean;
  volume: number;
  isMuted: boolean;
  playMode: PlayMode;
  resumePending: boolean;

  togglePlay: () => void;
  nextSong: () => void;
  prevSong: () => void;
  handleSeek: (e: React.ChangeEvent<HTMLInputElement>) => void;
  seekTo: (time: number) => void;
  playSong: (index: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  togglePlayMode: () => void;
  resumePlayback: () => void;
}

const MusicContext = createContext<MusicContextType | null>(null);

export function MusicProvider({ children }: { children: ReactNode }) {
  const siteConfig = useSiteConfig();
  const musicIdsKey = siteConfig.cloudMusicIds.join(',');
  const [playlist, setPlaylist] = useState<MusicSong[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [lyrics, setLyrics] = useState<{ time: number; text: string }[]>([]);
  const [currentLyric, setCurrentLyric] = useState("正在连接高可用神经云端...");
  const [isLoading, setIsLoading] = useState(true);

  // 🌟 2. 新增音量和播放模式状态
  const [volume, setVolumeState] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>('loop');
  const [resumePending, setResumePending] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const restoredPlayback = useRef<PersistedPlayback | null>(null);
  const playbackStorageReady = useRef(false);
  const lastPersistAt = useRef(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYBACK_STORAGE_KEY) || 'null') as PersistedPlayback | null;
      if (!saved || !saved.songId || Date.now() - new Date(saved.savedAt).getTime() > 30 * 24 * 60 * 60 * 1000) return;
      restoredPlayback.current = saved;
      setVolumeState(Math.min(1, Math.max(0, Number(saved.volume) || 0)));
      setIsMuted(Boolean(saved.isMuted));
      if (['loop', 'single', 'random'].includes(saved.playMode)) setPlayMode(saved.playMode);
      setResumePending(Boolean(saved.shouldResume));
    } catch { localStorage.removeItem(PLAYBACK_STORAGE_KEY); }
    finally { playbackStorageReady.current = true; }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const fetchMusicData = async () => {
      try {
        const res = await fetch(`/api/music?ids=${musicIdsKey}`);
        const payload: unknown = await res.json();
        const rawResults: MusicApiSong[] = Array.isArray(payload) ? payload : [];

        const mergedPlaylist = rawResults
          .filter((song): song is MusicApiSong & { url: string } => Boolean(song?.url) && !song.error)
          .map((song, index): MusicSong => ({
            id: song.id || `music-${index}`,
            title: song.name || '未知歌曲',
            artist: song.artist || song.author || '未知歌手',
            cover: song.cover || song.pic || 'https://bu.dusays.com/2026/03/24/69c24230a5ff8.jpg',
            src: song.url,
            lrcUrl: null,
            lyrics: song.lrc ? parseLrc(song.lrc) : []
          }));

        if (isMounted) {
          if (mergedPlaylist.length > 0) {
            audioRef.current?.pause();
            setIsPlaying(false);
            const saved = restoredPlayback.current;
            const savedIndex = saved ? mergedPlaylist.findIndex((song) => String(song.id) === String(saved.songId)) : -1;
            if (saved && savedIndex < 0) restoredPlayback.current = null;
            setCurrentIndex(savedIndex >= 0 ? savedIndex : Math.min(saved?.currentIndex || 0, mergedPlaylist.length - 1));
            setPlaylist(mergedPlaylist);
          }
          else setCurrentLyric("云端链路受阻");
          setIsLoading(false);
        }
      } catch {
        if (isMounted) { setCurrentLyric("网络初始化失败"); setIsLoading(false); }
      }
    };

    setIsLoading(true);
    if (musicIdsKey) fetchMusicData();
    else {
      setPlaylist([]);
      setCurrentIndex(0);
      setIsPlaying(false);
      setIsLoading(false);
    }

    return () => { isMounted = false; };
  }, [musicIdsKey]);

  const currentSong = playlist[currentIndex];

  useEffect(() => {
    if (!currentSong) return;
    let isMounted = true;
    setCurrentTime(0);
    setProgress(0);
    setLyrics([]);
    setCurrentLyric("♪ 正在缓冲 ♪");
    if (currentSong.lyrics && currentSong.lyrics.length > 0) {
      if (isMounted) {
        setLyrics(currentSong.lyrics);
        setCurrentLyric(currentSong.lyrics[0]?.text || "\u266a \u7eaf\u4eab\u97f3\u4e50 \u266a");
      }
    } else if (currentSong.lrcUrl) {
      fetch(currentSong.lrcUrl)
        .then(res => res.text())
        .then(text => {
          if (isMounted) {
             const parsed = parseLrc(text);
             setLyrics(parsed);
             setPlaylist(prev => {
                const newPlaylist = [...prev];
                newPlaylist[currentIndex] = { ...newPlaylist[currentIndex], lyrics: parsed };
                return newPlaylist;
             });
          }
        })
        .catch(() => { if (isMounted) setCurrentLyric("\u266a \u7eaf\u4eab\u97f3\u4e50 \u266a"); });
    }

    return () => { isMounted = false; };
  }, [currentIndex, currentSong]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!isPlaying) {
      audio.pause();
      return;
    }
    void audio.play().catch(() => { setIsPlaying(false); setResumePending(true); });
  }, [currentSong?.src, isPlaying]);

  // 🌟 4. 同步音量到 audio 元素
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const tryPlay = () => {
    if (!audioRef.current) return;
    audioRef.current.play().then(() => { setIsPlaying(true); setResumePending(false); }).catch(() => { setIsPlaying(false); setResumePending(true); });
  };

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) { audioRef.current.pause(); setIsPlaying(false); setResumePending(false); }
      else tryPlay();
    }
  };

  const resumePlayback = () => tryPlay();

  // 🌟 5. 重写 nextSong，加入对随机模式的处理
  const nextSong = () => {
    if (playMode === 'random') {
      setCurrentIndex(Math.floor(Math.random() * playlist.length));
    } else {
      setCurrentIndex((prev) => (prev + 1) % playlist.length);
    }
  };

  const prevSong = () => {
    if (playMode === 'random') {
      setCurrentIndex(Math.floor(Math.random() * playlist.length));
    } else {
      setCurrentIndex((prev) => (prev - 1 + playlist.length) % playlist.length);
    }
  };

  // 🌟 6. 暴露直接播放指定歌曲的方法
  const playSong = (index: number) => {
    setCurrentIndex(index);
    if (!isPlaying) setIsPlaying(true); // 保证切歌后自动播放
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const { currentTime, duration } = audioRef.current;
      setCurrentTime(currentTime);
      setDuration(duration || 0);
      setProgress((currentTime / (duration || 1)) * 100);
      if (Date.now() - lastPersistAt.current > 1000) { lastPersistAt.current = Date.now(); persistPlayback(currentTime); }

      if (lyrics.length > 0) {
        const activeLyric = lyrics.slice().reverse().find(l => currentTime >= l.time);
        if (activeLyric && activeLyric.text !== currentLyric) {
          setCurrentLyric(activeLyric.text);
        }
      }
    }
  };

  // 🌟 7. 处理歌曲结束
  const handleEnded = () => {
    if (playMode === 'single' && audioRef.current) {
       audioRef.current.currentTime = 0;
       audioRef.current.play();
    } else {
       nextSong();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newProgress = Number(e.target.value);
    setProgress(newProgress);
    if (audioRef.current && audioRef.current.duration) {
      audioRef.current.currentTime = (newProgress / 100) * audioRef.current.duration;
    }
  };

  const seekTo = (time: number) => {
    if (!audioRef.current || !Number.isFinite(time)) return;
    const nextTime = Math.min(Math.max(0, time), audioRef.current.duration || time);
    audioRef.current.currentTime = nextTime;
    handleTimeUpdate();
  };

  const setVolume = (val: number) => {
    setVolumeState(val);
    if (isMuted && val > 0) setIsMuted(false);
  };

  const toggleMute = () => setIsMuted(!isMuted);

  const togglePlayMode = () => {
    setPlayMode(prev => {
      if (prev === 'loop') return 'single';
      if (prev === 'single') return 'random';
      return 'loop';
    });
  };

  const persistPlayback=useCallback((time = audioRef.current?.currentTime ?? currentTime) => {
    // 音频元数据加载前不能用初始化的 0 秒覆盖刚读取的恢复点。
    if (!playbackStorageReady.current || restoredPlayback.current) return;
    const song = playlist[currentIndex];
    if (!song) return;
    const audio = audioRef.current;
    const snapshot:PersistedPlayback={songId:String(song.id),currentIndex,currentTime:Number.isFinite(time)?time:0,volume,isMuted,playMode,shouldResume:Boolean(audio && !audio.paused)||isPlaying||resumePending,savedAt:new Date().toISOString()};
    try { localStorage.setItem(PLAYBACK_STORAGE_KEY, JSON.stringify(snapshot)); } catch {}
  },[currentIndex,currentTime,isMuted,isPlaying,playMode,playlist,resumePending,volume]);

  function handleLoadedMetadata() {
    const saved = restoredPlayback.current;
    if (!saved || !audioRef.current || String(currentSong?.id) !== String(saved.songId)) {
      handleTimeUpdate();
      return;
    }
    const safeTime = Math.min(Math.max(0, saved.currentTime || 0), Math.max(0, (audioRef.current.duration || saved.currentTime) - .25));
    audioRef.current.currentTime = safeTime;
    setCurrentTime(safeTime);
    setProgress((safeTime / (audioRef.current.duration || 1)) * 100);
    restoredPlayback.current = null;
    if (saved.shouldResume) tryPlay();
    else persistPlayback(safeTime);
  }

  useEffect(() => { if (playlist.length) persistPlayback(); }, [persistPlayback,playlist.length]);
  useEffect(() => {
    const save = () => persistPlayback();
    const saveWhenHidden = () => { if (document.visibilityState === 'hidden') save(); };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', saveWhenHidden);
    };
  }, [persistPlayback]);

  return (
    <MusicContext.Provider value={{
        playlist, currentIndex, currentSong, isPlaying, progress, currentTime, duration, currentLyric, isLoading,
        volume, isMuted, playMode, resumePending,
        togglePlay, nextSong, prevSong, handleSeek, seekTo,
        playSong, setVolume, toggleMute, togglePlayMode, resumePlayback
    }}>
      {children}
      {currentSong && (
        <audio
          ref={audioRef}
          src={currentSong.src}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded} // 使用我们重写的结束处理
          onLoadedMetadata={handleLoadedMetadata}
        />
      )}
    </MusicContext.Provider>
  );
}

export const useMusic = () => {
  const context = useContext(MusicContext);
  if (!context) throw new Error("useMusic must be used within MusicProvider");
  return context;
};
