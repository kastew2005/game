import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';
import { field } from '../fx/particles';
import { useUi } from '../ui/uiStore';
import { STEP_ICON, STEP_LABEL } from '../game/data/faults';
import type { RepairStepId } from '../game/types';

/* ============================================================
   МИНИ-ИГРЫ РЕМОНТА. Каждая отдаёт качество 0..100.
   Только pointer events + transform → плавно на телефоне.
   ============================================================ */

export interface GameProps {
  skill: number; // 0..6
  liquidInfo?: { brand: string; name: string; color: string; flavor: string; bottleMl: number; capacityMl: number; quality: number };
  onDone: (quality: number) => void;
  onCancel: () => void;
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 30 };

function Frame({ step, hint, onCancel, children, progress }: { step: RepairStepId; hint: string; onCancel: () => void; children: React.ReactNode; progress?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }} transition={SPRING} className="panel p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-xl">{STEP_ICON[step]}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-extrabold leading-tight">{STEP_LABEL[step]}</div>
          <div className="text-[11px] leading-tight opacity-65">{hint}</div>
        </div>
        <button onClick={onCancel} className="chip tap-pop">
          ✕
        </button>
      </div>
      {progress !== undefined && (
        <div className="bar mb-2 pulse-bar">
          <motion.i style={{ background: 'linear-gradient(90deg,#4cc2ff,#5fd0a8)' }} animate={{ width: `${progress}%` }} transition={{ duration: 0.12 }} />
        </div>
      )}
      {children}
    </motion.div>
  );
}

const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
};

/* ---------------- 1. Протирка спиртом ---------------- */

function WipeGame({ onDone, onCancel }: GameProps) {
  const area = useRef<HTMLDivElement>(null);
  const CELLS = 42;
  const covered = useRef(new Uint8Array(CELLS));
  const [progress, setProgress] = useState(0);
  const [foam, setFoam] = useState<{ id: number; x: number; y: number }[]>([]);
  const start = useRef(performance.now());
  const scrubbing = useRef(false);
  const last = useRef({ x: 0, y: 0 });
  const seed = useUi((s) => s.reducedMotion);

  const mark = useCallback(
    (clientX: number, clientY: number) => {
      const el = area.current;
      if (!el) return;
      const { r } = center(el);
      const x = (clientX - r.left) / r.width;
      const y = (clientY - r.top) / r.height;
      if (Math.hypot(clientX - last.current.x, clientY - last.current.y) < 6) return;
      last.current = { x: clientX, y: clientY };
      const radius = 0.16;
      let hit = 0;
      for (let i = 0; i < CELLS; i++) {
        const cx = ((i % 6) + 0.5) / 6;
        const cy = (Math.floor(i / 6) + 0.5) / 7;
        if (Math.hypot(cx - x, cy - y) < radius) {
          if (!covered.current[i]) hit++;
          covered.current[i] = 1;
        }
      }
      if (hit) {
        setFoam((f) => [...f.slice(-14), { id: Math.random(), x: x * 100, y: y * 100 }]);
        const done = covered.current.reduce((a, b) => a + b, 0) / CELLS;
        setProgress(done);
        sfx.play('wipe');
        haptic('tick');
        if (!seed) field.spawn('drops', clientX, clientY, 3);
        if (done >= 0.94) {
          const secs = (performance.now() - start.current) / 1000;
          onDone(Math.round(Math.max(30, 100 - Math.max(0, secs - 5) * 3.5)));
        }
      }
    },
    [onDone, seed],
  );

  return (
    <Frame step="wipe" hint="Води пальцем по корпусу, протри всё" onCancel={onCancel} progress={progress * 100}>
      <div
        ref={area}
        className="relative h-56 overflow-hidden rounded-2xl border border-white/10"
        style={{ touchAction: 'none', background: 'radial-gradient(60% 50% at 50% 40%, #1b2b45, #0a0f1c)' }}
        onPointerDown={(e) => {
          scrubbing.current = true;
          start.current = performance.now();
          last.current = { x: -99, y: -99 };
          mark(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => scrubbing.current && mark(e.clientX, e.clientY)}
        onPointerUp={() => (scrubbing.current = false)}
        onPointerLeave={() => (scrubbing.current = false)}
      >
        {/* «грязь» исчезает по мере протирки */}
        <div className="absolute inset-0 transition-opacity duration-300" style={{ opacity: 1 - progress, background: 'repeating-linear-gradient(35deg, rgba(40,30,20,.55) 0 10px, rgba(80,60,40,.35) 10px 22px)' }} />
        <div className="absolute left-1/2 top-1/2 h-40 w-24 -translate-x-1/2 -translate-y-1/2 rounded-[22px] border-2 border-black/50 bg-gradient-to-br from-slate-200/25 to-slate-500/10" />
        <AnimatePresence>
          {foam.map((f) => (
            <motion.div
              key={f.id}
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 1.6, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1 }}
              className="pointer-events-none absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: `${f.x}%`, top: `${f.y}%`, background: 'radial-gradient(circle, rgba(255,255,255,.85), rgba(180,235,255,.15) 60%, transparent 70%)' }}
            />
          ))}
        </AnimatePresence>
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[11px] opacity-70">{Math.round(progress * 100)}% чистой поверхности</div>
      </div>
    </Frame>
  );
}

