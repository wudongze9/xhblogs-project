"use client";
import { useState, useEffect, useMemo } from 'react';
import { useSiteConfig } from './SiteConfigProvider';

export default function BackgroundSlider({ className = '' }: { className?: string }) {
  const siteConfig = useSiteConfig();
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const images = useMemo(() => (siteConfig.bgImages || []).filter(Boolean), [siteConfig.bgImages]);

  useEffect(() => {
    if (images.length <= 1) return;
    const timer = window.setTimeout(() => {
      setIndex((current) => {
        setPrevious(current);
        return (current + 1) % images.length;
      });
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [images.length, index]);

  useEffect(() => {
    if (images.length <= 1) return;
    const preload = new Image();
    preload.decoding = 'async';
    preload.src = images[(index + 1) % images.length];
  }, [images, index]);

  useEffect(() => {
    if (previous === null) return;
    const timer = window.setTimeout(() => setPrevious(null), 1900);
    return () => window.clearTimeout(timer);
  }, [previous]);

  const activeIndex = images.length ? index % images.length : 0;
  const visible = useMemo(() => {
    if (!images.length) return [];
    // 新图先铺在下层，旧图在上层淡出，视觉上仍是完整的交叉渐变。
    const previousIndex = previous === null ? null : previous % images.length;
    const indexes = previousIndex === null || previousIndex === activeIndex ? [activeIndex] : [activeIndex, previousIndex];
    return indexes.map(imageIndex => ({ imageIndex, src: images[imageIndex] }));
  }, [activeIndex, images, previous]);

  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      {visible.map(({ src, imageIndex }) => (
        <div
          key={`${src}-${imageIndex}`}
          className="absolute inset-0 transform-gpu bg-cover bg-center transition-opacity duration-[1800ms] ease-in-out"
          style={{
            backgroundImage: `url(${src})`,
            opacity: imageIndex === activeIndex ? 1 : 0,
          }}
        />
      ))}
    </div>
  );
}
