import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import clsx from 'clsx';
import { useGame } from './game/store';
import { useUi } from './ui/uiStore';
import { TABS, tabFromParam } from './ui/layout';
import { Scene } from './components/Scene';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { FlashLayer, FxCanvas, InstallBanner, Toasts } from './components/Overlays';
import { InspectSheet } from './components/InspectSheet';
import { EventModal } from './components/EventModal';
import { Sheet, Modal } from './components/Sheet';
import { CityScreen } from './screens/CityScreen';
import { BenchScreen } from './screens/BenchScreen';
import { InventoryScreen } from './screens/InventoryScreen';
import { SalesScreen } from './screens/SalesScreen';
import { ShopScreen } from './screens/ShopScreen';
import { BusinessScreen } from './screens/BusinessScreen';
import { SLOT_CONFIG, SLOT_ICON, SLOT_LABEL } from './game/data/world';
import { sfx } from './fx/audio';
import { haptic, setHaptics } from './fx/haptics';
import { field } from './fx/particles';
import { registerSW } from './pwa/pwa';

/* ============================================================
   APP SHELL: сцена → экраны → оверлеи. Пружинные переходы
   между табаками, тряска экрана, всплывающие частицы.
   ============================================================ */

const SCREENS = {
  city: CityScreen,
  bench: BenchScreen,
  inv: InventoryScreen,
  sales: SalesScreen,
  shop: ShopScreen,
  business: BusinessScreen,
} as const;