/* ---------------- 2. Замена испарителя (крутим) ---------------- */

function CoilGame({ onDone, onCancel, skill }: GameProps) {
  const [angle, setAngle] = useState(0);
  const prev = useRef(0);
  const done = useRef(false);
  const need = 620;
  const ref = useRef<HTMLDivElement>(null);
  const turns = Math.min(1, angle / need);

  const handle = (clientX: number, clientY: number) => {
    if (!ref.current) return;
    const { x, y } = center(ref.current);
    const a = Math.atan2(clientY - y, clientX - x);
    let d = a - prev.current;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    prev.current = a;
    const next = Math.max(0, angle + (d * 180) / Math.PI);
    setAngle(next);
    if (next > 20 && next % 90 < 8) {
      sfx.play('tick');
      haptic('tick');
    }
    if (next >= need && !done.current) {
      done.current = true;
      const over = Math.max(0, next - need * 1.12);
      onDone(Math.round(Math.max(25, 100 - over / 6 - (skill < 2 ? 6 : 0))));
    }
  };

  return (
    <Frame step="coil" hint="Крути картридж по часовой до щелчка" onCancel={onCancel} progress={turns * 100}>
      <div className="grid h-56 place-items-center rounded-2xl border border-white/10" style={{ background: 'radial-gradient(50% 50% at 50% 50%, #16233d, #080d18)' }} ref={ref}>
        <motion.div
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            prev.current = Math.atan2(e.clientY - center(ref.current!).y, e.clientX - center(ref.current!).x);
          }}
          onPointerMove={(e) => e.buttons > 0 && handle(e.clientX, e.clientY)}
          style={{ rotate: angle, touchAction: 'none' }}
          className="relative grid h-32 w-32 cursor-grab place-items-center rounded-full border-4 border-dashed border-ice/45 active:cursor-grabbing"
          animate={{ scale: turns > 0.9 ? [1, 1.05, 1] : 1 }}
          transition={{ repeat: turns > 0.9 ? Infinity : 0, duration: 0.6 }}
        >
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-slate-200/70 to-slate-500/50 shadow-inner" />
          <div className="absolute left-1/2 top-1 h-4 w-1.5 -translate-x-1/2 rounded bg-amber glow-amber" />
          {[0, 90, 180, 270].map((d) => (
            <div key={d} className="absolute h-2 w-2 rounded-full bg-white/25" style={{ transform: `rotate(${d}deg) translateY(-58px)` }} />
          ))}
        </motion.div>
      </div>
    </Frame>
  );
}

/* ---------------- 3. Пайка батареи (тайминг) ---------------- */

