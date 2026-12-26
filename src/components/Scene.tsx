import { memo, useEffect, useMemo, useRef } from 'react';
import { useMotionValueEvent, useScroll, useSpring, motion } from 'framer-motion';
import { WEATHER_INFO } from '../game/data/world';
import { useUi } from '../ui/uiStore';
import type { Slot, Weather } from '../game/types';

/* ============================================================
   СЦЕНА. Слоистый фон: небо по времени суток, солнце/луна,
   три плана девятиэтажек, неон вечером, туман, параллакс от
   скролла и пальца. Дождь рисуется на canvas частиц.
   ============================================================ */

const SKY: Record<Slot, [string, string, string]> = {
  0: ['#f7b267', '#f4845f', '#5b7dbf'],
  1: ['#8ec5fc', '#b8e1ff', '#eaf6ff'],
  2: ['#ff8c69', '#7a4d86', '#1e2440'],
  3: ['#141b32', '#0b1020', '#05070e'],
};

const SUN: Record<Slot, { x: string; y: string; c: string; o: number }> = {
  0: { x: '18%', y: '62%', c: 'radial-gradient(circle, #ffd166, #ff8a3d00 70%)', o: 0.9 },
  1: { x: '62%', y: '14%', c: 'radial-gradient(circle, #fffbe6, #ffe08a00 70%)', o: 1 },
  2: { x: '82%', y: '54%', c: 'radial-gradient(circle, #ffb347, #ff5d7300 72%)', o: 0.95 },
  3: { x: '26%', y: '18%', c: 'radial-gradient(circle, #c9d8ff, #4cc2ff00 68%)', o: 0.5 },
};

interface Props {
  slot: Slot;
  weather: Weather;
  day: number;
  locationId?: string;
}

function BuildingLayer({ depth, shift, seed }: { depth: number; shift: string; seed: number }) {
  const items = useMemo(() => {
    const arr: { x: number; w: number; h: number; w5: number }[] = [];
    let x = -5;
    let i = 0;
    while (x < 105) {
      const w = 8 + ((seed + i * 37) % 9);
      const h = 26 + ((seed + i * 53) % (depth === 0 ? 22 : depth === 1 ? 34 : 44));
      arr.push({ x, w, h, w5: (seed + i * 91) % 5 });
      x += w + 1.5;
      i++;
    }
    return arr;
  }, [depth, seed]);

  return (
    <motion.div
      className="absolute inset-x-0 bottom-0"
      style={{ x: shift, opacity: depth === 0 ? 0.42 : depth === 1 ? 0.68 : 1 }}
      initial={false}
      animate={{ y: depth * 10 }}
    >
      {items.map((b, i) => (
        <div
          key={i}
          className="building"
          style={{
            left: `${b.x}%`,
            width: `${b.w}%`,
            height: `${b.h}%`,
            filter: 'none',
          }}
        >
          <div className="window-grid" style={{ opacity: 0.18 + b.w5 * 0.14, animationDelay: `${i * 0.6}s` }} />
        </div>
      ))}
    </motion.div>
  );
}

