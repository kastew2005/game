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
  const money = useGame((s) => s.money);
  const ap = useGame((s) => s.ap);
  const slot = useGame((s) => s.slot);
  const inventory = useGame((s) => s.inventory);
  const buyers = useGame((s) => s.buyers);
  const listings = useGame((s) => s.listings);
  const offersCount = useGame((s) => s.listings.reduce((n, listing) => n + listing.offers.length, 0));
  const damagedCount = useGame((s) => s.inventory.filter((device) => device.condition < 70).length);
  const setTab = useUi((s) => s.setTab);
  const lots = useGame((s) => s.lots);
  const finds = useGame((s) => s.finds);
  const events = useGame((s) => s.eventQueue);
  const log = useGame((s) => s.log);
  const search = useGame((s) => s.search);
  const [deck, setDeck] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(LOCATIONS[0].id);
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
      <div className="screen-hero mb-3 p-4">
        <div className="pointer-events-none absolute -right-8 -top-12 h-32 w-32 rounded-full bg-sky-300/10 blur-3xl" />
        <div className="relative flex items-end justify-between gap-2">
        <div>
          <div className="mb-1 text-[9px] font-black uppercase tracking-[.24em] text-sky-200/55">РАЙОН · ПОИСК И НАХОДКИ</div>
          <h2 className="text-[22px] font-black leading-none tracking-tight">Район</h2>
          <p className="mt-1 text-[11px] text-white/55">Выбирай место, осматривайся и ищи устройства для выгодной сделки.</p>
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
      </div>

      <section className="mb-4 overflow-hidden rounded-[24px] border border-sky-200/15 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/60 p-3.5 shadow-[0_18px_40px_-25px_rgba(56,189,248,.45)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[9px] font-black uppercase tracking-[.22em] text-sky-200/55">ЦЕНТР УПРАВЛЕНИЯ · ДЕНЬ {day}</div>
            <h3 className="mt-1 text-[19px] font-black leading-tight">Смена под контролем</h3>
            <p className="mt-1 text-[10.5px] text-white/55">Выбирай следующее дело — всё важное теперь под рукой.</p>
          </div>
          <div className="rounded-2xl border border-emerald-300/15 bg-emerald-300/[.07] px-3 py-2 text-right">
            <div className="text-[8px] uppercase tracking-wider text-emerald-100/55">Баланс</div>
            <div className="mt-0.5 font-mono text-[16px] font-black text-emerald-200">{Math.round(money).toLocaleString('ru-RU')} Br</div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <div className="rounded-xl border border-white/8 bg-white/[.04] p-2"><div className="text-[8px] text-white/40">Энергия</div><div className="mt-0.5 text-[14px] font-black">{ap} AP</div><div className="text-[8px] text-white/35">Период {slot + 1}/4</div></div>
          <div className="rounded-xl border border-white/8 bg-white/[.04] p-2"><div className="text-[8px] text-white/40">Устройства</div><div className="mt-0.5 text-[14px] font-black">{inventory.length}</div><div className="text-[8px] text-white/35">На складе</div></div>
          <div className="rounded-xl border border-white/8 bg-white/[.04] p-2"><div className="text-[8px] text-white/40">Покупатели</div><div className="mt-0.5 text-[14px] font-black">{buyers.length}</div><div className="text-[8px] text-white/35">Активные</div></div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { id: 'bench' as const, icon: '🧰', title: 'К ремонту', hint: 'Диагностика и пайка' },
            { id: 'inv' as const, icon: '📦', title: 'Открыть склад', hint: 'Устройства и детали' },
            { id: 'sales' as const, icon: '🤝', title: 'На торговлю', hint: 'Покупатели и магазин' },
            { id: 'business' as const, icon: '🏪', title: 'Развивать бизнес', hint: 'Мастерская и развитие' },
          ].map((item) => <button key={item.id} onClick={() => setTab(item.id)} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[.045] p-2.5 text-left transition-colors active:bg-sky-300/10">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-300/10 text-lg">{item.icon}</span>
            <span className="min-w-0"><span className="block truncate text-[10.5px] font-black">{item.title}</span><span className="mt-0.5 block truncate text-[8.5px] text-white/40">{item.hint}</span></span>
            <span className="ml-auto text-[12px] text-white/25">›</span>
          </button>)}
        </div>
        <div className="mt-3 rounded-xl border border-amber-200/10 bg-amber-200/[.045] p-2.5">
          <div className="mb-1.5 flex items-center justify-between"><span className="text-[9px] font-black uppercase tracking-[.16em] text-amber-100/65">Сводка смены</span><span className="text-[8px] text-white/35">живые данные</span></div>
          <div className="grid gap-1.5 text-[10px] text-white/70">
            {finds.length > 0 && <button onClick={() => setDeck(true)} className="flex items-center gap-2 text-left"><span>👀</span><span className="flex-1">Новые находки ждут осмотра</span><b className="text-amber-200">{finds.length}</b><span>›</span></button>}
            {events.length > 0 && <button onClick={() => setEventOpen(true)} className="flex items-center gap-2 text-left"><span>⚡</span><span className="flex-1">Есть события, требующие решения</span><b className="text-amber-200">{events.length}</b><span>›</span></button>}
            {listings.length > 0 && <button onClick={() => setTab('sales')} className="flex items-center gap-2 text-left"><span>💬</span><span className="flex-1">Проверь предложения по объявлениям</span><b className="text-sky-200">{listings.length}</b><span>›</span></button>}
            {!finds.length && !events.length && !listings.length && <div className="flex items-center gap-2"><span>✓</span><span>Срочных дел нет. Можно отправляться на поиски.</span></div>}
          </div>
        </div>
        <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-[.18em] text-white/45">Что стоит сделать</span>
            <span className="text-[8px] text-white/30">подсказки по ситуации</span>
          </div>
          <div className="grid gap-1.5">
            {damagedCount > 0 && <button onClick={() => setTab('bench')} className="flex items-center gap-2 rounded-xl bg-rose-300/[.06] px-2.5 py-2 text-left">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-300/10">🛠️</span><span className="min-w-0 flex-1"><span className="block text-[10px] font-bold">Проверить состояние устройств</span><span className="block text-[8.5px] text-white/40">Есть аппараты с состоянием ниже 70%</span></span><b className="text-[11px] text-rose-200">{damagedCount}</b><span className="text-white/30">›</span>
            </button>}
            {offersCount > 0 && <button onClick={() => setTab('sales')} className="flex items-center gap-2 rounded-xl bg-emerald-300/[.06] px-2.5 py-2 text-left">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-300/10">💬</span><span className="min-w-0 flex-1"><span className="block text-[10px] font-bold">Ответить на предложения</span><span className="block text-[8.5px] text-white/40">Покупатели уже прислали оферты</span></span><b className="text-[11px] text-emerald-200">{offersCount}</b><span className="text-white/30">›</span>
            </button>}
            {ap <= 1 && <div className="flex items-center gap-2 rounded-xl bg-amber-200/[.05] px-2.5 py-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-200/10">⏳</span><span className="min-w-0 flex-1"><span className="block text-[10px] font-bold">Действий почти не осталось</span><span className="block text-[8.5px] text-white/40">Можно завершить период и перейти дальше</span></span><b className="text-[11px] text-amber-100">{ap} AP</b>
            </div>}
            {damagedCount === 0 && offersCount === 0 && ap > 1 && <div className="flex items-center gap-2 rounded-xl bg-sky-300/[.05] px-2.5 py-2 text-[10px] text-white/65"><span>✨</span><span>Всё спокойно — можно заняться поиском или развитием мастерской.</span></div>}
          </div>
        </div>
      </section>

      {/* карта района: отдельные места с собственным характером */}
      {(() => {
        const selected = LOCATIONS.find((loc) => loc.id === selectedLocation) ?? LOCATIONS[0];
        const profiles: Record<string, { district: string; mood: string; story: string; sounds: string; risk: string }> = {
          yard: { district: 'ЖИЛОЙ КВАРТАЛ', mood: 'Спокойно, но внимательно', story: 'Обычный панельный двор. Здесь знают друг друга в лицо, а потерянные устройства чаще всего лежат там, где никто не станет долго искать.', sounds: 'Детская площадка, хлопающие двери подъезда, далёкий лай собак.', risk: 'Низкий' },
          'bus-stop': { district: 'ТРАНСПОРТНЫЙ УЗЕЛ', mood: 'Постоянное движение', story: 'Люди торопятся, такси меняются одно за другим. На остановке можно найти забытые вещи, а у водителей — быстро договориться о покупке.', sounds: 'Шум моторов, объявление маршрута, мокрый асфальт.', risk: 'Ниже среднего' },
          market: { district: 'ТОРГОВЫЙ РЯД', mood: 'Шумно и азартно', story: 'Ряды б/у техники, продавцы с характером и вечный торг. Находок мало, зато выбор лотов заметно шире.', sounds: 'Голоса торговцев, скрип тележек, звон мелочи.', risk: 'Средний' },
          mall: { district: 'ГОРОДСКОЙ ЦЕНТР', mood: 'Ярко и людно', story: 'Большой торговый центр с дорогими витринами и потоком посетителей. Хорошие экземпляры встречаются чаще, но и цены здесь кусаются.', sounds: 'Музыка из магазинов, эскалаторы, гул толпы.', risk: 'Повышенный' },
          garage: { district: 'ПРОМЗОНА', mood: 'Грубая работа и свои правила', story: 'Гаражные кооперативы, мастерские и коробки с донорами. Можно найти выгодные партии, но случайных людей здесь не любят.', sounds: 'Металлические ворота, радио из гаража, инструмент.', risk: 'Высокий' },
          depot: { district: 'ОПТОВАЯ ОКРАИНА', mood: 'Большие партии — большие риски', story: 'Склад возвратов и оптовые коробки. Здесь попадаются редкие экземпляры, но без проверки можно привезти домой целую коробку проблем.', sounds: 'Погрузчик, паллеты, гул складского ангара.', risk: 'Очень высокий' },
        };
        const profile = profiles[selected.id] ?? profiles.yard;
        const isOpen = day >= selected.unlockDay && rep >= selected.unlockRep;
        const meter = (value: number, max: number) => Math.max(8, Math.min(100, (value / max) * 100));
        return (
          <section className="mt-3">
            <div className="mb-2 flex items-end justify-between">
              <div><div className="text-[10px] font-black uppercase tracking-[.22em] text-ice/70">МАРШРУТ ПО РАЙОНУ</div><h3 className="mt-0.5 text-[16px] font-black">Локации</h3></div>
              <span className="chip">{LOCATIONS.filter((loc) => day >= loc.unlockDay && rep >= loc.unlockRep).length}/{LOCATIONS.length} открыто</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {LOCATIONS.map((loc, index) => {
                const isLocked = day < loc.unlockDay || rep < loc.unlockRep;
                const active = selected.id === loc.id;
                return (
                  <motion.button
                    key={loc.id}
                    layout
                    whileTap={{ scale: 0.97 }}
                    onClick={() => { setSelectedLocation(loc.id); if (isLocked) sfx.play('error'); else { sfx.play('back'); haptic('light'); } }}
                    className={clsx('relative min-h-[124px] overflow-hidden rounded-[20px] border p-3 text-left shadow-[0_12px_26px_-20px_rgba(0,0,0,.95)] transition-all', active ? 'border-sky-200/65 ring-1 ring-sky-200/15 shadow-[0_0_26px_-12px_rgba(125,211,252,.85)]' : 'border-white/10', isLocked && 'opacity-55 grayscale-[.2]')}
                    style={{ background: `linear-gradient(145deg, ${loc.scene[0]}, ${loc.scene[1]})` }}
                  >
                    <div className="absolute -right-2 -top-4 text-[66px] opacity-[.14]">{loc.icon}</div>
                    <div className="absolute inset-x-0 bottom-0 h-10" style={{ background: 'linear-gradient(0deg,rgba(0,0,0,.32),transparent)' }} />
                    <div className="relative flex h-full flex-col">
                      <div className="flex items-center justify-between"><span className="text-[9px] font-black tracking-[.16em] opacity-60">0{index + 1} · {isLocked ? 'ЗАКРЫТО' : 'ДОСТУПНО'}</span><span>{isLocked ? '🔒' : active ? '◉' : '↗'}</span></div>
                      <div className="mt-4 text-[12px] font-black leading-tight">{loc.name}</div>
                      <div className="mt-1 text-[10px] leading-snug opacity-65">{loc.sub}</div>
                      <div className="mt-auto pt-2 text-[9px] font-bold text-white/65">{isLocked ? `Открытие: день ${loc.unlockDay} · ${loc.unlockRep}★` : `⌛ ${loc.ap} действия · ${profiles[loc.id]?.district === 'ПРОМЗОНА' ? 'доноры' : loc.lots > 1.2 ? 'много лотов' : 'поиск'}`}</div>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={selected.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .18 }} className="mt-3 overflow-hidden rounded-[26px] border border-white/10 bg-slate-950/85 shadow-[0_22px_48px_-24px_rgba(0,0,0,.98)] backdrop-blur-xl">
                <div className="relative h-[168px] overflow-hidden" style={{ background: `linear-gradient(135deg,${selected.scene[0]},${selected.scene[1]})` }}>
                  <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(90deg,transparent 49%,rgba(255,255,255,.12) 50%,transparent 51%),linear-gradient(0deg,transparent 49%,rgba(255,255,255,.08) 50%,transparent 51%)', backgroundSize: '28px 28px' }} />
                  <div className="absolute bottom-0 left-0 right-0 h-[68%] flex items-end justify-around px-3">
                    {[0,1,2,3,4,5,6].map((n) => <div key={n} className="w-[12%] rounded-t-md border border-white/10 bg-slate-950/45" style={{ height: `${30 + ((n * 17 + selected.id.length * 9) % 62)}%` }}><div className="grid h-full grid-cols-2 gap-1 p-1 opacity-45">{[0,1,2,3].map((v) => <i key={v} className="rounded-[2px] bg-amber/60" />)}</div></div>)}
                  </div>
                  <div className="absolute bottom-3 left-4 text-[86px] leading-none drop-shadow-[0_12px_18px_rgba(0,0,0,.65)]">{selected.icon}</div>
                  <div className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/25 px-2.5 py-1 text-[9px] font-black tracking-[.14em]">{profile.district}</div>
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/90 to-transparent" />
                  <div className="absolute bottom-3 right-4 text-right"><div className="text-[10px] font-bold text-white/65">{profile.mood}</div><div className="text-[17px] font-black">{selected.name}</div></div>
                </div>
                <div className="p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2"><span className="text-[9px] font-black uppercase tracking-[.2em] text-sky-200/55">Паспорт локации</span><span className="rounded-full border border-white/10 bg-white/[.04] px-2 py-1 text-[9px] font-bold text-white/55">ДОСТУП {isOpen ? 'ОТКРЫТ' : 'ЗАКРЫТ'}</span></div>
                  <p className="text-[11.5px] leading-relaxed text-white/75">{profile.story}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-white/8 bg-white/[.04] p-2.5"><div className="text-[9px] uppercase tracking-wider text-white/45">Атмосфера</div><div className="mt-1 text-[10.5px] font-semibold">{profile.sounds}</div></div>
                    <div className="rounded-xl border border-white/8 bg-white/[.04] p-2.5"><div className="text-[9px] uppercase tracking-wider text-white/45">Риск</div><div className="mt-1 text-[11px] font-black">{profile.risk}</div><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-rose-400" style={{ width: `${meter(selected.risk, .45)}%` }} /></div></div>
                  </div>
                  <div className="mt-3">
                    <div className="mb-2 flex items-center justify-between"><span className="text-[11px] font-black">Точки интереса</span><span className="text-[9px] text-white/40">{selected.spots.length} мест</span></div>
                    <div className="grid gap-1.5">
                      {selected.spots.map((spot, i) => <div key={spot} className="flex items-center gap-2 rounded-lg bg-white/[.035] px-2.5 py-2"><span className="grid h-6 w-6 place-items-center rounded-lg bg-white/[.07] text-[10px] font-black text-ice">{i + 1}</span><span className="text-[10.5px] text-white/75">{spot}</span><span className="ml-auto text-[10px] text-white/25">↗</span></div>)}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-white/[.04] p-2.5"><div className="text-[9px] text-white/45">Индекс находок</div><div className="mt-1 text-[13px] font-black text-emerald-200">{Math.round(selected.finds * 100)}%</div><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-emerald-300" style={{ width: `${meter(selected.finds, 1.5)}%` }} /></div></div>
                    <div className="rounded-xl bg-white/[.04] p-2.5"><div className="text-[9px] text-white/45">Торговая активность</div><div className="mt-1 text-[13px] font-black text-ice">{selected.lots.toFixed(1)}×</div><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-sky-300" style={{ width: `${meter(selected.lots, 2.5)}%` }} /></div></div>
                  </div>
                  {isOpen ? <button onClick={() => search(selected.id)} className="mt-3 w-full rounded-xl bg-gradient-to-r from-sky-300 to-emerald-300 py-3 text-[12px] font-black text-slate-950 shadow-lg shadow-sky-950/30 tap-pop">🚶 Отправиться на поиск · {selected.ap} AP</button> : <div className="mt-3 rounded-xl border border-amber/20 bg-amber/5 p-3 text-center text-[10.5px] font-bold text-amber">🔒 Нужно: день {selected.unlockDay} и репутация {selected.unlockRep}★</div>}
                </div>
              </motion.div>
            </AnimatePresence>
          </section>
        );
      })()}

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