function SolderGame({ onDone, onCancel, skill }: GameProps) {
  const [pos, setPos] = useState(0);
  const dir = useRef(1);
  const [zone, setZone] = useState(() => 20 + Math.random() * 55);
  const [round, setRound] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const width = Math.max(9, 22 - skill * 1.8);
  const posRef = useRef(0);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const speed = 62 + skill * 4 + round * 12;
      let p = posRef.current + dir.current * speed * dt;
      if (p > 100) {
        p = 100;
        dir.current = -1;
      }
      if (p < 0) {
        p = 0;
        dir.current = 1;
      }
      posRef.current = p;
      setPos(p);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [round, skill]);

  const hit = () => {
    const c = zone + width / 2;
    const dist = Math.abs(pos - c);
    const q = dist <= width / 2 ? Math.round(100 - (dist / (width / 2)) * 45) : 0;
    sfx.play(q > 60 ? 'success' : 'zap');
    haptic(q > 60 ? 'medium' : 'heavy');
    const el = document.getElementById('solder-tip');
    if (el) {
      const { x, y } = center(el);
      field.spawn(q > 60 ? 'spark' : 'smoke', x, y, q > 60 ? 16 : 8);
    }
    const nextScores = [...scores, q];
    setScores(nextScores);
    if (nextScores.length >= 3) {
      const avg = nextScores.reduce((a, b) => a + b, 0) / nextScores.length;
      setTimeout(() => onDone(Math.round(avg * 0.95)), 260);
    } else {
      setRound((r) => r + 1);
      setZone(18 + Math.random() * 58);
    }
  };

  return (
    <Frame step="battery" hint={`Жми «Паять», когда жало в зелёной зоне · раунд ${round + 1}/3`} onCancel={onCancel} progress={(scores.length / 3) * 100}>
      <div className="rounded-2xl border border-white/10 p-3" style={{ background: 'linear-gradient(180deg,#131d33,#0a0f1c)' }}>
        <div className="track">
          <div className="target-zone" style={{ left: `${zone}%`, width: `${width}%` }} />
          <div className="needle" style={{ left: `${pos}%` }} />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div id="solder-tip" className="relative h-12 w-12">
            <div className="absolute inset-x-1 top-0 h-8 rounded-b-full bg-gradient-to-b from-slate-300 to-amber/80" />
            {scores.some((s) => s === 0) && <div className="steam absolute -top-1 left-6 h-3 w-3 rounded-full bg-slate-300/50" />}
          </div>
          <div className="flex-1 text-[11px] opacity-70">
            {scores.length ? `Швы: ${scores.map((s) => (s > 60 ? '✔' : s > 0 ? '~' : '✖')).join(' ')}` : 'Передержишь — получишь КЗ.'}
          </div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={hit}
            className="rounded-2xl bg-amber/90 px-5 py-3 text-sm font-black text-ink glow-amber tap-pop"
          >
            Паять!
          </motion.button>
        </div>
      </div>
    </Frame>
  );
}


/* ---------------- 4. Плата: поймать сопротивление ---------------- */

function BoardGame({ onDone, onCancel, skill }: GameProps) {
  const targets = useMemo(() => [25, 55, 80].map((t) => Math.round(t + (Math.random() * 24 - 12))), []);
  const [i, setI] = useState(0);
  const [val, setVal] = useState(50);
  const [log, setLog] = useState<number[]>([]);
  const tol = 5 + skill * 1.4;

  const check = () => {
    const diff = Math.abs(val - targets[i]);
    const q = Math.round(Math.max(0, 100 - (diff / tol) * 34));
    sfx.play(q > 70 ? 'multimeter' : 'error');
    haptic(q > 70 ? 'success' : 'heavy');
    const next = [...log, q];
    setLog(next);
    if (next.length >= targets.length) setTimeout(() => onDone(Math.round(next.reduce((a, b) => a + b, 0) / next.length)), 250);
    else setI(i + 1);
  };

  return (
    <Frame step="board" hint="Сведи стрелку мультиметра с целевым сопротивлением" onCancel={onCancel} progress={(log.length / targets.length) * 100}>
      <div className="rounded-2xl border border-white/10 p-3" style={{ background: 'linear-gradient(180deg,#101a2e,#080d18)' }}>
        <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
          <span className="opacity-60">ЦЕЛЬ</span>
          <span className="text-[20px] font-black text-ice">{targets[i]} Ом</span>
          <span className="opacity-60">ЗАМЕР</span>
          <span className={clsx('text-[20px] font-black', Math.abs(val - targets[i]) <= tol ? 'text-mint' : 'text-amber')}>{val} Ом</span>
        </div>
        <div className="relative h-14 rounded-xl bg-white/5">
          <div className="absolute inset-y-0 w-1 bg-white/30" style={{ left: `${targets[i]}%` }} />
          <div className="absolute inset-y-1 rounded-lg bg-mint/15" style={{ left: `calc(${targets[i]}% - ${tol}px)`, width: `${tol * 2}px` }} />
          <motion.div className="absolute -top-1 bottom-0 w-1.5 rounded bg-gradient-to-b from-mint to-ice" animate={{ left: `calc(${val}% - 3px)` }} transition={{ duration: 0.06 }} />
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={val}
          onChange={(e) => setVal(Number(e.target.value))}
          className="mt-3 w-full accent-[#4cc2ff]"
          style={{ touchAction: 'none' }}
        />
        <button onClick={check} className="mt-1 w-full rounded-2xl bg-ice/90 py-3 text-sm font-black text-ink glow-mint tap-pop">
          Зафиксировать
        </button>
      </div>
    </Frame>
  );
}

