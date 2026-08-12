// components/WeatherEffect.tsx
"use client";

import { useMemo } from 'react';
import { deterministicCss, deterministicUnit } from '@/lib/deterministic-random';

export default function WeatherEffect() {
  const particles = useMemo(() => {
    // 随机生成 30 个漂浮的星尘粒子
    const newParticles = Array.from({ length: 30 }).map((_, i) => ({
      id: i,
      left: deterministicCss(deterministicUnit(i, 0) * 100, '%'),
      duration: deterministicCss(deterministicUnit(i, 1) * 15 + 10, 's'),
      delay: deterministicCss(deterministicUnit(i, 2) * -20, 's'),
      opacity: deterministicCss(deterministicUnit(i, 3) * 0.5 + 0.1),
      size: deterministicCss(deterministicUnit(i, 4) * 3 + 2, 'px'),
    }));
    return newParticles;
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <style>{`
        @keyframes float-down {
          0% { transform: translateY(-10vh) translateX(0) scale(0.8); }
          50% { transform: translateY(50vh) translateX(20px) scale(1.2); }
          100% { transform: translateY(110vh) translateX(-10px) scale(0.8); }
        }
        .cyber-particle {
          position: absolute;
          top: -10vh;
          background: #ffffff;
          border-radius: 50%;
          animation: float-down linear infinite;
          filter: blur(1px);
        }
        /* 暗黑模式下的发光特效 */
        .dark .cyber-particle {
           background: rgba(165, 180, 252, 0.8);
           box-shadow: 0 0 10px 2px rgba(99, 102, 241, 0.3);
        }
      `}</style>
      {particles.map((p) => (
        <div
          key={p.id}
          className="cyber-particle"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            animationDuration: p.duration,
            animationDelay: p.delay,
            opacity: p.opacity,
          }}
        />
      ))}
    </div>
  );
}