export default function App() {
  const ready = useGame((s) => s.ready);
  const tab = useUi((s) => s.tab);
  const setTab = useUi((s) => s.setTab);
  const slot = useGame((s) => s.slot);
  const ap = useGame((s) => s.ap);
  const day = useGame((s) => s.day);
  const weather = useGame((s) => s.weather);
  const shake = useUi((s) => s.shake);
  const reduced = useUi((s) => s.reducedMotion);
  const settings = useGame((s) => s.settings);
  const [started, setStarted] = useState(false);
  const [swipe, setSwipe] = useState(0);
  const [nightAsk, setNightAsk] = useState(false);
  const prevEvents = useRef(0);
  const eventOpen = useUi((s) => s.eventOpen);
  const setEventOpen = useUi((s) => s.setEventOpen);
  const eventsLen = useGame((s) => s.eventQueue.length);
  const shell = useRef<HTMLDivElement>(null);

  /* --- boot --- */
  useEffect(() => {
    const t = tabFromParam(new URLSearchParams(location.search).get('tab'));
    if (t) setTab(t);
    void useGame.getState().boot();
    // в dev-режиме SW только мешает (HMR + устаревшие модули): снимаем регистрацию
    const PROD = Boolean((import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD);
    if (PROD) void registerSW();
    else void navigator.serviceWorker?.getRegistrations?.().then((r) => r.forEach((x) => void x.unregister())).catch(() => {});
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) useUi.getState().setReducedMotion(true);
  }, [setTab]);

  /* --- настройки → движки эффектов --- */
  useEffect(() => {
    sfx.setEnabled(settings.sound);
    setHaptics(settings.haptics);
    field.setQuality(reduced || !settings.motion ? 0 : 1);
  }, [settings.sound, settings.haptics, settings.motion, reduced]);

  /* --- события дня всплывают сами --- */
  useEffect(() => {
    if (eventsLen > prevEvents.current) setEventOpen(true);
    prevEvents.current = eventsLen;
  }, [eventsLen, setEventOpen]);

  /* --- жест: свайп справа налево = следующий таб --- */
  useEffect(() => {
    const el = shell.current;
    if (!el) return;
    let x0 = 0;
    let y0 = 0;
    let t0 = 0;
    const down = (e: PointerEvent) => {
      x0 = e.clientX;
      y0 = e.clientY;
      t0 = performance.now();
    };
    const up = (e: PointerEvent) => {
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      const dt = performance.now() - t0;
      // быстрый длинный жест в верхней половине экрана — листаем вкладки
      if (Math.abs(dx) > 110 && Math.abs(dy) < 70 && dt < 420 && y0 > el.clientHeight * 0.22) {
        const i = TABS.findIndex((t) => t.id === useUi.getState().tab);
        const next = TABS[Math.min(TABS.length - 1, Math.max(0, i + (dx < 0 ? 1 : -1)))];
        if (next.id !== useUi.getState().tab) {
          setSwipe(dx < 0 ? -1 : 1);
          setTab(next.id);
          sfx.play('whoosh');
          haptic('light');
        }
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
    };
  }, [setTab]);

  /* --- тряска корпуса телефона при КЗ --- */
  useEffect(() => {
    if (!shake.power || reduced) return;
    const el = shell.current;
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    const t = setTimeout(() => el.classList.remove('shake'), 520);
    return () => clearTimeout(t);
  }, [shake.id, shake.power, reduced]);

  const Screen = SCREENS[tab];

  if (!ready) {
    return (
      <div className="grid h-full place-items-center bg-night-900">
        <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
          <img src="./icons/icon-192.png" alt="" className="mx-auto h-20 w-20 rounded-3xl glow-mint" />
          <div className="mt-4 text-[13px] uppercase tracking-[0.3em] opacity-50">загрузка</div>
          <div className="mt-2 h-1 w-40 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full w-1/3 bg-ice" animate={{ x: ['-100%', '320%'] }} transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }} />
          </div>
        </motion.div>
      </div>
    );
  }

  if (!started)
    return (
      <Splash
        onGo={() => {
          setStarted(true);
          sfx.unlock();
          sfx.play('chime');
          haptic('success');
          if (!localStorage.getItem('perekup:hint-gestures')) {
            localStorage.setItem('perekup:hint-gestures', '1');
            setTimeout(() => {
              useUi.getState().toast({
                icon: '👈',
                title: 'Жесты',
                text: 'Свайп по экрану — переключение вкладок. Находки свайпаются: вправо — в карман, влево — оставить.',
                tone: 'info',
              });
            }, 900);
          }
        }}
      />
    );

  return (
    <LayoutGroup>
      <div
        ref={shell}
        className={clsx('relative h-full w-full overflow-hidden', shake.power > 0.7 && 'bg-blood/20')}
        style={{ touchAction: 'manipulation' }}
      >
        <Scene slot={slot} weather={weather} day={day} />

        <div className="relative z-20 flex h-full flex-col">
          <TopBar />

          {/* панель времени: сколько действий осталось, куда идёт день */}
          <div className="pl-safe pr-safe flex items-center gap-2 px-2 pt-2">
            <div className="panel-flat flex flex-1 items-center gap-2 px-3 py-2">
              <span className="text-base">{SLOT_ICON[slot]}</span>
              <span className="text-[11.5px] font-bold opacity-75">{SLOT_LABEL[slot]}</span>
              <span className="ml-auto font-mono text-[11px] opacity-60">
                {ap}/{SLOT_CONFIG[slot].ap}
              </span>
              <div className="flex gap-1">
                {[...Array(SLOT_CONFIG[slot].ap)].map((_, i) => (
                  <span key={i} className={clsx('h-1.5 w-4 rounded-full transition-colors', i < ap ? 'bg-mint' : 'bg-white/15')} />
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                if (slot === 3 || ap === 0) setNightAsk(true);
                else {
                  useGame.getState().spendAp(99);
                  sfx.play('whoosh');
                }
              }}
              className="rounded-2xl border border-white/12 bg-white/8 px-3 py-2.5 text-[12px] font-black tap-pop"
            >
              {slot === 3 ? '😴 Спать' : '⏭ Дальше'}
            </button>
          </div>

          <main className="scroll-y relative flex-1">
            <AnimatePresence mode="wait" custom={swipe}>
              <motion.div
                key={tab}
                custom={swipe}
                initial={reduced ? { opacity: 0 } : { opacity: 0, x: swipe === 0 ? 26 : swipe * 62, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: swipe === 0 ? -26 : swipe * -62, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 340, damping: 32, mass: 0.9 }}
                className="h-full"
              >
                <Screen />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <BottomNav />
        <FxCanvas />
        <FlashLayer />
        <Toasts />
        <InstallBanner />
        <InspectSheet />
        <RankCelebration />
        <EventModal open={eventOpen} onClose={() => setEventOpen(false)} />

        <Modal open={nightAsk} onClose={() => setNightAsk(false)} icon="🌙">
          <h3 className="text-[16px] font-black">День {day} закрыт?</h3>
          <p className="mt-1 text-[12.5px] opacity-70">
            Ночь: лоты протухнут, придут новые клиенты, оферты по объявлениям пошевелится. Репутация чуть остынет, если день был скучный.
          </p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => setNightAsk(false)} className="flex-1 rounded-2xl border border-white/15 py-3 text-sm font-bold tap-pop">
              Ещё рано
            </button>
            <button
              onClick={() => {
                useGame.getState().sleep();
                setNightAsk(false);
                sfx.play('chime');
                haptic('success');
              }}
              className="flex-1 rounded-2xl bg-ice/90 py-3 text-sm font-black text-ink tap-pop"
            >
              Спать
            </button>
          </div>
        </Modal>
      </div>
    </LayoutGroup>
  );
}

