import { useCallback, useRef } from 'react';
import { useMotionValue, useSpring, useTransform, type MotionStyle } from 'framer-motion';
import { useUi } from '../ui/uiStore';

/* ============================================================
   3D TILT. Палец/курсор наклоняет карточку, гироскоп добавляет
   «живой» микронаклон. Заодно двигает блик фольги (--mx/--my).
   ============================================================ */

const SPRING = { stiffness: 320, damping: 22, mass: 0.6 };

export function useTilt(max = 11, glare = true) {
  const reduced = useUi((s) => s.reducedMotion);
  const ref = useRef<HTMLElement | null>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.45);
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), SPRING);
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), SPRING);
  const scale = useSpring(1, SPRING);

  const style: MotionStyle = {
    rotateX,
    rotateY,
    scale,
    transformPerspective: 620,
    transformStyle: 'preserve-3d',
  };

  const apply = useCallback(
    (clientX: number, clientY: number) => {
      const el = ref.current;
      if (!el || reduced) return;
      const r = el.getBoundingClientRect();
      const x = (clientX - r.left) / Math.max(1, r.width);
      const y = (clientY - r.top) / Math.max(1, r.height);
      px.set(clamp01(x));
      py.set(clamp01(y));
      if (glare) {
        el.style.setProperty('--mx', `${clamp01(x) * 100}%`);
        el.style.setProperty('--my', `${clamp01(y) * 100}%`);
        el.style.setProperty('--ang', `${x * 240 - 120}deg`);
        el.classList.add('is-tilting');
      }
    },
    [px, py, reduced, glare],
  );

  const reset = useCallback(() => {
    px.set(0.5);
    py.set(0.45);
    scale.set(1);
    ref.current?.classList.remove('is-tilting');
  }, [px, py, scale]);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType === 'touch') return; // на тач-экранах tilt включается на press
      apply(e.clientX, e.clientY);
    },
    [apply],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      scale.set(1.03);
      apply(e.clientX, e.clientY);
    },
    [apply, scale],
  );

  const onPointerUp = useCallback(() => scale.set(1), [scale]);

  return {
    ref,
    style,
    handlers: {
      onPointerMove,
      onPointerDown,
      onPointerUp,
      onPointerLeave: reset,
      onPointerCancel: reset,
    },
  };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/* ---------- гироскоп (по желанию, с запросом разрешения на iOS) ---------- */

let gyroOn = false;
const gyroListeners = new Set<(x: number, y: number) => void>();

function onOrient(e: DeviceOrientationEvent) {
  if (!gyroOn) return;
  const b = e.beta ?? 0;
  const g = e.gamma ?? 0;
  const x = clamp01(0.5 + g / 60);
  const y = clamp01(0.5 + (b - 40) / 60);
  gyroListeners.forEach((cb) => cb(x, y));
}

export async function enableGyro(): Promise<boolean> {
  const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
  try {
    if (typeof DOE?.requestPermission === 'function') {
      const res = await DOE.requestPermission();
      if (res !== 'granted') return false;
    }
    window.addEventListener('deviceorientation', onOrient, { passive: true });
    gyroOn = true;
    return true;
  } catch {
    return false;
  }
}

export function onGyro(cb: (x: number, y: number) => void) {
  gyroListeners.add(cb);
  return () => gyroListeners.delete(cb);
}
