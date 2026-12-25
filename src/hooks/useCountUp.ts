import { useEffect, useRef, useState } from 'react';

/* ============================================================
   COUNT-UP. Плавный пересчёт денег/репутации: rAF, ease-out,
   ускорение при быстрых изменениях, мгновенно при reduced-motion.
   ============================================================ */

export function useCountUp(value: number, opts: { duration?: number; decimals?: number } = {}) {
  const { duration = 700, decimals = 0 } = opts;
  const [display, setDisplay] = useState(value);
  const from = useRef(value);
  const raf = useRef(0);
  const reduced =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      from.current = value;
      return;
    }
    const start = performance.now();
    const a = from.current;
    const b = value;
    if (a === b) return;
    const dist = Math.abs(b - a);
    const dur = Math.min(1400, duration + dist * 4);

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3.2);
      const next = a + (b - a) * eased;
      setDisplay(Number(next.toFixed(decimals)));
      from.current = next;
      if (t < 1) raf.current = requestAnimationFrame(step);
      else {
        from.current = b;
        setDisplay(b);
      }
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration, decimals, reduced]);

  return display;
}

/** тот же пересчёт, но в motion-value стиле: дельта для подсветки */
export function useDeltaPulse(value: number, ms = 500) {
  const [pulse, setPulse] = useState<'up' | 'down' | null>(null);
  const prev = useRef(value);
  useEffect(() => {
    if (value === prev.current) return;
    setPulse(value > prev.current ? 'up' : 'down');
    prev.current = value;
    const t = setTimeout(() => setPulse(null), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return pulse;
}
