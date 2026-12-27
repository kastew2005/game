import { motion } from 'framer-motion';
import clsx from 'clsx';
import { TABS, type Tab } from '../ui/layout';
import { useUi } from '../ui/uiStore';
import { useGame } from '../game/store';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';

/* Нижняя навигация: компактная док-панель, крупные зоны нажатия. */

export function BottomNav() {
  const tab = useUi((s) => s.tab);
  const setTab = useUi((s) => s.setTab);
  const finds = useGame((s) => s.finds.length);
  const buyers = useGame((s) => s.buyers.length);
  const events = useGame((s) => s.eventQueue.length);
  const listings = useGame((s) => s.listings.length);
  const needFix = useGame((s) => s.inventory.filter((d) => d.condition < 70).length);

  const badge: Record<Tab, number> = {
    city: finds + events,
    bench: needFix,
    inv: 0,
    sales: buyers + listings,
    shop: 0,
    business: 0,
  };

  return (
    <nav className="bottom-nav-shell pb-safe fixed inset-x-0 bottom-0 z-40" aria-label="Основная навигация">
      <div className="nav-dock mx-2 mb-2 flex items-stretch justify-between gap-1 rounded-[22px] border border-white/10 p-1.5 shadow-[0_-8px_32px_rgba(0,0,0,.32),0_12px_30px_rgba(0,0,0,.28)] backdrop-blur-2xl" style={{ background: 'linear-gradient(180deg, rgba(17,25,43,.98), rgba(7,12,24,.98))' }}>
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <motion.button
              key={t.id}
              onClick={() => {
                if (!active) {
                  sfx.play('menu');
                  haptic('light');
                }
                setTab(t.id);
              }}
              aria-label={`${t.label}: ${t.hint}`}
              aria-current={active ? 'page' : undefined}
              title={t.hint}
              className={clsx("relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[17px] px-0.5 py-2 tap-pop", active && "nav-dock-active")}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 rounded-2xl"
                  style={{ background: 'linear-gradient(180deg, rgba(255,190,92,.18), rgba(255,190,92,.045))', boxShadow: 'inset 0 0 0 1px rgba(255,190,92,.28), 0 4px 18px rgba(0,0,0,.2)' }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
              <motion.span
                className={clsx('relative grid h-8 w-9 place-items-center rounded-xl text-[18px] leading-none transition-colors', active ? 'bg-amber-200/10 text-amber-100' : 'bg-white/[.035] text-white/75')}
                animate={active ? { y: [0, -2, 0], scale: [1, 1.13, 1] } : { y: 0, scale: 1, opacity: 0.78 }}
                transition={{ duration: 0.28, type: 'spring', stiffness: 440, damping: 22 }}
              >
                {t.icon}
                {badge[t.id] > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -right-2 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full border border-slate-950 bg-rose-500 px-1 text-[9px] font-black text-white shadow-md"
                  >
                    {badge[t.id]}
                  </motion.span>
                )}
              </motion.span>
              <span className={clsx('relative text-[10px] font-bold tracking-tight transition-colors', active ? 'text-amber-100' : 'text-white/65')}>{t.label}</span>
              {active && <motion.span layoutId="nav-active-dot" className="relative -mt-0.5 h-1 w-4 rounded-full bg-amber-200 shadow-[0_0_10px_rgba(255,190,92,.65)]" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