/* ---------------- повышение ранга: конфетти + карточка ---------------- */

function RankCelebration() {
  const c = useUi((s) => s.celebration);
  const clear = useUi((s) => s.clearCelebration);
  useEffect(() => {
    if (!c) return;
    sfx.play('chime');
    haptic('success');
    const w = window.innerWidth;
    const h = window.innerHeight;
    field.spawn('confetti', w * 0.3, h * 0.35, 26);
    field.spawn('confetti', w * 0.7, h * 0.3, 26);
    const t = setTimeout(clear, 6000);
    return () => clearTimeout(t);
  }, [c, clear]);

  return (
    <Modal open={!!c} onClose={clear} icon="🏅">
      <div className="text-center">
        <div className="text-[11px] uppercase tracking-[0.28em] opacity-55">новый ранг</div>
        <h3 className="mt-1 text-[22px] font-black neon-text">{c?.title}</h3>
        <p className="mt-1 text-[13px] opacity-75">{c?.text}</p>
        {c?.reward && <p className="mt-2 text-[12px] text-mint">{c.reward}</p>}
        <button onClick={clear} className="mt-4 w-full rounded-2xl bg-mint/90 py-3 text-sm font-black text-ink glow-mint tap-pop">
          Работаю дальше
        </button>
      </div>
    </Modal>
  );
}

/* ---------------- стартовый экран ---------------- */

function Splash({ onGo }: { onGo: () => void }) {
  const savedDay = useGame((s) => s.day);
  const savedMoney = useGame((s) => s.money);
  return (
    <div className="relative grid h-full place-items-center overflow-hidden bg-night-900 px-6">
      <Scene slot={2} weather="neon" day={1} />
      <motion.div
        initial={{ opacity: 0, y: 26, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="relative z-10 w-full max-w-[420px] text-center"
      >
        <motion.img
          src="./icons/icon-192.png"
          alt=""
          className="mx-auto h-24 w-24 rounded-[28px]"
          animate={{ y: [0, -8, 0] }}
          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
        />
        <h1 className="mt-4 text-[34px] font-black leading-none tracking-tight neon-text">ПЕРЕКУП</h1>
        <p className="mt-1 text-[12px] uppercase tracking-[0.28em] opacity-55">уличный мастер</p>
        <p className="mx-auto mt-3 max-w-[320px] text-[12.5px] leading-snug opacity-70">
          40 Br, спальный район и рука, которая умеет оживлять мёртвое. Ищи, чини, торгуйся и не пали брак.
        </p>

        <motion.button
          onClick={onGo}
          whileTap={{ scale: 0.94 }}
          className="mt-6 w-full rounded-3xl bg-gradient-to-r from-ice to-mint py-4 text-[16px] font-black text-ink glow-mint"
        >
          {savedDay > 1 || Math.round(savedMoney) !== 40 ? `Продолжить · день ${savedDay}` : 'Начать смену'}
        </motion.button>
        <p className="mt-3 text-[10.5px] leading-snug opacity-45">
          18+. Игра вымышленная: бренды и устройства придуманы, никакой рекламы никотина и практических инструкций.
        </p>
      </motion.div>
    </div>
  );
}
