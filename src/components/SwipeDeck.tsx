import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import clsx from 'clsx';
import { model, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
import { fairPrice } from '../game/economy';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';
import { field } from '../fx/particles';
import { DeviceArt } from './DeviceArt';
import type { FindCard } from '../game/types';

/* ============================================================
   SWIPE-DECK находок: карточка-стопка, свайп вправо — забрать,
   влево — оставить. Пороги дают вибрацию и частицы.
   ============================================================ */

export function SwipeDeck({ cards, onDone }: { cards: FindCard[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [fly, setFly] = useState<null | 1 | -1>(null);
  const takeFind = useGame((s) => s.takeFind);
  const gstate = useGame.getState();
  const reduced = useUi((s) => s.reducedMotion);
  const card = cards[i];
  const x = useMotionValue(0);
  const rot = useTransform(x, [-200, 0, 200], [-13, 0, 13]);
  const takeOpacity = useTransform(x, [40, 140], [0, 1]);
  const passOpacity = useTransform(x, [-140, -40], [1, 0]);
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    x.set(0);
  }, [i, x]);

  if (!card) {
    return (
      <div className="panel grid h-[380px] place-items-center p-6 text-center">
        <div>
          <div className="mb-2 text-4xl">🫳</div>
          <div className="text-sm font-bold">Всё, что нашли — разобрано</div>
          <div className="mt-1 text-[12px] opacity-60">Иди дальше по району или ложись спать.</div>
          <button onClick={onDone} className="mt-4 rounded-2xl bg-ice/90 px-5 py-2.5 text-sm font-black text-ink tap-pop">
            Готово
          </button>
        </div>
      </div>
    );
  }

  const m = model(card.device.modelId);
  const fair = fairPrice(card.device, gstate);
  const next = cards[i + 1];
  const nm = next ? model(next.device.modelId) : null;

  const decide = (dir: 1 | -1) => {
    if (fly) return;
    if (dir === 1 && useGame.getState().roomLeft() <= 0) {
      useUi.getState().toast({ icon: '🎒', title: 'Нести некуда', text: 'Инвентарь забит — продай или разбери что-то.', tone: 'bad' });
      sfx.play('error');
      haptic('error');
      return;
    }
    setFly(dir);
    if (dir === 1) {
      takeFind(card.id);
      sfx.play('coin');
      haptic('success');
      field.spawn('coin', window.innerWidth / 2, window.innerHeight * 0.45, 14);
    } else {
      sfx.play('swipe');
      haptic('light');
      useGame.setState((s) => ({ finds: s.finds.filter((f) => f.id !== card.id) }));
    }
    setTimeout(() => {
      setFly(null);
      setI((v) => v + 1);
      if (i + 1 >= cards.length) onDone();
    }, 260);
  };

  return (
    <div className="relative select-none">
      <div className="absolute inset-x-0 -top-1 z-10 flex justify-center">
        <span className="chip">{cards.length - i} находок в зоне</span>
      </div>

      <div className="relative h-[400px]" style={{ perspective: 900 }}>
        <AnimatePresence mode="popLayout">
          <motion.div
            key={card.id}
            drag={reduced ? false : 'x'}
            dragSnapToOrigin={false}
            style={{ x: fly ? undefined : x, rotate: fly ? fly * 16 : rot }}
            animate={fly ? { x: fly * 420, opacity: 0, scale: 0.92 } : { x: 0, opacity: 1, scale: 1 }}
            exit={{ x: 0, opacity: 0 }}
            initial={{ y: 12, opacity: 0.6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.55}
            onDrag={(e) => {
              const v = Math.abs(x.get());
              if (v > 96 && !fired.current) {
                fired.current = true;
                haptic('tick');
              }
              if (v < 80) fired.current = false;
              void e;
            }}
            onDragEnd={(_, info) => {
              if (info.offset.x > 100 || info.velocity.x > 900) decide(1);
              else if (info.offset.x < -100 || info.velocity.x < -900) decide(-1);
              else fired.current = false;
            }}
            className="card-device absolute inset-0 cursor-grab p-4 active:cursor-grabbing"
          >
            <span className="foil" style={{ opacity: 0.6 }} />
            <span className="holo-line" />
            <div className="relative flex h-full flex-col items-center text-center">
              <div className="mt-2 flex items-center gap-1.5">
                <span className="chip" style={{ color: RARITY_COLOR[m.rarity], borderColor: `${RARITY_COLOR[m.rarity]}55` }}>
                  {RARITY_LABEL[m.rarity]}
                </span>
                <span className="chip">{card.placeIcon} {card.place}</span>
              </div>
              <div className="relative my-1 h-[190px] w-[110px]">
                <DeviceArt device={card.device} className="h-full w-full" />
              </div>
              <div className="text-[17px] font-extrabold leading-tight">
                {m.brand} {m.name}
              </div>
              <div className="mt-0.5 text-[12px] opacity-60">{m.flavor !== '—' ? m.flavor + ' · ' : ''}{m.tags.slice(0, 2).join(', ')}</div>
              <div className="mt-2 w-full space-y-1.5 text-left">
                <Row label="Заметил" value={card.hint} tone="amber" />
                <Row label="Глаз говорит" value={`≈ ${Math.round(fair)} Br`} tone="mint" />
                <Row label="Состояние" value={deviceGuess(card.device.condition)} tone="ice" />
              </div>
              <div className="mt-auto pt-3 text-[11px] opacity-55">← оставить · забрать →</div>
            </div>

            <motion.div style={{ opacity: takeOpacity }} className="absolute left-4 top-24 rotate-[-14deg] rounded-xl border-2 border-mint px-3 py-1 text-lg font-black text-mint">
              ЗАБРАТЬ
            </motion.div>
            <motion.div style={{ opacity: passOpacity }} className="absolute right-4 top-24 rotate-[14deg] rounded-xl border-2 border-blood px-3 py-1 text-lg font-black text-blood">
              МИМО
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {next && nm && (
          <div className="pointer-events-none absolute inset-0 scale-[0.96] translate-y-4 opacity-45">
            <div className="card-device h-full p-4">
              <div className="flex flex-col items-center gap-2">
                <div className="h-[120px] w-[70px]">
                  <DeviceArt device={next.device} className="h-full w-full" />
                </div>
                <div className="text-sm font-bold">
                  {nm.brand} {nm.name}
                </div>
                <div className="text-[11px] opacity-60">{next.hint}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <button onClick={() => decide(-1)} className="flex-1 rounded-2xl border border-blood/40 bg-blood/10 py-3 text-sm font-black text-blood tap-pop">
          Оставить
        </button>
        <button onClick={() => decide(1)} className="flex-1 rounded-2xl border border-mint/40 bg-mint/12 py-3 text-sm font-black text-mint tap-pop">
          Забрать
        </button>
      </div>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone: 'amber' | 'mint' | 'ice' }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-1.5 text-[12px]">
      <span className="opacity-60">{label}</span>
      <span className={clsx('font-bold', tone === 'amber' ? 'text-amber' : tone === 'mint' ? 'text-mint' : 'text-ice')}>{value}</span>
    </div>
  );
}

const deviceGuess = (c: number) => (c > 78 ? 'живый, почти новый' : c > 50 ? 'работает, но устал' : c > 25 ? 'труповат, нужен стол' : 'кирпич');
