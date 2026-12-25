import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { field } from '../fx/particles';
import { useUi, type Tone } from '../ui/uiStore';
import { usePwa, askInstall, applyUpdate, isIOS, isStandalone } from '../pwa/pwa';
import { useGame } from '../game/store';
import { sfx } from '../fx/audio';

/* ---------------- canvas частиц ---------------- */

export function FxCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useUi((s) => s.reducedMotion);
  useEffect(() => {
    if (!ref.current) return;
    field.init(ref.current);
    field.setQuality(reduced ? 0 : 1);
    return () => field.destroy();
  }, [reduced]);
  useEffect(() => {
    field.setQuality(reduced ? 0 : 1);
  }, [reduced]);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[60]" aria-hidden />;
}

/* ---------------- тосты ---------------- */

const toneStyle: Record<Tone, string> = {
  good: 'border-mint/40 bg-mint/12 text-mint',
  bad: 'border-blood/45 bg-blood/12 text-blood',
  info: 'border-white/15 bg-white/8 text-paper',
  gold: 'border-amber/50 bg-amber/12 text-amber',
};

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const drop = useUi((s) => s.dropToast);
  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-0 z-[70] flex flex-col items-center gap-1.5 px-3">
      <div className="h-[86px]" />
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            onClick={() => drop(t.id)}
            initial={{ y: -22, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -14, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className={clsx(
              'pointer-events-auto flex w-full max-w-[420px] items-start gap-2 rounded-2xl border px-3 py-2 text-left backdrop-blur-md',
              toneStyle[t.tone],
            )}
            style={{ background: 'rgba(10,15,28,.9)' }}
          >
            <span className="text-[18px] leading-none">{t.icon}</span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-extrabold leading-tight">{t.title}</span>
              <span className="block text-[11.5px] leading-tight opacity-75">{t.text}</span>
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- баннер установки + обновления ---------------- */

export function InstallBanner() {
  const { installable, installed, update, ready } = usePwa();
  const done = useGame((s) => s.seen.includes('install-hint'));
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (localStorage.getItem('perekup:install-hint')) setDismissed(true);
  }, []);

  if (installed || !ready || dismissed || done) return null;

  const hint = installable || (isIOS() && !isStandalone()) || update;
  if (!hint) return null;

  return (
    <motion.div
      initial={{ y: 90, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 90, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 30, delay: 0.4 }}
      className="pb-safe fixed inset-x-3 bottom-[96px] z-[65]"
    >
      <div className="panel flex items-center gap-3 p-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ice/15 text-2xl glow-mint">
          {update ? '🔄' : '📲'}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-extrabold">{update ? 'Есть обновление' : 'Игра работает офлайн'}</div>
          <div className="text-[11px] leading-tight opacity-70">
            {update
              ? 'Новая версия уже скачана — примени и играй дальше.'
              : isIOS()
                ? 'Safari: Поделиться → «На экран Домой». Дальше — без интернета.'
                : 'Установи на телефон: кнопка ниже или меню браузера → «Установить приложение».'}
          </div>
        </div>
        <button
          className="chip glow-mint shrink-0 py-2 pl-3 pr-3 text-[12px]"
          onClick={() => {
            sfx.play('chime');
            if (update) return void applyUpdate();
            const res = askInstall();
            if (res !== 'available') {
              setDismissed(true);
              localStorage.setItem('perekup:install-hint', '1');
            }
          }}
        >
          {update ? 'Обновить' : 'Установить'}
        </button>
      </div>
    </motion.div>
  );
}


/* ---------------- вспышка на весь экран (КЗ, крупная сделка) ---------------- */

export function FlashLayer() {
  const flash = useUi((s) => s.flash);
  return (
    <AnimatePresence>
      <motion.div
        key={flash.id}
        initial={{ opacity: 0.55 }}
        animate={{ opacity: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.45 }}
        className="pointer-events-none fixed inset-0 z-[55]"
        style={{ background: flash.color }}
      />
    </AnimatePresence>
  );
}
