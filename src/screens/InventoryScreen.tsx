import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { model, RARITY_COLOR } from '../game/data/devices';
import { SUPPLIES } from '../game/data/meta';
import { conditionOf, fairPrice } from '../game/economy';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { DeviceCard } from '../components/DeviceCard';
import { DeviceArt } from '../components/DeviceArt';
import { sfx } from '../fx/audio';

type Filter = 'all' | 'fix' | 'clean' | 'rare';
type SortMode = 'newest' | 'value' | 'condition' | 'rarity';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Всё' },
  { id: 'fix', label: 'Нужен стол' },
  { id: 'clean', label: 'Готово' },
  { id: 'rare', label: 'Редкое' },
];

export function InventoryScreen() {
  const inventory = useGame((s) => s.inventory);
  const donors = useGame((s) => s.donors);
  const supplies = useGame((s) => s.supplies);
  const capacity = useGame((s) => s.capacity());
  const scrap = useGame((s) => s.scrapDevice);
  const toDonor = useGame((s) => s.toDonor);
  const cancelListing = useGame((s) => s.cancelListing);
  const setInspect = useUi((s) => s.setInspect);
  const setBench = useUi((s) => s.setBench);
  const setTab = useUi((s) => s.setTab);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortMode>('newest');
  const [query, setQuery] = useState('');
  const listings = useGame((s) => s.listings);
  const gstate = useGame.getState();
  const listed = new Set(listings.map((l) => l.uid));

  const rarityOrder = { trash: 0, common: 1, rare: 2, epic: 3, legend: 4 } as const;
  const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU');
  const list = inventory
    .filter((d) => {
      if (listed.has(d.uid)) return false;
      const m = model(d.modelId);
      if (filter === 'fix' && d.condition >= 70) return false;
      if (filter === 'clean' && d.condition < 70) return false;
      if (filter === 'rare' && !(['rare', 'epic', 'legend'] as const).includes(m.rarity as 'rare' | 'epic' | 'legend')) return false;
      if (normalizedQuery && !`${m.brand} ${m.name} ${d.serial}`.toLocaleLowerCase('ru-RU').includes(normalizedQuery)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sort === 'value') return fairPrice(b, gstate) - fairPrice(a, gstate);
      if (sort === 'condition') return b.condition - a.condition;
      if (sort === 'rarity') return rarityOrder[model(b.modelId).rarity] - rarityOrder[model(a.modelId).rarity];
      return b.acquiredDay - a.acquiredDay;
    });

  const total = inventory.reduce((s, d) => s + fairPrice(d, gstate), 0);
  const occupied = Math.min(100, Math.round((inventory.length / Math.max(1, capacity)) * 100));
  const listedDevices = listings.map((listing) => ({ listing, device: inventory.find((d) => d.uid === listing.uid) })).filter((item): item is { listing: typeof listings[number]; device: NonNullable<typeof item.device> } => Boolean(item.device));
  const listedValue = listedDevices.reduce((sum, item) => sum + item.listing.price, 0);

  return (
    <div className="scroll-y h-full px-3 pb-[110px] pt-2">
      <div className="screen-hero mb-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[21px] font-black leading-none">Склад мастерской</h2>
            <p className="mt-1 text-[11px] text-white/55">Устройства, запасы и активные объявления</p>
          </div>
          <span className={clsx('chip shrink-0', inventory.length >= capacity && 'border-rose-300/30 text-rose-200')}>
            {inventory.length >= capacity ? 'Нет места' : `Свободно ${Math.max(0, capacity - inventory.length)}`}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/10 bg-black/25 p-2">
            <div className="text-[9px] font-bold text-white/45">УСТРОЙСТВА</div>
            <div className="mt-0.5 font-mono text-[17px] font-black">{inventory.length}<span className="text-[10px] text-white/40">/{capacity}</span></div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/25 p-2">
            <div className="text-[9px] font-bold text-white/45">ОБЪЯВЛЕНИЯ</div>
            <div className="mt-0.5 font-mono text-[17px] font-black">{listedDevices.length}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/25 p-2">
            <div className="text-[9px] font-bold text-white/45">ДОНОРЫ</div>
            <div className="mt-0.5 font-mono text-[17px] font-black">{donors.length}<span className="text-[10px] text-white/40">/10</span></div>
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
          <motion.div
            initial={false}
            animate={{ width: `${occupied}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
            className={clsx('h-full rounded-full', occupied >= 100 ? 'bg-rose-400' : occupied >= 80 ? 'bg-amber-300' : 'bg-emerald-300')}
          />
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-[10px]">
          <span className="text-white/50">Оценка всех устройств: <b className="font-mono text-emerald-200">{Math.round(total)} Br</b></span>
          <span className="text-white/45">В объявлениях: <b className="font-mono text-white/75">{Math.round(listedValue)} Br</b></span>
        </div>
      </div>

      <div className="mb-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5">
        <span className="text-sm opacity-60">⌕</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Найти модель, бренд или серийник…"
          aria-label="Поиск устройств на складе"
          className="min-w-0 flex-1 bg-transparent text-[12px] font-medium text-white outline-none placeholder:text-white/35"
        />
        {query && <button onClick={() => setQuery('')} className="rounded-md px-1.5 py-0.5 text-[11px] text-white/60">Сбросить</button>}
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-white/55">Показано: {list.length}</span>
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-white/40">Сортировка</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            aria-label="Сортировка склада"
            className="max-w-[132px] rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[10px] font-bold text-white outline-none"
          >
            <option value="newest">Сначала новые</option>
            <option value="value">По цене ↓</option>
            <option value="condition">По состоянию</option>
            <option value="rarity">По редкости</option>
          </select>
        </div>
      </div>

      <div className="no-scrollbar -mx-3 mb-3 flex gap-2 overflow-x-auto px-3">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => {
              setFilter(f.id);
              sfx.play('tap');
            }}
            className={clsx('chip shrink-0 py-2 px-3 tap-pop', filter === f.id && 'bg-ice/22 text-ice border-ice/50')}
          >
            {f.label}
          </button>
        ))}
      </div>

      <motion.div layout className="grid grid-cols-2 gap-2">
        <AnimatePresence mode="popLayout">
          {list.map((d) => (
            <motion.div
              key={d.uid}
              layout
              initial={{ opacity: 0, scale: 0.9, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            >
              <DeviceCard
                device={d}
                price={fairPrice(d, gstate)}
                cost={d.acquiredPrice}
                onClick={() => setInspect(d.uid)}
                footer={
                  <span className="flex gap-1">
                    <span
                      role="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setBench(d.uid);
                        setTab('bench');
                      }}
                      className="chip"
                    >
                      🔧
                    </span>
                    <span
                      role="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        scrap(d.uid);
                      }}
                      className="chip text-blood"
                    >
                      ♻️
                    </span>
                  </span>
                }
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {!list.length && (
        <div className="panel grid place-items-center p-8 text-center">
          <div>
            <div className="text-3xl">🗃️</div>
            <div className="mt-1 text-[13px] font-bold">Пусто</div>
            <div className="text-[11.5px] opacity-60">Ни одного аппарата под этим фильтром.</div>
          </div>
        </div>
      )}

      {/* расходники */}
      <div className="mb-1.5 mt-4 flex items-center justify-between"><h3 className="text-[14px] font-black">Расходники</h3><span className="text-[10px] text-white/40">Запасы мастерской</span></div>
      <div className="grid grid-cols-3 gap-2">
        {SUPPLIES.map((s) => (
          <div key={s.id} className={clsx('panel-flat p-2 text-center', (supplies[s.id] ?? 0) === 0 && 'opacity-45')}>
            <div className="text-lg">{s.icon}</div>
            <div className="text-[10.5px] leading-tight opacity-70">{s.label}</div>
            <div className="font-mono text-[14px] font-black">{supplies[s.id] ?? 0}</div>
          </div>
        ))}
      </div>

      {/* активные объявления */}
      {listedDevices.length > 0 && (
        <section className="mt-4">
          <div className="mb-2 flex items-end justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-black">На продаже</h3>
              <p className="text-[10px] text-white/45">Снятие объявления вернёт устройство в обычный список склада</p>
            </div>
            <span className="font-mono text-[11px] font-bold text-emerald-200">{Math.round(listedValue)} Br</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {listedDevices.map(({ listing, device }) => (
              <DeviceCard
                key={listing.id}
                device={device}
                price={listing.price}
                cost={device.acquiredPrice}
                onClick={() => setInspect(device.uid)}
                footer={
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      cancelListing(listing.id);
                      sfx.play('tap');
                    }}
                    className="chip whitespace-nowrap text-[9px]"
                    aria-label={`Снять объявление ${model(device.modelId).name}`}
                  >
                    Снять
                  </button>
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* доноры */}
      {donors.length > 0 && (
        <>
          <div className="mb-1.5 flex items-center justify-between"><h3 className="text-[14px] font-black">Донорский резерв</h3><span className="text-[10px] text-white/40">{donors.length}/10 мест</span></div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {donors.map((d) => (
              <div key={d.uid} className="panel-flat w-[96px] shrink-0 p-2 text-center">
                <div className="mx-auto h-14 w-10">
                  <DeviceArt device={d} className="h-full w-full" />
                </div>
                <div className="mt-1 truncate text-[10px] opacity-75">{model(d.modelId).name}</div>
                <div className="font-mono text-[10.5px]" style={{ color: RARITY_COLOR[model(d.modelId).rarity] }}>
                  {conditionOf(d)}%
                </div>
                <button onClick={() => scrap(d.uid)} className="mt-1 w-full rounded-lg bg-blood/20 py-1 text-[10px] font-bold text-blood tap-pop">
                  Разобрать
                </button>
                <button onClick={() => (toDonor(d.uid), setInspect(d.uid))} className="mt-1 w-full rounded-lg bg-white/8 py-1 text-[10px] tap-pop">
                  Осмотр
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
