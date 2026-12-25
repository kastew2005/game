import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { useGame } from '../game/store';
import { useCountUp, useDeltaPulse } from '../hooks/useCountUp';
import { repTier } from '../game/reputation';
import { RANKS } from '../game/ranks';
import { SLOT_CONFIG, SLOT_ICON, WEATHER_INFO } from '../game/data/world';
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

  return (
    <div className="pt-safe pl-safe pr-safe relative z-30">
      <div className="panel mx-2 mt-2 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="relative min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[10px] uppercase tracking-[0.18em] opacity-55">Касса</span>
              <motion.span
                className={clsx('font-mono text-[22px] font-black leading-none tabular-nums', pulse === 'up' ? 'text-mint' : pulse === 'down' ? 'text-blood' : 'text-paper')}
                animate={pulse ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                transition={{ duration: 0.35 }}
              >
                {Math.round(shown)}
              </motion.span>
              <span className="text-xs opacity-60">Br</span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="bar w-24">
                <i style={{ width: `${rep}%`, background: `linear-gradient(90deg, ${tier.color}66, ${tier.color})` }} />
              </div>
              <span className="text-[10px] font-bold" style={{ color: tier.color }}>
                {Math.round(shownRep)} · {tier.label}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="flex max-w-[172px] items-center justify-end gap-1.5">
              <span className="chip max-w-[110px] truncate" title={`Ранг: ${rank.name}`}>
                {rank.icon} {rank.name}
              </span>
              <span className={clsx('chip shrink-0', online ? '' : 'text-amber')}>{online ? WEATHER_INFO[weather]?.icon : '✈️'}</span>
            </div>
            <div className="flex items-center justify-end gap-1.5">
              <span className="chip">
                {SLOT_ICON[slot]} День {day}
              </span>
              <span className={clsx('chip', inv >= cap ? 'text-blood' : '')}>🎒 {inv}/{cap}</span>
              <div className="flex items-center gap-1 pl-1">
                {[...Array(SLOT_CONFIG[slot].ap)].map((_, i) => (
                  <motion.span
                    key={`${day}-${slot}-${i}`}
                    className={clsx('h-2 w-2 rounded-full', i < ap ? 'bg-ice' : 'bg-white/15')}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: i * 0.05, type: 'spring', stiffness: 400, damping: 18 }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* всплывающие дельты денег/репутации */}
        <div className="pointer-events-none absolute -bottom-1 left-3">
          <AnimatePresence>
            {deltas.map((d, i) => (
              <motion.div
                key={d.id}
                initial={{ y: 6, opacity: 0, scale: 0.8 }}
                animate={{ y: -34 - i * 16, opacity: [1, 1, 0], scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
                className={clsx('absolute font-mono text-[15px] font-black', d.value > 0 ? 'text-mint' : 'text-blood')}
                style={{ textShadow: '0 2px 10px rgba(0,0,0,.6)' }}
              >
                {d.kind === 'money' ? (d.value > 0 ? '+' : '−') + Math.abs(Math.round(d.value)) + ' Br' : (d.value > 0 ? '+' : '−') + Math.abs(d.value).toFixed(1) + ' ★'}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
