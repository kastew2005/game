import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { model, MODELS, CLASS_LABEL, RARITY_COLOR } from '../game/data/devices';
import { CHANNEL_INFO, CHANNEL_LABEL } from '../game/data/world';
import { conditionLabel, demandOf, fairPrice } from '../game/economy';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { DeviceArt } from '../components/DeviceArt';
import { Sheet } from '../components/Sheet';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';
import { field } from '../fx/particles';
import type { Channel, Device, Listing } from '../game/types';

/* ============================================================
   ПРОДАЖИ: каналы, «как подаём товар», оферты, живые клиенты.
   ============================================================ */

const CLAIMS: { id: Listing['claim']; label: string; icon: string; risk: number; bonus: number; desc: string }[] = [
  { id: 'honest', label: 'Честно', icon: '🟢', risk: 0.05, bonus: 0.9, desc: 'Опишу все косяки. Дешевле, но клиенты довольны.' },
  { id: 'as-is', label: 'Как есть', icon: '🟡', risk: 0.25, bonus: 1.0, desc: 'Стандарт барахолки: «рабочий, торг уместен».' },
  { id: 'perfect', label: 'Как идеал', icon: '🔴', risk: 0.65, bonus: 1.18, desc: 'Максимальная цена. Риск возврата и конфликта.' },
];

