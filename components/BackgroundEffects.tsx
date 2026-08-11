"use client";
import { useTheme } from './ThemeProvider';
import Fireflies from './Fireflies';
import Sakura from './Sakura';
import WindyGrass from './WindyGrass';

export default function BackgroundEffects() {
  const { isDark } = useTheme();

  return (
    <>
      {/* 只挂载当前可见的特效，避免透明的另一套动画仍持续占用合成线程。 */}
      <div key={isDark ? 'fireflies' : 'sakura'} className="animate-[effectFadeIn_1s_ease_both]">
        {isDark ? <Fireflies /> : <Sakura />}
      </div>

      {/* 草地一直存在，但它内部会自动改变颜色 */}
      <WindyGrass />
    </>
  );
}
