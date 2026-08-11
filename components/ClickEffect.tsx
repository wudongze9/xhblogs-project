"use client";

import { useEffect, useRef } from 'react';
import { useTheme } from './ThemeProvider';

type Ripple = { x: number; y: number; radius: number; alpha: number; speed: number };
type Spark = { x: number; y: number; vx: number; vy: number; size: number; alpha: number; rotation: number; spin: number; color: string };

export default function ClickEffect() {
  const { siteTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement) return;
    const canvasContext = canvasElement.getContext('2d');
    if (!canvasContext) return;
    const canvas = canvasElement;
    const context = canvasContext;

    const warm = siteTheme === 'minimal';
    const colors = warm ? ['#f59e0b', '#fb923c', '#fbbf24', '#f9a8d4', '#fff7ed'] : ['#818cf8', '#a78bfa', '#60a5fa', '#f0abfc', '#ffffff'];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('effects-static');
    const ripples: Ripple[] = [];
    const sparks: Spark[] = [];
    let frame = 0;
    let running = false;
    let dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function click(event: MouseEvent) {
      ripples.push({ x: event.clientX, y: event.clientY, radius: 4, alpha: .72, speed: 3.4 });
      if (reducedMotion) {
        if (!running) {
          running = true;
          frame = window.requestAnimationFrame(animate);
        }
        return;
      }
      const count = document.documentElement.classList.contains('effects-low') ? 8 : 14;
      for (let index = 0; index < count; index += 1) {
        const angle = (Math.PI * 2 * index) / count + Math.random() * .28;
        const velocity = 1.8 + Math.random() * 3.2;
        sparks.push({
          x: event.clientX,
          y: event.clientY,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity - .7,
          size: 2.5 + Math.random() * 4.5,
          alpha: .92,
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - .5) * .22,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
      if (!running) {
        running = true;
        frame = window.requestAnimationFrame(animate);
      }
    }

    function drawSpark(spark: Spark) {
      context.save();
      context.translate(spark.x, spark.y);
      context.rotate(spark.rotation);
      context.globalAlpha = spark.alpha;
      context.fillStyle = spark.color;
      context.shadowBlur = 8;
      context.shadowColor = spark.color;
      context.beginPath();
      context.moveTo(0, -spark.size);
      context.quadraticCurveTo(spark.size * .25, -spark.size * .25, spark.size, 0);
      context.quadraticCurveTo(spark.size * .25, spark.size * .25, 0, spark.size);
      context.quadraticCurveTo(-spark.size * .25, spark.size * .25, -spark.size, 0);
      context.quadraticCurveTo(-spark.size * .25, -spark.size * .25, 0, -spark.size);
      context.fill();
      context.restore();
    }

    function animate() {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let index = ripples.length - 1; index >= 0; index -= 1) {
        const ripple = ripples[index];
        ripple.radius += ripple.speed;
        ripple.speed *= .95;
        ripple.alpha -= .022;
        context.save();
        context.globalAlpha = Math.max(0, ripple.alpha);
        context.strokeStyle = warm ? '#d97706' : '#818cf8';
        context.lineWidth = 1.8;
        context.shadowBlur = 12;
        context.shadowColor = warm ? '#f59e0b' : '#a78bfa';
        context.beginPath();
        context.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
        context.stroke();
        context.restore();
        if (ripple.alpha <= 0) ripples.splice(index, 1);
      }
      for (let index = sparks.length - 1; index >= 0; index -= 1) {
        const spark = sparks[index];
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vx *= .975;
        spark.vy = spark.vy * .975 + .055;
        spark.rotation += spark.spin;
        spark.alpha -= .026;
        spark.size *= .987;
        drawSpark(spark);
        if (spark.alpha <= 0) sparks.splice(index, 1);
      }
      if (ripples.length || sparks.length) frame = window.requestAnimationFrame(animate);
      else {
        running = false;
        context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('click', click);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('click', click);
    };
  }, [siteTheme]);

  return <canvas ref={canvasRef} aria-hidden className="fixed inset-0 z-[9998] pointer-events-none" />;
}
