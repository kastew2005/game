import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { useGame } from '../game/store';
import { useCountUp, useDeltaPulse } from '../hooks/useCountUp';
import { repTier } from '../game/reputation';
import { RANKS } from '../game/ranks';
import { SLOT_CONFIG, SLOT_ICON, SLOT_LABEL, WEATHER_INFO } from '../game/data/world';
import { useUi } from '../ui/uiStore';
import { usePwaState } from '../pwa/pwa';

export function TopBar() {
  const money = useGame((s) => s.money);
  const rep = useGame((s) => s.rep);
  const day = useGame((s) => s.day);
  const slot = useGame((s) => s.slot);
  const ap = useGame((s) => s.ap);
  const weather = useGame((s) => s.weather);
  const inv = useGame((s) => s.inventory.length);
  const cap = useGame((s) => s.capacity());
  const deltas = useUi((s) => s.deltas);
  const online = usePwaState((s) => s.online);
  const shown = useCountUp(money, { duration: 620 });
  const shownRep = useCountUp(rep, { duration: 500 });
  const pulse = useDeltaPulse(money);
  const tier = repTier(rep);
  const rank = RANKS[useGame((s) => s.rank)] ?? RANKS[0];
  const weatherInfo = WEATHER_INFO[weather];

  return (
    <div className="pt-safe pl-safe pr-safe relative z-30">
      <div className="relative mx-2 mt-2 overflow-hidden rounded-[24px] border border-white/10 bg-slate-950/85 px-3.5 py-3 shadow-[0_14px_38px_-22px_rgba(0,0,0,.95)] backdrop-blur-xl">
        <div className="pointer-events-none absolute -right-10 -top-16 h-36 w-36 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-28 w-36 rounded-full bg-emerald-400/[.07] blur-3xl" />
        <div className="relative">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-xl border border-sky-300/20 bg-sky-300/10 text-sm">⌁</span>
              <div>
                <div className="text-[9px] font-black uppercase tracking-[.24em] text-sky-100/45">ПЕРЕКУП</div>
                <div className="text-[10px] font-semibold tracking-wide text-white/75">уличный мастер</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={clsx('rounded-full border px-2 py-1 text-[9px] font-bold', online ? 'border-emerald-300/20 bg-emerald-300/8 text-emerald-200/80' : 'border-amber/25 bg-amber/10 text-amber')}>
                <i className={clsx('mr-1 inline-block h-1.5 w-1.5 rounded-full', online ? 'bg-emerald-300' : 'bg-amber')} />
                {online ? 'СИНХРОННО' : 'ОФЛАЙН'}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[.04] px-2 py-1 text-[10px]">{weatherInfo?.icon ?? '🌤️'} <span className="text-white/65">{weatherInfo?.label ?? 'Погода'}</span></span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-[.2em] text-white/40">Деньги в кассе</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <motion.span
                  className={clsx('font-mono text-[29px] font-black leading-none tracking-tight tabular-nums', pulse === 'up' ? 'text-emerald-300' : pulse === 'down' ? 'text-rose-300' : 'text-white')}
                  animate={pulse ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                  transition={{ duration: .35 }}
                >{Math.round(shown)}</motion.span>
                <span className="text-[12px] font-bold text-white/45">Br</span>
              </div>
            </div>
            <div className="max-w-[48%] text-right">
              <span className="inline-flex max-w-full items-center gap-1 rounded-xl border border-amber-200/20 bg-amber-200/[.07] px-2.5 py-1.5 text-[10px] font-extrabold text-amber-100">
                <span>{rank.icon}</span><span className="truncate">{rank.name}</span>
              </span>
              <div className="mt-1 text-[9px] text-white/40">РЕПУТАЦИЯ</div>
              <div className="font-mono text-[12px] font-black" style={{ color: tier.color }}>{Math.round(shownRep)} <span className="text-[9px] font-semibold opacity-70">· {tier.label}</span></div>
            </div>
          </div>

          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
            <motion.i className="block h-full rounded-full" animate={{ width: `${Math.max(0, Math.min(100, rep))}%` }} transition={{ type: 'spring', stiffness: 180, damping: 24 }} style={{ background: `linear-gradient(90deg, ${tier.color}88, ${tier.color})`, boxShadow: `0 0 12px ${tier.color}66` }} />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/8 bg-white/[.045] px-2.5 py-2">
              <span className="text-base">{SLOT_ICON[slot]}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-bold uppercase tracking-wider text-white/40">Текущий слот</div>
                <div className="truncate text-[11px] font-extrabold">{SLOT_LABEL[slot]}</div>
              </div>
              <div className="text-right">
                <div className="text-[9px] text-white/40">ДЕНЬ</div>
                <div className="font-mono text-[12px] font-black">{day}</div>
              </div>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[.045] px-2.5 py-2">
              <div className="text-[9px] font-bold uppercase tracking-wider text-white/40">Действия</div>
              <div className="mt-1 flex items-center gap-1">
                {[...Array(SLOT_CONFIG[slot].ap)].map((_, i) => (
                  <motion.span key={`${day}-${slot}-${i}`} className={clsx('h-2 w-3 rounded-sm', i < ap ? 'bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,.45)]' : 'bg-white/15')} initial={{ scale: .4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * .04, type: 'spring', stiffness: 400, damping: 18 }} />
                ))}
              </div>
            </div>
            <div className={clsx('rounded-xl border px-2.5 py-2', inv >= cap ? 'border-rose-300/25 bg-rose-300/8' : 'border-white/8 bg-white/[.045]')}>
              <div className="text-[9px] font-bold uppercase tracking-wider text-white/40">Склад</div>
              <div className={clsx('mt-1 font-mono text-[12px] font-black', inv >= cap ? 'text-rose-200' : 'text-white')}>{inv}<span className="text-white/35">/{cap}</span></div>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-0 left-3">
          <AnimatePresence>
            {deltas.map((d, i) => (
              <motion.div key={d.id} initial={{ y: 6, opacity: 0, scale: .8 }} animate={{ y: -34 - i * 16, opacity: [1, 1, 0], scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.4, ease: [0.16, 1, .3, 1] }} className={clsx('absolute font-mono text-[14px] font-black', d.value > 0 ? 'text-emerald-300' : 'text-rose-300')} style={{ textShadow: '0 2px 10px rgba(0,0,0,.8)' }}>
                {d.kind === 'money' ? (d.value > 0 ? '+' : '−') + Math.abs(Math.round(d.value)) + ' Br' : (d.value > 0 ? '+' : '−') + Math.abs(d.value).toFixed(1) + ' ★'}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
