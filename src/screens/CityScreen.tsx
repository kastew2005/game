import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { LOCATIONS } from '../game/data/world';
import { model, CLASS_SHORT, RARITY_COLOR } from '../game/data/devices';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { DeviceArt } from '../components/DeviceArt';
import { HaggleSheet } from '../components/HaggleSheet';
import { Sheet } from '../components/Sheet';
import { SwipeDeck } from '../components/SwipeDeck';
import { EventModal } from '../components/EventModal';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';
import type { Lot } from '../game/types';

export function CityScreen() {
  const day = useGame((s) => s.day);
  const rep = useGame((s) => s.rep);
  const lots = useGame((s) => s.lots);
  const finds = useGame((s) => s.finds);
  const events = useGame((s) => s.eventQueue);
  const log = useGame((s) => s.log);
  const search = useGame((s) => s.search);
  const [deck, setDeck] = useState(false);
  const prevFinds = useRef(finds.length);
  const [haggle, setHaggle] = useState<Lot | null>(null);
  const eventOpen = useUi((s) => s.eventOpen);
  const setEventOpen = useUi((s) => s.setEventOpen);

  useEffect(() => {
    if (finds.length > prevFinds.current) setDeck(true);
    prevFinds.current = finds.length;
  }, [finds.length]);

  return (
    <div className="scroll-y h-full px-3 pb-[110px] pt-2">
      <div className="mb-2 flex items-end justify-between">
        <div>
          <h2 className="text-[19px] font-black leading-none">Район</h2>
          <p className="mt-1 text-[12px] opacity-60">Осматривай лавки, урны и лотки. Время идёт.</p>
        </div>
        <AnimatePresence>
          {finds.length > 0 && (
            <motion.button
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                setDeck(true);
                sfx.play('pick');
                haptic('medium');
              }}
              className="rounded-2xl bg-amber/90 px-4 py-2.5 text-sm font-black text-ink glow-amber"
            >
              👀 Находки · {finds.length}
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* локации */}
      <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
        {LOCATIONS.map((loc) => {
          const locked = day < loc.unlockDay || rep < loc.unlockRep;
          return (
            <motion.button
              key={loc.id}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                if (locked) {
                  uiToast(loc, day, rep);
                  sfx.play('error');
                  return;
                }
                search(loc.id);
              }}
              className={clsx(
                'panel relative w-[164px] shrink-0 overflow-hidden p-3 text-left tap-pop',
                locked && 'opacity-55',
              )}
              style={{ background: `linear-gradient(160deg, ${loc.scene[0]}, ${loc.scene[1]})` }}
            >
              <div className="absolute -right-4 -top-4 text-[54px] opacity-25">{loc.icon}</div>
              <div className="relative">
                <div className="text-[13px] font-extrabold leading-tight">{loc.name}</div>
                <div className="mt-0.5 text-[10.5px] leading-tight opacity-65">{loc.sub}</div>
                <div className="mt-2 flex items-center gap-1">
                  <span className="chip">{locked ? `🔒 день ${loc.unlockDay} / ${loc.unlockRep}★` : `⌛ ${loc.ap}`}</span>
                  {loc.lots > 1.2 && <span className="chip text-ice">лоты</span>}
                  {loc.finds > 1 && <span className="chip text-mint">находки</span>}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* оптовая точка: короб-микс */}
      {(() => {
        const ws = [...LOCATIONS].reverse().find((l) => l.lots > 1.5 && day >= l.unlockDay && rep >= l.unlockRep);
        if (!ws) return null;
        const price = Math.round(38 + rep * 0.7 + day * 4);
        return (
          <motion.button
            layout
            whileTap={{ scale: 0.97 }}
            onClick={() => useGame.getState().buyCrate(ws.id)}
            className="panel mt-3 flex w-full items-center gap-3 overflow-hidden p-3 text-left"
            style={{ background: `linear-gradient(120deg, ${ws.scene[0]}, ${ws.scene[1]})` }}
          >
            <span className="text-2xl">📦</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-extrabold">{ws.name}: короб «микс 3 шт»</span>
              <span className="block text-[11px] opacity-65">Как повезёт: три аппарата, часто мёртвые, иногда золото</span>
            </span>
            <span className="font-mono text-[15px] font-black text-amber">{price} Br</span>
          </motion.button>
        );
      })()}

      {/* барахолка */}
      <div className="mt-4 mb-2 flex items-center justify-between">
        <h3 className="text-[15px] font-black">Лоты и объявления</h3>
        <span className="chip">{lots.filter((l) => !l.gone).length} живых</span>
      </div>

      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {lots
            .filter((l) => !l.gone)
            .map((lot, i) => (
              <motion.div
                key={lot.id}
                layout
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -90, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28, delay: Math.min(0.16, i * 0.04) }}
                className="panel flex items-center gap-3 p-2.5"
              >
                <div className="h-[76px] w-[46px] shrink-0">
                  <DeviceArt device={lot.device} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13.5px] font-extrabold leading-tight truncate">
                      {model(lot.device.modelId).brand} {model(lot.device.modelId).name}
                    </span>
                    <span className="chip shrink-0" style={{ color: RARITY_COLOR[model(lot.device.modelId).rarity] }}>
                      {CLASS_SHORT[model(lot.device.modelId).class]}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                    <span>{lot.seller.avatar}</span>
                    <span className="font-bold">{lot.seller.name}</span>
                    <span className="opacity-55">· {lot.seller.temper}</span>
                    <span className={clsx('ml-auto font-mono', lot.honesty > 0.7 ? 'text-mint' : lot.honesty > 0.4 ? 'text-amber' : 'text-blood')}>
                      {'★'.repeat(Math.max(1, Math.round(lot.honesty * 5)))}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] italic opacity-60 truncate">{lot.blurb}</div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="chip">заявлено {lot.claimedCondition}%</span>
                    <span className="font-mono text-[15px] font-black">{Math.round(lot.ask)} Br</span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1.5">
                  <button onClick={() => setHaggle(lot)} className="rounded-xl bg-ice/85 px-3 py-2 text-[12px] font-black text-ink tap-pop">
                    Торг
                  </button>
                  <button
                    onClick={() => {
                      useGame.getState().buyLot(lot.id, lot.ask);
                    }}
                    className="rounded-xl bg-mint/85 px-3 py-2 text-[12px] font-black text-ink tap-pop"
                  >
                    Взять
                  </button>
                </div>
              </motion.div>
            ))}
        </AnimatePresence>
        {!lots.filter((l) => !l.gone).length && (
          <div className="panel-flat p-4 text-center text-[12px] opacity-60">
            Лотов нет. Сходи в другой двор или подожди следующий слот — продавцы подтянутся.
          </div>
        )}
      </div>

      {/* события */}
      {events.length > 0 && (
        <motion.button
          layout
          onClick={() => setEventOpen(true)}
          whileTap={{ scale: 0.97 }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="panel mt-3 flex w-full items-center gap-3 border-amber/40 p-3 glow-amber"
        >
          <span className="text-2xl">{events[0].icon}</span>
          <span className="min-w-0 flex-1 text-left">
            <span className="block text-[13px] font-extrabold">{events[0].title}</span>
            <span className="block truncate text-[11.5px] opacity-70">{events[0].text}</span>
          </span>
          <span className="chip text-amber">открыть</span>
        </motion.button>
      )}

      {/* журнал */}
      <div className="mt-4">
        <h3 className="mb-1.5 text-[13px] font-black opacity-80">Журнал района</h3>
        <div className="panel-flat space-y-1 p-3 text-[11.5px] leading-snug opacity-75">
          {log.slice(0, 5).map((l, i) => (
            <div key={i} className={clsx(i === 0 && 'text-paper opacity-100')}>
              {l}
            </div>
          ))}
        </div>
      </div>

      <Sheet open={deck} onClose={() => setDeck(false)} title="Что лежит на лавочке">
        <SwipeDeck cards={finds} onDone={() => setDeck(false)} />
      </Sheet>
      <HaggleSheet lot={haggle} onClose={() => setHaggle(null)} />
      <EventModal open={eventOpen} onClose={() => setEventOpen(false)} />
    </div>
  );
}

function uiToast(loc: (typeof LOCATIONS)[number], day: number, rep: number) {
  useUi.getState().toast({
    icon: '🔒',
    title: loc.name + ' — рано',
    text: `Нужен день ${loc.unlockDay} (сейчас ${day}) и репутация ${loc.unlockRep}★ (сейчас ${Math.round(rep)}).`,
    tone: 'bad',
  });
}