/* ---------------- 5. Заправка: анимированная заливка ---------------- */

function FillGame({ onDone, onCancel, liquidInfo }: GameProps) {
  const [level, setLevel] = useState(0);
  const [pouring, setPouring] = useState(false);
  const done = useRef(false);
  const levelRef = useRef(0);

  useEffect(() => {
    if (!pouring || done.current) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = Math.min(101, levelRef.current + 28 * dt);
      levelRef.current = next;
      setLevel(next);
      if (next > 100 && !done.current) {
        done.current = true;
        setPouring(false);
        sfx.play('error');
        haptic('heavy');
        setTimeout(() => onDone(28), 300);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [pouring, onDone]);

  const togglePouring = () => {
    if (done.current) return;
    setPouring((active) => {
      const next = !active;
      sfx.play(next ? 'fill' : 'tap');
      haptic('light');
      return next;
    });
  };

  const confirm = () => {
    if (done.current || pouring || level <= 0) return;
    done.current = true;
    const inBand = level >= 74 && level <= 90;
    const q = inBand
      ? Math.round(100 - Math.abs(82 - level) * 1.8)
      : Math.round(Math.max(20, 70 - Math.abs(82 - level) * 1.2));
    sfx.play(inBand ? 'success' : 'error');
    haptic(inBand ? 'success' : 'medium');
    field.spawn('drops', window.innerWidth / 2, window.innerHeight * 0.5, inBand ? 12 : 22);
    const liquidBonus = ((liquidInfo?.quality ?? 70) - 70) * 0.15;
    onDone(Math.max(0, Math.min(100, Math.round(q + liquidBonus))));
  };

  const inBand = level >= 74 && level <= 90;
  const filledMl = ((liquidInfo?.capacityMl ?? 0) * Math.min(100, level)) / 100;

  return (
    <Frame step="fill" hint="Наклони флакон, останови поток и зафиксируй уровень." progress={Math.min(100, level)} onCancel={onCancel}>
      <div className="rounded-2xl border border-white/10 p-3" style={{ background: 'radial-gradient(60% 70% at 50% 80%, #1b2b45, #080d18)' }}>
        <div className="mb-2 flex items-center justify-between text-[9px] text-white/55"><span>{liquidInfo?.brand} · {liquidInfo?.name}</span><span>{liquidInfo?.flavor} · качество {liquidInfo?.quality ?? 70}%</span></div>
        <div className="mb-2 flex items-center justify-between text-[9px] text-white/45"><span>Резервуар: {liquidInfo?.capacityMl ?? 0} мл</span><span>Флакон: {liquidInfo?.bottleMl ?? 0} мл</span></div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-white/45">Уровень жидкости</div>
            <div className={clsx('font-mono text-2xl font-black', inBand ? 'text-mint' : level > 90 ? 'text-amber' : 'text-white')}>
              {Math.round(Math.min(100, level))}%
            </div>
          </div>
          <div className={clsx('rounded-xl border px-2.5 py-2 text-[10px] font-black', inBand ? 'border-mint/30 bg-mint/10 text-mint' : level > 90 ? 'border-amber/30 bg-amber/10 text-amber' : 'border-white/10 bg-white/5 text-white/55')}>
            {inBand ? 'ИДЕАЛЬНЫЙ УРОВЕНЬ' : level > 90 ? 'ОСТОРОЖНО · ПЕРЕЛИВ' : pouring ? 'ИДЁТ ЗАПРАВКА' : 'ГОТОВ К ЗАПРАВКЕ'}
          </div>
        </div>

        <div className="relative mx-auto h-64 max-w-[260px] overflow-hidden rounded-2xl border border-white/10" style={{ background: 'linear-gradient(180deg,rgba(8,15,29,.35),rgba(17,30,51,.7))' }}>
          {/* Флакон жидкости */}
          <motion.div
            className="absolute left-[38%] top-3 z-20"
            animate={{ rotate: pouring ? -38 : 0, x: pouring ? -10 : 0, y: pouring ? 5 : 0 }}
            transition={{ type: 'spring', stiffness: 180, damping: 18 }}
            style={{ transformOrigin: '85% 85%' }}
          >
            <div className="relative h-[86px] w-[48px] rounded-xl border border-white/30 bg-gradient-to-br from-slate-200/35 via-slate-400/20 to-slate-900/70 shadow-xl">
              <div className="absolute -top-3 left-[16px] h-4 w-4 rounded-t-md border border-white/30 bg-slate-300/50" />
              <div className="absolute -top-5 left-[18px] h-3 w-3 rounded-sm bg-slate-200/70" />
              <div className="absolute inset-x-1 top-7 rounded-md border border-white/15 py-2 text-center text-[7px] font-black tracking-wide" style={{ background: liquidInfo?.color ?? '#4cc2ff', color: '#07111f' }}>{liquidInfo?.name ?? 'LIQUID'}</div>
              <div className="absolute bottom-1 left-1/2 h-1 w-5 -translate-x-1/2 rounded-full bg-white/30" />
            </div>
          </motion.div>

          {/* Поток и капли появляются только во время заливки */}
          {pouring && (
            <>
              <motion.div
                className="absolute left-[49%] top-[54px] z-10 w-[3px] rounded-full shadow-lg" style={{ background: liquidInfo?.color ?? '#4cc2ff' }}
                animate={{ height: [78, 88, 78], opacity: [0.75, 1, 0.75] }}
                transition={{ duration: 0.45, repeat: Infinity, ease: 'easeInOut' }}
              />
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="absolute left-[48.5%] top-[120px] z-20 h-2 w-2 rounded-full shadow-lg" style={{ background: liquidInfo?.color ?? '#4cc2ff' }}
                  animate={{ y: [0, 28, 56], opacity: [0, 1, 0] }}
                  transition={{ duration: 0.65, delay: i * 0.2, repeat: Infinity, ease: 'linear' }}
                />
              ))}
            </>
          )}

          {/* Прозрачный резервуар */}
          <div className="absolute bottom-3 left-1/2 z-10 h-28 w-[86px] -translate-x-1/2 overflow-hidden rounded-b-[22px] rounded-t-lg border-2 border-white/35 bg-slate-200/[.06] shadow-[inset_0_0_18px_rgba(255,255,255,.08)]">
            <div className="absolute inset-x-0 bottom-0 h-[90%] bg-mint/[.08]" />
            <div className="absolute inset-x-0 bottom-0 transition-[height] duration-75" style={{ height: `${Math.min(100, level)}%`, background: `linear-gradient(to top, ${liquidInfo?.color ?? "#4cc2ff"}, ${liquidInfo?.color ?? "#4cc2ff"}bb)` }}>
              <motion.div
                className="absolute -top-1 left-0 h-2 w-full rounded-[50%]" style={{ background: liquidInfo?.color ?? '#4cc2ff' }}
                animate={pouring ? { scaleY: [0.75, 1.2, 0.75], x: [-2, 2, -2] } : { scaleY: 1, x: 0 }}
                transition={{ duration: 0.8, repeat: pouring ? Infinity : 0, ease: 'easeInOut' }}
              />
            </div>
            <div className="absolute inset-x-0 border-t border-dashed border-mint/80" style={{ bottom: '10%', height: '16%' }} />
            <div className="absolute inset-x-0 bottom-[10%] h-[16%] bg-mint/10" />
            <div className="absolute inset-x-0 bottom-2 text-center text-[8px] font-black tracking-widest text-white/65">TANK</div>
          </div>
          <div className="absolute bottom-1 right-2 text-[8px] font-bold text-white/55">{filledMl.toFixed(1)} / {liquidInfo?.capacityMl ?? 0} мл</div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={togglePouring}
            disabled={done.current}
            className={clsx('rounded-xl py-3 text-[12px] font-black tap-pop', pouring ? 'border border-amber/40 bg-amber/15 text-amber' : 'bg-ice/90 text-ink')}
          >
            {pouring ? 'Ⅱ  Остановить поток' : '▶  Наклонить флакон'}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={pouring || level <= 0 || done.current}
            className={clsx('rounded-xl py-3 text-[12px] font-black tap-pop', !pouring && level > 0 && !done.current ? 'bg-mint/90 text-ink' : 'bg-white/5 text-white/30')}
          >
            ✓  Зафиксировать
          </button>
        </div>
        <div className="mt-2 text-center text-[10px] leading-relaxed text-white/50">
          Зелёная отметка — цель <b className="text-mint">74–90%</b>. Сейчас в баке: {filledMl.toFixed(1)} мл из {liquidInfo?.capacityMl ?? 0} мл. Останови поток и подтверди результат.
        </div>
      </div>
    </Frame>
  );
}