export function SalesScreen() {
  const inventory = useGame((s) => s.inventory);
  const listings = useGame((s) => s.listings);
  const buyers = useGame((s) => s.buyers);
  const regularCustomersState = useGame((s) => s.regularCustomers);
  const regularCustomers = regularCustomersState ?? [];
  const cancel = useGame((s) => s.cancelListing);
  const pull = useGame((s) => s.pullOffers);
  const accept = useGame((s) => s.acceptOffer);
  const serve = useGame((s) => s.serveBuyer);
  const sellUid = useUi((s) => s.sellUid);
  const setSell = useUi((s) => s.setSell);
  const [serveFor, setServeFor] = useState<string | null>(null);
  const gstate = useGame.getState();

  const day = useGame((st) => st.day);
  const slot = useGame((st) => st.slot);
  const rep = useGame((st) => st.rep);
  const weather = useGame((st) => st.weather);
  const bench = useGame((st) => st.bench);

  const demand = useMemo(
    () =>
      (['disposable', 'pod', 'mod'] as const).map((c) => ({
        class: c,
        value: demandOf({ rep, day, slot, weather, bench }, MODELS.find((m) => m.class === c)!),
      })),
    [day, slot, rep, weather, bench],
  );

  return (
    <div className="scroll-y h-full px-3 pb-[110px] pt-2">
      <div className="screen-hero mb-3 p-4">
        <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="relative flex items-end justify-between gap-2">
          <div><div className="mb-1 text-[9px] font-black uppercase tracking-[.22em] text-emerald-200/55">БАРАХОЛКА · ПОКУПАТЕЛИ И СДЕЛКИ</div><h2 className="text-[23px] font-black tracking-tight">Продажи</h2><p className="mt-1 text-[11px] text-white/55">Выставляй устройства, сравнивай предложения и выбирай выгодную цену.</p></div>
        <button
          onClick={() => {
            if (!inventory.filter((d) => !listings.some((l) => l.uid === d.uid)).length) {
              useUi.getState().toast({ icon: '📭', title: 'Нечего продавать', text: 'Сначала подбери или почини.', tone: 'bad' });
              sfx.play('error');
              return;
            }
            setSell(inventory[0].uid);
          }}
          className="rounded-2xl bg-mint/90 px-4 py-2.5 text-sm font-black text-ink glow-mint tap-pop"
        >
          + Выставить
        </button>
      </div>
      </div>

      {/* спрос */}
      <div className="mb-3 rounded-[22px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 p-3.5 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)]">
        <div className="mb-1.5 text-[12px] font-black opacity-80">Что сейчас покупают</div>
        <div className="grid grid-cols-3 gap-2">
          {demand.map((d) => (
            <div key={d.class} className="text-center">
              <div className="text-[10.5px] uppercase tracking-wide opacity-60">{CLASS_LABEL[d.class]}</div>
              <div className="bar mt-1 pulse-bar h-[6px]">
                <motion.i animate={{ width: `${Math.min(100, d.value * 62)}%` }} style={{ background: d.value > 1.05 ? 'linear-gradient(90deg,#5fd0a8,#4cc2ff)' : 'linear-gradient(90deg,#ffb347,#ff5d73)' }} />
              </div>
              <div className="mt-0.5 font-mono text-[11px] font-bold">{d.value.toFixed(2)}×</div>
            </div>
          ))}
        </div>
      </div>

      {/* постоянные клиенты */}
      {regularCustomers.length > 0 && (
        <section className="mb-4 rounded-[20px] border border-amber/20 bg-amber/[.06] p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[13px] font-black">⭐ Постоянные клиенты</h3>
            <span className="text-[10px] text-white/45">{regularCustomers.length} знакомых</span>
          </div>
          <div className="space-y-2">
            {regularCustomers.slice(0, 4).map((customer) => (
              <div key={customer.id} className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/[.06] text-xl">{customer.avatar}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold">{customer.name} <span className="font-normal text-white/40">· {customer.visits} {customer.visits === 1 ? 'визит' : customer.visits < 5 ? 'визита' : 'визитов'}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-amber" style={{ width: customer.trust + '%' }} /></div>
                </div>
                <span className="font-mono text-[10px] text-amber">{customer.trust}/100</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-white/45">Чем выше доверие, тем требовательнее и выгоднее поручения.</p>
        </section>
      )}

      {/* живые клиенты */}
      <h3 className="mb-2 flex items-center gap-2 text-[14px] font-black">Покупатели рядом ({buyers.length})</h3>
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {buyers.map((b) => {
            const fit = inventory.filter((d) => d.condition > 12);
            return (
              <motion.div
                key={b.id}
                layout
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 22, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="buyer-market-card overflow-hidden rounded-[22px] border p-3.5"
              >
                <div className="flex items-center gap-2">
                  <span className="buyer-avatar grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl">{b.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-black tracking-tight">{b.name}</div>
                    <div className="mt-0.5 truncate text-[10px] italic text-white/55">«{b.text}»</div>
                  </div>
                  <span className="chip">{CHANNEL_LABEL[b.channel]}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="buyer-budget rounded-lg px-2 py-1 text-[9px] font-bold">Бюджет <b className="ml-1 font-mono text-emerald-300">{b.budget} Br</b></span>
                  {b.want.modelId ? <span className="market-tag">🎯 Модель: {model(b.want.modelId).brand} {model(b.want.modelId).name}</span> : b.want.class && <span className="market-tag">Ищет: {CLASS_LABEL[b.want.class]}</span>}
                  <span className="market-tag">Состояние от {b.want.minCondition}%</span>
                  {b.want.tag && <span className="market-tag">Интерес: {b.want.tag}</span>}
                  <button
                    onClick={() => {
                      if (!fit.length) {
                        useUi.getState().toast({ icon: '🚫', title: 'Нечего предложить', text: 'Инвентарь пуст.', tone: 'bad' });
                        return;
                      }
                      setServeFor(b.id);
                      sfx.play('tick');
                    }}
                    className="ml-auto rounded-xl bg-amber/90 px-3 py-1.5 text-[11.5px] font-black text-ink tap-pop"
                  >
                    Подобрать
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {!buyers.length && <div className="rounded-[18px] border border-white/10 bg-white/[.035] p-3 text-[12px] text-white/60">Сейчас никто не подошёл. Подними репутацию или выставь объявление.</div>}
      </div>

      {/* объявления */}
      <h3 className="mb-2 mt-4 flex items-center gap-2 text-[14px] font-black">Мои объявления ({listings.length})</h3>
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {listings.map((l) => {
            const d = inventory.find((x) => x.uid === l.uid);
            if (!d) return null;
            const m = model(d.modelId);
            const fair = fairPrice(d, gstate);
            return (
              <motion.div key={l.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94 }} className="listing-market-card overflow-hidden rounded-[22px] border p-3.5">
                <div className="flex items-center gap-2">
                  <div className="device-listing-visual relative grid h-[76px] w-[62px] shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10" style={{ '--listing-glow': RARITY_COLOR[m.rarity] } as React.CSSProperties}>
                    <div className="h-[68px] w-[40px]"><DeviceArt device={d} className="h-full w-full" /></div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-extrabold">
                      {m.brand} {m.name}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px] text-white/50">
                      <span className="market-tag">{CHANNEL_INFO[l.channel].icon} {CHANNEL_LABEL[l.channel]}</span><span>· {l.views} просмотров</span>
                    </div>
                    <div className="mt-1 text-[9px] text-white/45">Состояние {d.condition}% · оценка {Math.round(fair)} Br</div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="font-mono text-[16px] font-black">{Math.round(l.price)} Br</span>
                      <span className="chip" style={{ color: RARITY_COLOR[m.rarity] }}>
                        {CLAIMS.find((c) => c.id === l.claim)?.icon} {CLAIMS.find((c) => c.id === l.claim)?.label}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-2 space-y-1.5">
                  {l.offers.length === 0 && <div className="text-[11.5px] opacity-55">Офертов пока нет.</div>}
                  {l.offers.map((o) => (
                    <motion.div
                      key={o.buyerId}
                      layout
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="offer-row flex items-center gap-2 rounded-xl px-2.5 py-2"
                    >
                      <span>{o.avatar}</span>
                      <span className="text-[12px] font-bold">{o.name}</span>
                      <span className={clsx('font-mono text-[13px] font-black', o.money >= l.price ? 'text-mint' : o.money >= fair * 0.9 ? 'text-ice' : 'text-amber')}>
                        {Math.round(o.money)} Br
                      </span>
                      <button
                        onClick={(e) => {
                          accept(l.id, o.buyerId);
                          (e.currentTarget as HTMLButtonElement).animate?.(
                            [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }],
                            { duration: 300 },
                          );
                          field.spawn('coin', e.clientX, e.clientY, 12);
                          haptic('success');
                        }}
                        className="ml-auto rounded-lg bg-mint/90 px-3 py-1.5 text-[11.5px] font-black text-ink tap-pop"
                      >
                        Продать
                      </button>
                    </motion.div>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <button onClick={() => pull(l.id)} className="flex-1 rounded-xl border border-ice/40 bg-ice/12 py-2 text-[12px] font-bold text-ice tap-pop">
                    📱 Проверить оферты
                  </button>
                  <button onClick={() => cancel(l.id)} className="rounded-xl border border-white/15 px-4 py-2 text-[12px] font-bold tap-pop">
                    Снять
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {!listings.length && <div className="panel-flat p-3 text-[12px] opacity-60">Объявлений нет. Выставь что-нибудь — на барахолке платят больше.</div>}
      </div>

      <SellSheet open={!!sellUid} onClose={() => setSell(null)} />

      {/* подбор под клиента */}
      <Sheet open={!!serveFor} onClose={() => setServeFor(null)} title="Что предлагаем">
        <div className="space-y-2">
          {inventory.filter((d) => !listings.some((l) => l.uid === d.uid)).map((d) => (
            <PickRow key={d.uid} device={d} buyerId={serveFor!} onDone={() => setServeFor(null)} serve={serve} />
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function PickRow({ device, buyerId, onDone, serve }: { device: Device; buyerId: string; onDone: () => void; serve: (b: string, d: string, p: number) => void }) {
  const buyers = useGame((s) => s.buyers);
  const b = buyers.find((x) => x.id === buyerId);
  const gstate = useGame.getState();
  const m = model(device.modelId);
  const fair = fairPrice(device, gstate);
  const price = Math.min(b?.budget ?? Math.round(fair), Math.round(fair * 1.06));
  const match = b && (!b.want.class || b.want.class === m.class) && (!b.want.modelId || b.want.modelId === m.id) && device.condition >= b.want.minCondition;
  return (
    <button
      onClick={() => {
        serve(buyerId, device.uid, price);
        onDone();
      }}
      className={clsx('pick-device-row flex w-full items-center gap-2 rounded-2xl border p-2.5 text-left tap-pop', match ? 'border-mint/40 bg-mint/8' : 'border-white/10 bg-white/5 opacity-70')}
    >
      <div className="device-listing-visual grid h-[62px] w-[50px] shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10" style={{ '--listing-glow': RARITY_COLOR[m.rarity] } as React.CSSProperties}>
        <div className="h-[56px] w-[34px]"><DeviceArt device={device} className="h-full w-full" /></div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12.5px] font-extrabold">
          {m.brand} {m.name}
        </div>
        <div className="text-[11px] opacity-60">
          {device.condition}% · {Math.round(fair)} Br {match ? '· подходит' : '· придерётся'}
        </div>
      </div>
      <span className="font-mono text-[14px] font-black text-mint">{price} Br</span>
    </button>
  );
}

function SellSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const listings = useGame((s) => s.listings);
  const sellUid = useUi((s) => s.sellUid);
  const setSell = useUi((s) => s.setSell);
  const inventory = useGame((s) => s.inventory);
  const post = useGame((s) => s.postListing);
  const gstate = useGame.getState();
  const free = inventory.filter((d) => !listings.some((l) => l.uid === d.uid));
  const device = free.find((d) => d.uid === sellUid) ?? free[0];
  const [channel, setChannel] = useState<Channel>('street');
  const [claim, setClaim] = useState<Listing['claim']>('as-is');
  const [price, setPrice] = useState(0);

  if (!device) {
    return (
      <Sheet open={open} onClose={onClose} title="Продажа">
        <div className="text-[12px] opacity-60">Нет устройств в инвентаре.</div>
      </Sheet>
    );
  }

  const fair = fairPrice(device, gstate);
  const value = price || Math.round(fair * CHANNEL_INFO[channel].price);
  const cl = CLAIMS.find((c) => c.id === claim)!;
  const risk = Math.min(0.95, cl.risk + device.faults.filter((f) => !device.known.includes(f)).length * 0.12 + (100 - device.condition) / 400);
  const marginPct = device.acquiredPrice > 0 ? Math.round(((value - device.acquiredPrice) / device.acquiredPrice) * 100) : null;

  return (
    <Sheet open={open} onClose={onClose} title="Как продаём">
      <div className="flex gap-3">
        <div className="h-[110px] w-[70px] shrink-0">
          <DeviceArt device={device} className="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-extrabold">
            {model(device.modelId).brand} {model(device.modelId).name}
          </div>
          <div className="mt-1 text-[11px] opacity-60">
            Состояние {device.condition}% · {conditionLabel(device.condition).label} · скрытых косяков {device.faults.filter((f) => !device.known.includes(f)).length}
          </div>
          <div className="mt-1.5">
            <div className="text-[10px] uppercase tracking-wide opacity-55">Цена</div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[26px] font-black">{value}</span>
              <span className="opacity-60">Br</span>
              {marginPct !== null && (
                <span className={clsx('text-[12px] font-bold', value >= device.acquiredPrice ? 'text-mint' : 'text-blood')}>
                  {value >= device.acquiredPrice ? '+' : '−'}
                  {Math.abs(marginPct)}%
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
        {free.slice(0, 8).map((d) => (
          <button
            key={d.uid}
            onClick={() => setSell(d.uid)}
            className={clsx('h-14 w-11 shrink-0 rounded-xl border p-1 tap-pop', d.uid === device.uid ? 'border-ice/70 bg-ice/12' : 'border-white/10')}
          >
            <DeviceArt device={d} className="h-full w-full" />
          </button>
        ))}
      </div>

      <input
        type="range"
        min={Math.round(fair * 0.5)}
        max={Math.round(fair * 1.9)}
        value={value}
        onChange={(e) => setPrice(Number(e.target.value))}
        className="mt-3 w-full accent-[#5fd0a8]"
        style={{ touchAction: 'none' }}
      />
      <div className="flex justify-between text-[10px] font-mono opacity-55">
        <span>дёшево, уйдёт мигом</span>
        <span>рынок {Math.round(fair)}</span>
        <span>нагло</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(Object.keys(CHANNEL_INFO) as Channel[]).map((c) => (
          <button
            key={c}
            onClick={() => {
              setChannel(c);
              setPrice(0);
              sfx.play('tick');
            }}
            className={clsx('panel-flat p-2 text-left tap-pop', channel === c && 'border-ice/60 bg-ice/12')}
          >
            <div className="text-[12.5px] font-extrabold">
              {CHANNEL_INFO[c].icon} {CHANNEL_LABEL[c]}
            </div>
            <div className="text-[10.5px] leading-tight opacity-65">{CHANNEL_INFO[c].desc}</div>
            <div className="mt-1 font-mono text-[10.5px] text-ice">цена ×{CHANNEL_INFO[c].price} · скорость ×{CHANNEL_INFO[c].speed}</div>
          </button>
        ))}
      </div>

      <div className="mt-3">
        <div className="mb-1 text-[12px] font-black opacity-80">Подача</div>
        <div className="grid gap-1.5">
          {CLAIMS.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setClaim(c.id);
                sfx.play('tap');
                haptic('light');
              }}
              className={clsx('flex items-center gap-2 rounded-xl border px-3 py-2 text-left tap-pop', claim === c.id ? 'border-white/35 bg-white/10' : 'border-white/10 bg-white/4')}
            >
              <span>{c.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-bold">{c.label}</span>
                <span className="block text-[11px] opacity-65">{c.desc}</span>
              </span>
              <span className="text-right font-mono text-[10.5px]">
                <span className="block text-mint">+{Math.round((c.bonus - 1) * 100)}%</span>
                <span className="block text-blood">риск {Math.round(c.risk * 100)}%</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-[11px]">
          <span className="opacity-60">Риск претензии сейчас</span>
          <span className={clsx('font-mono font-black', risk > 0.5 ? 'text-blood' : risk > 0.25 ? 'text-amber' : 'text-mint')}>{Math.round(risk * 100)}%</span>
        </div>
        <div className="bar">
          <motion.i animate={{ width: `${risk * 100}%` }} style={{ background: `linear-gradient(90deg,#5fd0a8,#ffb347,#ff5d73)` }} transition={{ type: 'spring', stiffness: 200, damping: 24 }} />
        </div>
      </div>

      <button
        onClick={() => {
          post(device.uid, value, channel, claim);
          setPrice(0);
          onClose();
          setSell(null);
        }}
        className="mt-4 w-full rounded-2xl bg-mint/90 py-3.5 text-sm font-black text-ink glow-mint tap-pop"
      >
        📣 Выставить за {value} Br · ⌛1
      </button>
    </Sheet>
  );
}
