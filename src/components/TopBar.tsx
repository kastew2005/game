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
    <header className="game-hud-wrap pt-safe pl-safe pr-safe relative z-30">
      <div className="game-hud relative mx-2 mt-2 overflow-hidden rounded-[24px] px-3.5 py-3">
        <div className="game-hud-glow pointer-events-none absolute -right-10 -top-16 h-36 w-36 rounded-full" />
        <div className="relative">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-amber-200/20 bg-amber-200/10 text-lg text-amber-100">₽</span>
              <div>
                <div className="text-[10px] font-black uppercase tracking-[.25em] text-amber-100/80">ПЕРЕКУП</div>
                <div className="text-[9px] font-semibold tracking-[.13em] text-white/40">МАСТЕРСКАЯ НА РАЙОНЕ</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={clsx('inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[9px] font-bold tracking-wide', online ? 'border-emerald-300/20 bg-emerald-300/[.07] text-emerald-200' : 'border-amber/25 bg-amber/10 text-amber-100')}>
                <i className={clsx('h-1.5 w-1.5 rounded-full', online ? 'bg-emerald-300' : 'bg-amber')} />
                {online ? 'В СЕТИ' : 'ОФЛАЙН'}
              </span>
              <span className="rounded-lg border border-white/[.08] bg-white/[.04] px-2 py-1 text-[10px] text-white/75">{weatherInfo?.icon ?? '🌤️'} {weatherInfo?.label ?? 'Погода'}</span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="mb-1 text-[9px] font-bold uppercase tracking-[.18em] text-white/40">Наличные</div>
              <div className="flex items-baseline gap-1.5">
                <motion.span
                  className={clsx('font-mono text-[31px] font-black leading-none tracking-[-.06em] tabular-nums', pulse === 'up' ? 'text-emerald-300' : pulse === 'down' ? 'text-rose-300' : 'text-white')}
                  animate={pulse ? { scale: [1, 1.07, 1] } : { scale: 1 }}
                  transition={{ duration: .32 }}
                >{Math.round(shown)}</motion.span>
                <span className="text-[11px] font-bold text-white/40">Br</span>
              </div>
            </div>
            <div className="max-w-[52%] text-right">
              <div className="mb-1 flex justify-end">
                <span className="inline-flex max-w-full items-center gap-1 rounded-lg border border-amber-200/20 bg-amber-200/[.07] px-2 py-1 text-[9px] font-extrabold text-amber-100"><span>{rank.icon}</span><span className="truncate">{rank.name}</span></span>
              </div>
              <div className="font-mono text-[12px] font-black" style={{ color: tier.color }}>{Math.round(shownRep)} <span className="text-[9px] font-semibold opacity-70">· {tier.label}</span></div>
              <div className="mt-1 h-1 w-24 max-w-full overflow-hidden rounded-full bg-white/10">
                <motion.i className="block h-full rounded-full" animate={{ width: `${Math.max(0, Math.min(100, rep))}%` }} transition={{ type: 'spring', stiffness: 180, damping: 24 }} style={{ background: tier.color, boxShadow: `0 0 10px ${tier.color}88` }} />
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <div className="hud-stat">
              <div className="text-[8px] font-bold uppercase tracking-[.13em] text-white/35">Сейчас</div>
              <div className="mt-1 flex items-center gap-1 text-[10px] font-extrabold text-white/85"><span>{SLOT_ICON[slot]}</span><span className="truncate">{SLOT_LABEL[slot]}</span></div>
              <div className="mt-0.5 text-[8px] text-white/35">День {day}</div>
            </div>
            <div className="hud-stat">
              <div className="text-[8px] font-bold uppercase tracking-[.13em] text-white/35">Действия</div>
              <div className="mt-1 font-mono text-[12px] font-black text-white/90">{ap}<span className="text-white/35">/{SLOT_CONFIG[slot].ap}</span></div>
              <div className="mt-1 flex gap-1">{[...Array(SLOT_CONFIG[slot].ap)].map((_, i) => <motion.i key={`${day}-${slot}-${i}`} className={clsx('h-1 flex-1 rounded-full', i < ap ? 'bg-emerald-300' : 'bg-white/10')} initial={{ scaleX: .3 }} animate={{ scaleX: 1 }} transition={{ delay: i * .035 }} />)}</div>
            </div>
            <div className={clsx('hud-stat', inv >= cap && 'hud-stat-alert')}>
              <div className="text-[8px] font-bold uppercase tracking-[.13em] text-white/35">Инвентарь</div>
              <div className="mt-1 font-mono text-[12px] font-black text-white/90">{inv}<span className="text-white/35">/{cap}</span></div>
              <div className="mt-1 text-[8px] text-white/35">{inv >= cap ? 'Мест нет' : `Свободно: ${cap - inv}`}</div>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-0 left-3">
          <AnimatePresence>
            {deltas.map((d, i) => (
              <motion.div key={d.id} initial={{ y: 6, opacity: 0, scale: .8 }} animate={{ y: -34 - i * 16, opacity: [1, 1, 0], scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.35, ease: [0.16, 1, .3, 1] }} className={clsx('absolute font-mono text-[13px] font-black', d.value > 0 ? 'text-emerald-300' : 'text-rose-300')} style={{ textShadow: '0 2px 10px rgba(0,0,0,.8)' }}>
                {d.kind === 'money' ? (d.value > 0 ? '+' : '−') + Math.abs(Math.round(d.value)) + ' Br' : (d.value > 0 ? '+' : '−') + Math.abs(d.value).toFixed(1) + ' ★'}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
