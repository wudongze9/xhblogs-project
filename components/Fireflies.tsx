"use client";

import { useMemo } from 'react';
import { useTheme } from './ThemeProvider';
import { deterministicCss, deterministicUnit } from '@/lib/deterministic-random';

// 更新萤火虫的数据结构，增加独立的移动动画属性
interface Firefly {
  id: number;
  top: string;
  left: string;
  size: string;
  breatheDuration: string; // 呼吸闪烁的周期
  breatheDelay: string;
  floatDuration: string;   // 缓慢飞行的周期
  floatDelay: string;
  floatPath: string;       // 随机分配飞行轨迹
}

export default function Fireflies() {
  const { siteTheme } = useTheme();
  const flies = useMemo<Firefly[]>(() => {
    const generated: Firefly[] = Array.from({ length: siteTheme === 'minimal' ? 18 : 50 }).map((_, i) => ({
      id: i,
      // 初始出生点
      top: deterministicCss(deterministicUnit(i, 0) * 100, '%'),
      left: deterministicCss(deterministicUnit(i, 1) * 100, '%'),
      size: deterministicCss(3 + deterministicUnit(i, 2) * 4, 'px'),

      // 呼吸闪烁：较快，3 到 8 秒一个来回
      breatheDuration: deterministicCss(3 + deterministicUnit(i, 3) * 5, 's'),
      breatheDelay: deterministicCss(deterministicUnit(i, 4) * -10, 's'),

      // 飞行移动：极其缓慢，15 到 35 秒一个来回，营造漫游感
      floatDuration: deterministicCss(15 + deterministicUnit(i, 5) * 20, 's'),
      floatDelay: deterministicCss(deterministicUnit(i, 6) * -20, 's'),

      // 随机分配 4 种不同的飞行轨迹，避免大家往同一个方向飞
      floatPath: `float${Math.floor(deterministicUnit(i, 7) * 4) + 1}`,
    }));
    return generated;
  }, [siteTheme]);

  return (
    <div className="fixed inset-0 w-full h-full pointer-events-none z-10 overflow-hidden mix-blend-screen">

      {/* 动画引擎 */}
      <style>{`
        /* 内层：纯粹的光芒呼吸闪烁 */
        @keyframes fireflyBreathe {
          0%, 100% { 
            opacity: 0; 
            transform: scale(0.3);
          }
          50% { 
            opacity: 1; 
            transform: scale(1.2); 
            box-shadow: 0 0 10px 3px rgba(100, 255, 150, 0.8), 0 0 20px 6px rgba(50, 255, 100, 0.4);
          }
        }

        /* 外层：四种不同的大范围随机漂浮轨迹 (利用 vw 和 vh 跨越屏幕) */
        @keyframes float1 {
          0%, 100% { transform: translate(0, 0); }
          33% { transform: translate(10vw, -15vh); }
          66% { transform: translate(-5vw, -20vh); }
        }
        @keyframes float2 {
          0%, 100% { transform: translate(0, 0); }
          33% { transform: translate(-12vw, 10vh); }
          66% { transform: translate(8vw, 15vh); }
        }
        @keyframes float3 {
          0%, 100% { transform: translate(0, 0); }
          33% { transform: translate(15vw, 15vh); }
          66% { transform: translate(-10vw, 5vh); }
        }
        @keyframes float4 {
          0%, 100% { transform: translate(0, 0); }
          33% { transform: translate(-15vw, -10vh); }
          66% { transform: translate(10vw, -15vh); }
        }
      `}</style>

      {flies.map(fly => (
        // 【外层容器】：负责在屏幕上极其缓慢地游荡飞行
        <div
          key={fly.id}
          className="site-effect-firefly absolute"
          style={{
            top: fly.top,
            left: fly.left,
            animation: `${fly.floatPath} ${fly.floatDuration} ease-in-out infinite`,
            animationDelay: fly.floatDelay,
          }}
        >
          {/* 【内层元素】：负责自身发光、变大和透明度呼吸 */}
          <div
            className="rounded-full"
            style={{
              width: fly.size,
              height: fly.size,
              backgroundColor: 'rgba(200, 255, 200, 0.9)',
              animation: `fireflyBreathe ${fly.breatheDuration} ease-in-out infinite`,
              animationDelay: fly.breatheDelay,
            }}
          ></div>
        </div>
      ))}
    </div>
  );
}