/* ---------------- 6. Корпус: совместить половинки ---------------- */

function CaseGame({ onDone, onCancel }: GameProps) {
  const [off, setOff] = useState(() => ({ x: (Math.random() > 0.5 ? 1 : -1) * (26 + Math.random() * 40), y: 40 + Math.random() * 30 }));
  const [finished, setFinished] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const done = useRef(false);
  const dist = Math.hypot(off.x, off.y);
  const quality = Math.round(Math.max(0, 100 - dist * 1.35));

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setFinished(true);
    drag.current = null;
    sfx.play(quality > 65 ? 'snap' : 'error');
    haptic(quality > 65 ? 'success' : 'heavy');
    onDone(quality);
  };

  return (
    <Frame step="case" hint="Верни верхнюю крышку в паз: чем точнее, тем лучше" onCancel={onCancel} progress={Math.max(0, Math.min(100, 100 - dist))}>
      <div
        className="relative h-56 overflow-hidden rounded-2xl border border-white/10"
        style={{ touchAction: 'none', background: 'radial-gradient(60% 50% at 50% 60%, #16233d, #080d18)' }}
        onPointerMove={(e) => {
          if (!drag.current || done.current) return;
          const dx = e.clientX - drag.current.x;
          const dy = e.clientY - drag.current.y;
          setOff((o) => ({ x: Math.max(-92, Math.min(92, o.x + dx)), y: Math.max(-104, Math.min(104, o.y + dy)) }));
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onPointerDown={(e) => {
          if (done.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY };
          sfx.play('snap');
        }}
      >
        <div className="absolute left-1/2 top-[62%] h-24 w-20 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-dashed border-ice/40" />
        <motion.div
          className="absolute left-1/2 top-[62%] h-24 w-20 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-2xl border-2 border-black/60 bg-gradient-to-br from-slate-200/70 to-slate-500/60 active:cursor-grabbing"
          animate={{ x: off.x, y: off.y }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        />
        <div className="absolute bottom-2 right-2">
          <button
            disabled={finished}
            onClick={finish}
            className="rounded-2xl bg-mint/90 px-4 py-2 text-sm font-black text-ink glow-mint tap-pop disabled:opacity-50"
          >
            {finished ? 'Готово' : `Щёлкнуть (${quality}%)`}
          </button>
        </div>
      </div>
    </Frame>
  );
}

/* ---------------- 7. Тест-продувка ---------------- */

function TestGame({ onDone, onCancel }: GameProps) {
  const [p, setP] = useState(0);
  const hold = useRef(false);
  const done = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setP((v) => {
        if (done.current) return v;
        const nv = v + (hold.current ? 55 : -28) * dt;
        if (nv >= 100) {
          done.current = true;
          sfx.play('error');
          haptic('heavy');
          setTimeout(() => onDone(35), 250);
          return 100;
        }
        return Math.max(0, nv);
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [onDone]);

  const stop = () => {
    if (done.current) return;
    done.current = true;
    const ok = p >= 55 && p <= 82;
    sfx.play(ok ? 'steam' : 'error');
    haptic(ok ? 'success' : 'medium');
    if (ok) field.spawn('steam', window.innerWidth / 2, window.innerHeight * 0.55, 18);
    setTimeout(() => onDone(ok ? Math.round(100 - Math.abs(68 - p) * 1.6) : 45), 200);
  };

  return (
    <Frame step="test" hint="Дунь: держи пальцем. Отпусти в зелёной зоне 55–82" onCancel={onCancel} progress={p}>
      <div className="grid h-52 place-items-center rounded-2xl border border-white/10" style={{ background: 'linear-gradient(180deg,#101a2e,#070c16)' }}>
        <div
          className="relative h-36 w-36 rounded-full"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            hold.current = true;
            sfx.play('steam');
          }}
          onPointerUp={stop}
          onPointerCancel={stop}
          style={{ touchAction: 'none' }}
        >
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,.08)" strokeWidth="10" fill="none" />
            <circle cx="50" cy="50" r="40" stroke="rgba(95,208,168,.35)" strokeWidth="10" fill="none" strokeDasharray={`${25.1 * 2 * Math.PI * 0.27} 999`} strokeDashoffset={-55 * 2 * Math.PI * 0.55} />
            <circle cx="50" cy="50" r="40" stroke="#4cc2ff" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${(p / 100) * 251} 999`} />
          </svg>
          <div className="absolute inset-0 grid place-items-center font-mono text-2xl font-black">{Math.round(p)}</div>
        </div>
      </div>
    </Frame>
  );
}

/* ---------------- диспетчер ---------------- */

export function MiniGame({ step, skill, onDone, onCancel, liquidInfo }: { step: RepairStepId } & GameProps) {
  const props: GameProps = { skill, onDone, onCancel, liquidInfo };
  const reduced = useUi((s) => s.reducedMotion);
  // при reduced-motion — простое «кольцо-момент»: ловишь зону тапом один раз
  if (reduced) return <SimpleTapGame step={step} onDone={onDone} onCancel={onCancel} />;
  switch (step) {
    case 'wipe':
      return <WipeGame {...props} />;
    case 'coil':
      return <CoilGame {...props} />;
    case 'battery':
      return <SolderGame {...props} />;
    case 'board':
      return <BoardGame {...props} />;
    case 'fill':
      return <FillGame {...props} />;
    case 'case':
      return <CaseGame {...props} />;
    default:
      return <TestGame {...props} />;
  }
}

function SimpleTapGame({ step, onDone, onCancel }: { step: RepairStepId; onDone: (q: number) => void; onCancel: () => void }) {
  const [pos, setPos] = useState(0);
  const dir = useRef(1);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPos((p) => {
        let np = p + dir.current * 52 * dt;
        if (np > 100) ((np = 100), (dir.current = -1));
        if (np < 0) ((np = 0), (dir.current = 1));
        return np;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <Frame step={step} hint="Останови отметку в зелёной зоне" onCancel={onCancel}>
      <div className="track my-6">
        <div className="target-zone" style={{ left: '42%', width: '18%' }} />
        <div className="needle" style={{ left: `${pos}%` }} />
      </div>
      <button onClick={() => onDone(Math.round(Math.max(20, 100 - Math.abs(pos - 51) * 2.2)))} className="w-full rounded-2xl bg-ice/90 py-3 font-black text-ink tap-pop">
        Готово
      </button>
    </Frame>
  );
}