function SceneBase({ slot, weather, day, locationId }: Props) {
  const reduced = useUi((s) => s.reducedMotion);
  const wrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: wrap as never });
  const par = useSpring(scrollYProgress, { stiffness: 120, damping: 26 });
  const sky = SKY[slot];
  const sun = SUN[slot];
  const night = slot === 3;
  const lowPower = useMemo(() => window.innerWidth <= 768 || (navigator.hardwareConcurrency || 8) <= 4, []);
  const rain = WEATHER_INFO[weather]?.rain ?? 0;

  useEffect(() => {
    useUi.getState().setRain(rain);
  }, [rain]);

  useEffect(() => {
    // синхронизируем theme-color с небом — приятная деталь в статус-баре
    const meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) meta.setAttribute('content', sky[2]);
  }, [sky]);

  useMotionValueEvent(par, 'change', (v) => {
    if (reduced || !wrap.current) return;
    wrap.current.style.setProperty('--par', String(v));
  });

  return (
    <div
      ref={wrap}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden
    >
      <div
        className="scene-sky"
        style={{ background: `linear-gradient(180deg, ${sky[0]} 0%, ${sky[1]} 42%, ${sky[2]} 100%)` }}
      />
      <div
        className="sun"
        style={{
          left: sun.x,
          top: sun.y,
          background: sun.c,
          opacity: sun.o,
          transform: `translate3d(${reduced ? 0 : Math.sin(day) * 14}px, ${slot === 3 ? 30 : -10}px, 0)`,
        }}
      />
      {/* атмосферное освещение: мягкие лучи, дымка и отражённый свет */}
      <div className="scene-atmosphere">
        <div className="scene-bloom scene-bloom-left" />
        <div className="scene-bloom scene-bloom-right" />
        {!reduced && !lowPower && (
          <>
            <motion.div
              className="scene-light-beam scene-light-beam-a"
              animate={{ x: [-24, 28, -24], opacity: [0.12, 0.3, 0.12] }}
              transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className="scene-light-beam scene-light-beam-b"
              animate={{ x: [20, -22, 20], opacity: [0.08, 0.2, 0.08] }}
              transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
            />
          </>
        )}
      </div>
      {/* неон вечернего города */}
      <div
        className="absolute inset-x-0 bottom-0 h-[45%]"
        style={{
          background: night
            ? 'radial-gradient(120% 60% at 20% 100%, rgba(255,93,115,.35), transparent 60%), radial-gradient(120% 60% at 80% 100%, rgba(76,194,255,.3), transparent 60%)'
            : 'radial-gradient(120% 50% at 50% 100%, rgba(255,255,255,.12), transparent 60%)',
          transition: 'background 1.2s cubic-bezier(.16,1,.3,1)',
        }}
      />
      <BuildingLayer depth={0} shift="-2%" seed={day * 7 + 3} />
      <BuildingLayer depth={1} shift="0%" seed={day * 11 + 17} />
      <BuildingLayer depth={2} shift="2%" seed={day * 13 + 29} />
      {/* движущиеся огни машин на переднем плане ночной улицы */}
      {night && !reduced && !lowPower && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.div className="scene-headlight scene-headlight-a" animate={{ x: ['-20vw', '115vw'], opacity: [0, .8, 0] }} transition={{ duration: 8, repeat: Infinity, repeatDelay: 3, ease: 'linear' }} />
          <motion.div className="scene-headlight scene-headlight-b" animate={{ x: ['110vw', '-20vw'], opacity: [0, .65, 0] }} transition={{ duration: 11, repeat: Infinity, repeatDelay: 5, ease: 'linear', delay: 2 }} />
        </div>
      )}

      {/* туман */}
      {weather === 'fog' && (
        <>
          <div className="absolute inset-x-[-20%] bottom-[12%] h-32 rounded-full bg-white/10 blur-2xl breathe" />
          <div className="absolute inset-x-[-10%] bottom-[34%] h-20 rounded-full bg-white/8 blur-2xl breathe" style={{ animationDelay: '1.1s' }} />
        </>
      )}
      {/* дождевая дымка */}
      {rain > 0 && <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-200/8 to-slate-900/40" />}

      {/* виньетка + зерно */}
      <div className="absolute inset-0" style={{ boxShadow: 'inset 0 -140px 120px -60px rgba(0,0,0,.75), inset 0 80px 90px -60px rgba(0,0,0,.5)' }} />
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{
          backgroundImage:
            'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\'><filter id=\'n\'><feTurbulence baseFrequency=\'0.85\' numOctaves=\'3\'/></filter><rect width=\'120\' height=\'120\' filter=\'url(%23n)\'/></svg>")',
        }}
      />
      {locationId && <div className="absolute left-0 right-0 top-[18%] h-px bg-white/5" />}
    </div>
  );
}

export const Scene = memo(SceneBase);
