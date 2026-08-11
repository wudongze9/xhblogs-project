'use client';

import { useEffect, useMemo, useState } from 'react';

export default function PhotoWallPreviewCarousel({ fallback, alt, className = '', photos = [] }: { fallback: string; alt: string; className?: string; photos?: string[] }) {
  const images = useMemo(() => {
    const albumPhotos = photos.filter(Boolean);
    if (albumPhotos.length) return albumPhotos;
    return [fallback].filter(Boolean);
  }, [fallback, photos]);
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);

  useEffect(() => {
    if (images.length <= 1) return;
    const timer = window.setTimeout(() => setIndex(current => { setPrevious(current); return (current + 1) % images.length; }), 4000);
    return () => window.clearTimeout(timer);
  }, [images.length, index]);

  useEffect(() => {
    if (images.length <= 1) return;
    const preload = new Image(); preload.decoding = 'async'; preload.src = images[(index + 1) % images.length];
  }, [images, index]);

  useEffect(() => {
    if (previous === null) return;
    const timer = window.setTimeout(() => setPrevious(null), 950);
    return () => window.clearTimeout(timer);
  }, [previous]);

  const activeIndex = images.length ? index % images.length : 0;

  function selectImage(nextIndex: number, event: React.MouseEvent | React.KeyboardEvent) {
    event.preventDefault();
    event.stopPropagation();
    setPrevious(activeIndex);
    setIndex((nextIndex + images.length) % images.length);
  }

  const rendered = previous === null || previous === activeIndex ? [activeIndex] : [activeIndex, previous];

  return <div className={`photo-wall-preview-carousel ${className}`}>
    {rendered.map(imageIndex => <img key={`${images[imageIndex]}-${imageIndex}`} src={images[imageIndex]} alt={imageIndex === activeIndex ? alt : ''} aria-hidden={imageIndex !== activeIndex} className={imageIndex === activeIndex ? 'is-active' : ''} loading="lazy" decoding="async" />)}
    {images.length > 1 && <>
      <span
        className="photo-wall-preview-arrow is-previous"
        role="button"
        tabIndex={0}
        aria-label="上一张照片"
        onClick={(event) => selectImage(activeIndex - 1, event)}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && selectImage(activeIndex - 1, event)}
      >‹</span>
      <span
        className="photo-wall-preview-arrow is-next"
        role="button"
        tabIndex={0}
        aria-label="下一张照片"
        onClick={(event) => selectImage(activeIndex + 1, event)}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && selectImage(activeIndex + 1, event)}
      >›</span>
      <span className="photo-wall-preview-dots" aria-label={`照片 ${activeIndex + 1} / ${images.length}`}>
        {images.map((_, dotIndex) => <i
          key={dotIndex}
          role="button"
          tabIndex={0}
          aria-label={`切换到第 ${dotIndex + 1} 张照片`}
          className={dotIndex === activeIndex ? 'is-active' : ''}
          onClick={(event) => selectImage(dotIndex, event)}
          onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && selectImage(dotIndex, event)}
        />)}
      </span>
    </>}
  </div>;
}
