import { motion } from 'framer-motion';
import clsx from 'clsx';
import { TABS, type Tab } from '../ui/layout';
import { useUi } from '../ui/uiStore';
import { useGame } from '../game/store';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';

/* ============================================================
   НИЖНЯЯ ПАНЕЛЬ. 5 вкладок под большой палец, пружинный
   индикатор, счётчики событий, safe-area снизу.
   ============================================================ */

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
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40">
      <div className="mx-3 mb-2 panel-flat flex items-stretch justify-between px-1 py-1 backdrop-blur-md" style={{ background: 'rgba(10,15,28,.86)' }}>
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
              title={t.hint}
              className="relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 tap-pop"
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 rounded-2xl"
                  style={{ background: 'linear-gradient(180deg, rgba(76,194,255,.22), rgba(181,124,255,.14))', boxShadow: '0 0 0 1px rgba(76,194,255,.35)' }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
              <motion.span
                className={clsx('relative grid h-6 min-w-7 place-items-center text-[19px] leading-none', active && 'text-ice')}
                animate={active ? { y: [0, -2, 0], scale: [1, 1.13, 1] } : { y: 0, scale: 1, opacity: 0.78 }}
                transition={{ duration: 0.28, type: 'spring', stiffness: 440, damping: 22 }}
              >
                {t.icon}
                {badge[t.id] > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-blood px-1 text-[9px] font-black text-white"
                  >
                    {badge[t.id]}
                  </motion.span>
                )}
              </motion.span>
              <span className={clsx('relative text-[10px] font-bold tracking-tight transition-colors', active ? 'text-ice' : 'opacity-55')}>{t.label}</span>
              {active && <motion.span layoutId="nav-active-dot" className="relative -mt-0.5 h-1 w-3 rounded-full bg-ice shadow-[0_0_10px_rgba(76,194,255,.9)]" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
