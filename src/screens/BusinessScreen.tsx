import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGame } from '../game/store';
import { model, MODELS, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
import { useUi } from '../ui/uiStore';

type BusinessSave = {
  version: 1;
  createdAt: number;
  level: number;
  lastIncomeDay: number;
  completed: string[];
  trust: Record<string, number>;
  lastTalkDay: Record<string, number>;
  relationshipRewards?: string[];
  collectionRewards?: string[];
};

type AuctionRecord = {
  id: string;
  lotId: string;
  startBid: number;
  currentBid: number;
  leader: string;
  bids: number;
  endsAt: number;
  status: 'active' | 'won' | 'lost' | 'cancelled';
  resultText?: string;
};

const AUCTION_KEY = 'perekup:auctions:v1';
const NPC_BIDDERS = ['Димон', 'Лёха-Барахолка', 'Каспер', 'Марина'];
function readAuctions(createdAt: number): AuctionRecord[] {
  try {
    const raw = localStorage.getItem(AUCTION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: number; createdAt?: number; auctions?: AuctionRecord[] };
    if (parsed.version === 1 && parsed.createdAt === createdAt && Array.isArray(parsed.auctions)) return parsed.auctions;
  } catch { /* повреждённый аукционный сейв не затрагивает основной прогресс */ }
  return [];
}

const SAVE_KEY = 'perekup:business:v1';
const UPGRADES = [
  { title: 'Стол у знакомого', cost: 100, income: 8, desc: 'Небольшой уголок для первых заказов.' },
  { title: 'Своя мастерская', cost: 250, income: 20, desc: 'Отдельное помещение и поток постоянных клиентов.' },
  { title: 'Магазин у остановки', cost: 500, income: 45, desc: 'Вывеска, витрина и стабильный поток района.' },
];
const CONTACTS = [
  { id: 'dimon', name: 'Димон', avatar: '🧢', role: 'Перекупщик', specialty: 'Редкие лоты и выгодный торг', chapters: ['Слышь, если увидишь нормальный лот — маякни. Я тоже буду держать тебя в курсе.', 'Есть пара знакомых на рынке. Могу подсказать, у кого не стоит брать кота в мешке.', 'Давай работать по-честному: я нахожу варианты, ты проверяешь состояние. Оба в плюсе.', 'Считай, ты теперь свой. Если всплывёт интересный экземпляр — первым узнаешь.'] },
  { id: 'marina', name: 'Марина', avatar: '🧣', role: 'Постоянная клиентка', specialty: 'Постоянные заказы и рекомендации', chapters: ['Мне нравится, что ты не пропадаешь. Будут хорошие варианты — сначала напиши мне.', 'Подруга тоже ищет надёжного мастера. Я могу вас познакомить.', 'Я уже советую тебя знакомым. Главное — не обещай того, чего не можешь сделать.', 'У меня к тебе доверие. Давай договоримся: сначала обсуждаем состояние и цену, потом сделка.'] },
  { id: 'kolya', name: 'Коля-Паяльник', avatar: '🔥', role: 'Мастер', specialty: 'Мастерская и ремонтные советы', chapters: ['Руки набьёшь — приходи. Подскажу, где раздобыть инструмент и детали.', 'Вижу, стараешься. Покажу, как организовать рабочее место без лишних трат.', 'Есть у меня запас полезных расходников. Своим иногда отдаю по знакомству.', 'Теперь могу доверить тебе сложные заказы. Только сначала всё проверяй и не спеши.'] },
];
const COLLECTION_REWARDS = [
  { id: 'collection-4', count: 4, money: 35, rep: 1, title: 'Первые экземпляры' },
  { id: 'collection-8', count: 8, money: 70, rep: 2, title: 'Уже коллекционер' },
  { id: 'collection-12', count: 12, money: 120, rep: 3, title: 'Знаток моделей' },
  { id: 'collection-all', count: MODELS.length, money: 250, rep: 6, title: 'Легенда коллекции' },
];
const QUESTS = [
  { id: 'first-sale', title: 'Первый клиент', desc: 'Продай хотя бы один предмет.', goal: (s: any) => s.stats.sold >= 1, reward: 35, rep: 2, progress: (s: any) => Math.min(1, s.stats.sold) },
  { id: 'repair-hand', title: 'Руки мастера', desc: 'Заверши хотя бы один ремонт.', goal: (s: any) => s.stats.repaired >= 1, reward: 45, rep: 3, progress: (s: any) => Math.min(1, s.stats.repaired) },
  { id: 'finder', title: 'Глаз-алмаз', desc: 'Найди три устройства.', goal: (s: any) => s.stats.found >= 3, reward: 30, rep: 2, progress: (s: any) => Math.min(3, s.stats.found) / 3 },
  { id: 'known-face', title: 'Своего знают', desc: 'Подними репутацию до 25.', goal: (s: any) => s.rep >= 25, reward: 55, rep: 4, progress: (s: any) => Math.min(1, s.rep / 25) },
];
const freshSave = (createdAt: number, day: number): BusinessSave => ({
  version: 1, createdAt, level: 0, lastIncomeDay: day, completed: [], trust: {}, lastTalkDay: {},
});

function readSave(createdAt: number, day: number): BusinessSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BusinessSave;
      if (parsed.version === 1 && parsed.createdAt === createdAt) return parsed;
    }
  } catch { /* повреждённый дополнительный сейв не трогает основной */ }
  return freshSave(createdAt, day);
}

function Section({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return <section className="mt-4"><div className="mb-2 flex items-center gap-2 rounded-xl border border-white/[.06] bg-white/[.025] px-3 py-2.5"><span className="text-base">{icon}</span><h3 className="text-[13px] font-black tracking-wide">{title}</h3><span className="hairline flex-1" /></div>{children}</section>;
}

export function BusinessScreen() {
  const day = useGame((s) => s.day);
  const slot = useGame((s) => s.slot);
  const money = useGame((s) => s.money);
  const rep = useGame((s) => s.rep);
  const createdAt = useGame((s) => s.createdAt);
  const stats = useGame((s) => s.stats);
  const collection = useGame((s) => s.collection);
  const lots = useGame((s) => s.lots);
  const [save, setSave] = useState<BusinessSave>(() => readSave(createdAt, day));
  const [notice, setNotice] = useState('');
  const [auctions, setAuctions] = useState<AuctionRecord[]>(() => readAuctions(createdAt));
  const auctionClock = useRef(-1);
  const clock = (day - 1) * 4 + slot;
  const pending = Math.max(0, day - save.lastIncomeDay) * (UPGRADES[save.level - 1]?.income ?? 0);
  const next = UPGRADES[save.level];
  const availableLots = lots.filter((lot) => !lot.gone).slice(0, 4);

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }, [save]);

  useEffect(() => {
    if (save.createdAt !== createdAt) setSave(freshSave(createdAt, day));
  }, [createdAt, day, save.createdAt]);

  useEffect(() => {
    localStorage.setItem(AUCTION_KEY, JSON.stringify({ version: 1, createdAt, auctions }));
  }, [createdAt, auctions]);

  useEffect(() => {
    if (save.createdAt !== createdAt) setAuctions([]);
  }, [createdAt, save.createdAt]);

  useEffect(() => {
    if (auctionClock.current === clock) return;
    auctionClock.current = clock;
    let changed = false;
    const nextAuctions = auctions.map((auction) => {
      if (auction.status !== 'active') return auction;
      const state = useGame.getState();
      const lot = state.lots.find((item) => item.id === auction.lotId);
      if (!lot || lot.gone) {
        changed = true;
        return { ...auction, status: 'cancelled' as const, resultText: 'Лот исчез с барахолки. Торги отменены.' };
      }
      if (clock >= auction.endsAt) {
        changed = true;
        if (auction.leader === 'Ты') {
          if (state.money < auction.currentBid || state.inventory.length >= state.capacity()) {
            return { ...auction, status: 'cancelled' as const, resultText: state.money < auction.currentBid ? 'Торги завершены, но денег на оплату уже не хватает. Лот остался у продавца.' : 'Торги завершены, но инвентарь заполнен. Лот остался у продавца.' };
          }
          state.buyLot(auction.lotId, auction.currentBid);
          return { ...auction, status: 'won' as const, resultText: `Ты выиграл торги за ${Math.round(auction.currentBid)} Br.` };
        }
        useGame.setState((current) => ({ lots: current.lots.map((item) => item.id === auction.lotId ? { ...item, gone: true } : item) }));
        return { ...auction, status: 'lost' as const, resultText: `Лот забрал участник «${auction.leader}» за ${Math.round(auction.currentBid)} Br.` };
      }
      if (Math.random() < 0.42) {
        const candidates = NPC_BIDDERS.filter((name) => name !== auction.leader);
        const bidder = candidates[Math.floor(Math.random() * candidates.length)] ?? 'Участник района';
        const increment = Math.max(3, Math.ceil(auction.currentBid * (0.05 + Math.random() * 0.08)));
        changed = true;
        return { ...auction, currentBid: auction.currentBid + increment, leader: bidder, bids: auction.bids + 1 };
      }
      return auction;
    });
    if (changed) setAuctions(nextAuctions);
  }, [clock]);

  const quests = useMemo(() => QUESTS.map((q) => ({
    ...q, done: q.goal({ stats, rep }), progressValue: q.progress({ stats, rep }),
  })), [stats, rep]);

  const spend = (amount: number) => {
    const state = useGame.getState();
    if (state.money < amount) {
      useUi.getState().toast({ icon: '💸', title: 'Не хватает денег', text: `Нужно ещё ${Math.ceil(amount - state.money)} Br.`, tone: 'bad' });
      return false;
    }
    useGame.setState((s) => ({ money: Math.round((s.money - amount) * 10) / 10, stats: { ...s.stats, spent: s.stats.spent + amount } }));
    return true;
  };

  const upgrade = () => {
    if (!next || !spend(next.cost)) return;
    setSave((s) => ({ ...s, level: s.level + 1, lastIncomeDay: day }));
    useUi.getState().toast({ icon: '🏪', title: 'Бизнес расширен', text: next.title + ' теперь твой.', tone: 'good' });
  };

  const collectIncome = () => {
    if (pending <= 0) return;
    useGame.setState((s) => ({ money: s.money + pending, stats: { ...s.stats, earned: s.stats.earned + pending } }));
    setSave((s) => ({ ...s, lastIncomeDay: day }));
    useUi.getState().toast({ icon: '💰', title: 'Выручка получена', text: `+${pending} Br от бизнеса.`, tone: 'good' });
  };

  const claimCollectionReward = (id: string) => {
    const reward = COLLECTION_REWARDS.find((item) => item.id === id);
    if (!reward || save.collectionRewards?.includes(id) || collection.length < reward.count) return;
    useGame.setState((s) => ({
      money: s.money + reward.money,
      rep: Math.min(100, s.rep + reward.rep),
      stats: { ...s.stats, earned: s.stats.earned + reward.money },
    }));
    setSave((s) => ({ ...s, collectionRewards: [...(s.collectionRewards ?? []), id] }));
    useUi.getState().toast({ icon: '🏆', title: 'Награда коллекционера', text: `+${reward.money} Br и +${reward.rep} репутации.`, tone: 'gold' });
  };

  const claimQuest = (id: string, reward: number, repReward: number) => {
    if (save.completed.includes(id)) return;
    const quest = quests.find((q) => q.id === id);
    if (!quest?.done) return;
    useGame.setState((s) => ({ money: s.money + reward, rep: Math.min(100, s.rep + repReward), stats: { ...s.stats, earned: s.stats.earned + reward } }));
    setSave((s) => ({ ...s, completed: [...s.completed, id] }));
    useUi.getState().toast({ icon: '🏅', title: 'Задание выполнено', text: `+${reward} Br и +${repReward} репутации.`, tone: 'good' });
  };

  const talk = (id: string) => {
    if (save.lastTalkDay[id] === day) return;
    const person = CONTACTS.find((p) => p.id === id);
    const nextTrust = Math.min(10, (save.trust[id] ?? 0) + 1);
    const milestone = nextTrust >= 3 && nextTrust % 3 === 0 ? `${id}-${nextTrust}` : null;
    const rewardTaken = milestone ? (save.relationshipRewards ?? []).includes(milestone) : false;
    const reward = milestone && !rewardTaken ? 20 + nextTrust * 3 : 0;
    setSave((s) => ({ ...s, trust: { ...s.trust, [id]: nextTrust }, lastTalkDay: { ...s.lastTalkDay, [id]: day }, relationshipRewards: reward && milestone ? [...(s.relationshipRewards ?? []), milestone] : (s.relationshipRewards ?? []) }));
    setNotice(person?.chapters[Math.min(3, Math.floor((nextTrust - 1) / 3))] ?? 'На связи.');
    if (reward) useGame.setState((s) => ({ money: s.money + reward, stats: { ...s.stats, earned: s.stats.earned + reward } }));
    useUi.getState().toast({ icon: '💬', title: nextTrust % 3 === 0 ? 'Новый уровень знакомства' : 'Контакт укреплён', text: reward ? `Доверие выросло. За полезное знакомство: +${reward} Br.` : 'Знакомство становится полезнее.', tone: 'info' });
  };

  const bid = (lot: (typeof availableLots)[number], ratio: number) => {
    const offer = Math.max(1, Math.floor(lot.ask * ratio));
    const result = useGame.getState().haggleLot(lot.id, offer);
    setNotice(result.text);
  };

  return (
    <div className="scroll-y h-full px-3 pb-[112px] pt-2">
      <div className="business-hero business-grid relative overflow-hidden rounded-[26px] p-4">
        <div className="absolute -right-3 -top-5 text-[100px] opacity-[.10]">🏪</div>
        <div className="relative">
          <div className="flex items-center justify-between"><span className="chip border-emerald-200/15 text-emerald-200">НОВОЕ · ДЕЛО РАЙОНА</span><span className="text-[11px] opacity-60">ДЕНЬ {day}</span></div>
          <h2 className="mt-3 text-[24px] font-black tracking-tight">Своё дело</h2>
          <p className="mt-1 max-w-[270px] text-[12px] leading-relaxed opacity-70">Из знакомого мастера — в человека, у которого весь район на быстром наборе.</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-black/25 p-2"><div className="text-[9px] uppercase opacity-55">Касса</div><div className="mt-1 font-mono text-[16px] font-black">{Math.round(money)} Br</div></div>
            <div className="rounded-2xl bg-black/25 p-2"><div className="text-[9px] uppercase opacity-55">Репутация</div><div className="mt-1 font-mono text-[16px] font-black">{Math.round(rep)}★</div></div>
            <div className="rounded-2xl bg-black/25 p-2"><div className="text-[9px] uppercase opacity-55">Коллекция</div><div className="mt-1 font-mono text-[16px] font-black">{collection.length}/16</div></div>
          </div>
        </div>
      </div>

      <Section title="Мастерская и развитие" icon="🏗️">
        <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-3">
          <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-300/10 text-2xl">{save.level ? '🏪' : '🧰'}</div><div className="min-w-0 flex-1"><div className="font-extrabold">{save.level ? UPGRADES[save.level - 1].title : 'Работаешь на выезде'}</div><div className="text-[11px] opacity-60">{save.level ? `Доход: ${UPGRADES[save.level - 1].income} Br за игровой день` : 'Пока нет своего помещения'}</div></div><span className="chip">{save.level}/3</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-cyan-300 transition-all" style={{ width: `${save.level / 3 * 100}%` }} /></div>
          {pending > 0 && <button onClick={collectIncome} className="mt-3 w-full rounded-xl bg-emerald-300 py-3 text-[12px] font-black text-slate-950">Забрать выручку · +{pending} Br</button>}
          {next ? <button onClick={upgrade} disabled={money < next.cost} className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3 text-left disabled:opacity-40"><span><span className="block text-[12px] font-black">Открыть: {next.title}</span><span className="block text-[10px] opacity-55">{next.desc}</span></span><span className="font-mono text-[13px] font-black text-amber">{next.cost} Br</span></button> : <div className="mt-3 rounded-xl bg-emerald-300/10 p-3 text-center text-[12px] font-bold text-emerald-200">Максимальный уровень бизнеса открыт</div>}
        </div>
      </Section>

      <Section title="Доска заданий" icon="📋">
        <div className="grid gap-2">
          {quests.map((q) => {
            const claimed = save.completed.includes(q.id);
            return <div key={q.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-3"><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><div className="text-[12px] font-extrabold">{q.title}</div><div className="mt-0.5 text-[10.5px] opacity-60">{q.desc}</div></div><span className="chip text-amber">+{q.reward} Br</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber to-emerald-300" style={{ width: `${q.progressValue * 100}%` }} /></div><div className="mt-2 flex items-center justify-between"><span className="text-[10px] opacity-50">{claimed ? 'Награда получена' : q.done ? 'Выполнено' : 'В процессе'}</span><button disabled={!q.done || claimed} onClick={() => claimQuest(q.id, q.reward, q.rep)} className="rounded-lg bg-amber/90 px-3 py-1.5 text-[10px] font-black text-slate-950 disabled:opacity-30">{claimed ? 'Готово' : 'Забрать'}</button></div></div>;
          })}
        </div>
      </Section>

      <Section title="Аукцион района" icon="🔨">
        <p className="mb-2 text-[10.5px] opacity-55">Запускай торги по лотам барахолки. Участники района перебивают ставки по мере смены игровых слотов. Деньги списываются только при победе.</p>
        <div className="grid gap-2">
          {availableLots.filter((lot) => !auctions.some((auction) => auction.lotId === lot.id && auction.status === 'active')).map((lot) => <div key={lot.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] flex items-center gap-3 p-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5 text-xl">📦</div><div className="min-w-0 flex-1"><div className="truncate text-[11.5px] font-extrabold">{model(lot.device.modelId).brand} {model(lot.device.modelId).name}</div><div className="text-[10px] opacity-55">{lot.seller.name} · состояние заявлено {lot.claimedCondition}%</div><div className="font-mono text-[12px] font-black text-amber">Старт: {Math.max(1, Math.floor(lot.ask * 0.6))} Br</div></div><button onClick={() => setAuctions((items) => [...items, { id: `auction-${lot.id}-${clock}`, lotId: lot.id, startBid: Math.max(1, Math.floor(lot.ask * 0.6)), currentBid: Math.max(1, Math.floor(lot.ask * 0.6)), leader: 'Стартовая цена', bids: 0, endsAt: clock + 3, status: 'active' }])} className="rounded-xl bg-gradient-to-r from-sky-300 to-emerald-300 px-3 py-2 text-[10px] font-black text-slate-950">На торги</button></div>)}
          {auctions.filter((auction) => auction.status === 'active').map((auction) => {
            const lot = lots.find((item) => item.id === auction.lotId);
            const remaining = Math.max(0, auction.endsAt - clock);
            const nextBid = auction.currentBid + Math.max(3, Math.ceil(auction.currentBid * 0.08));
            return <div key={auction.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] overflow-hidden p-3">
              <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><div className="text-[11.5px] font-extrabold">{lot ? `${model(lot.device.modelId).brand} ${model(lot.device.modelId).name}` : 'Лот района'}</div><div className="mt-0.5 text-[9px] opacity-55">{lot?.seller.name ?? 'Продавец'} · {auction.bids} ставок</div></div><span className="rounded-full border border-amber/20 bg-amber/10 px-2 py-1 text-[9px] font-black text-amber">⏳ {remaining} сл.</span></div>
              <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-white/[.04] p-2"><div className="text-[9px] opacity-50">Текущая ставка</div><div className="mt-0.5 font-mono text-[17px] font-black text-amber">{Math.round(auction.currentBid)} Br</div></div><div className="rounded-xl bg-white/[.04] p-2"><div className="text-[9px] opacity-50">Лидер торгов</div><div className="mt-1 truncate text-[12px] font-black">{auction.leader}</div></div></div>
              <button disabled={money < nextBid} onClick={() => setAuctions((items) => items.map((item) => item.id === auction.id ? { ...item, currentBid: nextBid, leader: 'Ты', bids: item.bids + 1 } : item))} className="mt-2 w-full rounded-xl border border-sky-300/20 bg-sky-300/10 py-2.5 text-[10px] font-black text-sky-100 disabled:opacity-30">Перебить ставку · {Math.round(nextBid)} Br</button>
              <div className="mt-1 text-center text-[9px] opacity-40">Осталось игровых слотов: {remaining}. Ставка спишется только при победе.</div>
            </div>;
          })}
          {!availableLots.length && !auctions.some((auction) => auction.status === 'active') && <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-4 text-center text-[11px] opacity-60">Пока нет лотов для торгов. Загляни на барахолку или исследуй район.</div>}
        </div>
        {auctions.some((auction) => auction.status !== 'active') && <div className="mt-3"><div className="mb-2 text-[10px] font-black uppercase tracking-wider opacity-50">История торгов</div><div className="grid gap-1.5">{auctions.filter((auction) => auction.status !== 'active').slice(-5).reverse().map((auction) => <div key={auction.id} className="rounded-xl border border-white/5 bg-white/[.025] px-3 py-2 text-[10px]"><div className="font-bold">{auction.status === 'won' ? '🏆 Победа' : auction.status === 'lost' ? '🔨 Перебили' : 'Отмена'}</div><div className="mt-0.5 opacity-60">{auction.resultText}</div></div>)}</div></div>}
      </Section>

      <Section title="Коллекция устройств" icon="💎">
        <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-3">
          <div className="flex items-end justify-between"><div><div className="text-[10px] uppercase tracking-wider opacity-50">Каталог моделей</div><div className="mt-1 text-[22px] font-black">{collection.length}<span className="text-[13px] opacity-40">/{MODELS.length}</span></div></div><div className="text-right text-[10px] opacity-55">Собрано уникальных<br/>моделей</div></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-300 via-violet-300 to-amber transition-all" style={{ width: `${Math.min(100, collection.length / MODELS.length * 100)}%` }} /></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {COLLECTION_REWARDS.map((reward) => {
              const claimed = save.collectionRewards?.includes(reward.id) ?? false;
              const ready = collection.length >= reward.count;
              return <div key={reward.id} className="rounded-xl border border-white/8 bg-white/[.025] p-2">
                <div className="text-[10px] font-extrabold">{reward.title}</div>
                <div className="mt-1 text-[9px] opacity-55">{reward.count} моделей · +{reward.money} Br · +{reward.rep}★</div>
                <button disabled={!ready || claimed} onClick={() => claimCollectionReward(reward.id)} className="mt-2 w-full rounded-lg bg-amber/90 py-1.5 text-[9px] font-black text-slate-950 disabled:opacity-30">{claimed ? 'Получено' : ready ? 'Забрать награду' : `Ещё ${reward.count - collection.length}`}</button>
              </div>;
            })}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {MODELS.map((item) => {
            const owned = collection.includes(item.id);
            return <div key={item.id} className={`business-card flex min-w-0 items-center gap-2 p-2 ${owned ? '' : 'opacity-55'}`}>
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: owned ? `${item.color}22` : 'rgba(255,255,255,.04)', border: `1px solid ${owned ? item.color + '55' : 'rgba(255,255,255,.06)'}` }}>{owned ? '📦' : '🔒'}</div>
              <div className="min-w-0 flex-1"><div className="truncate text-[10px] font-extrabold">{owned ? `${item.brand} ${item.name}` : 'Не найдено'}</div><div className="mt-0.5 truncate text-[9px]" style={{ color: RARITY_COLOR[item.rarity] }}>{RARITY_LABEL[item.rarity]}{item.discontinued ? ' · снята' : ''}</div></div>
              {owned && <span className="text-[10px] text-emerald-300">✓</span>}
            </div>;
          })}
        </div>
      </Section>

      <Section title="Знакомые района" icon="🤝">
        <div className="grid gap-2">
          {CONTACTS.map((p) => <div key={p.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] flex items-center gap-3 p-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-2xl">{p.avatar}</div><div className="min-w-0 flex-1"><div className="text-[12px] font-extrabold">{p.name}</div><div className="text-[10px] opacity-55">{p.role} · доверие {save.trust[p.id] ?? 0}/10</div><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-300 to-emerald-300" style={{ width: `${(save.trust[p.id] ?? 0) * 10}%` }} /></div><div className="mt-1 text-[9px] text-sky-200/65">{p.specialty}</div></div><button disabled={save.lastTalkDay[p.id] === day || (save.trust[p.id] ?? 0) >= 10} onClick={() => talk(p.id)} className="rounded-xl border border-white/10 px-3 py-2 text-[10px] font-bold disabled:opacity-30">{(save.trust[p.id] ?? 0) >= 10 ? 'Свой человек' : save.lastTalkDay[p.id] === day ? 'До завтра' : 'Поговорить'}</button></div>)}
        </div>
        <AnimatePresence>{notice && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 rounded-xl border border-sky-300/15 bg-sky-300/5 p-3 text-[11px] leading-relaxed text-sky-100">{notice}</motion.div>}</AnimatePresence>
      </Section>

      <div className="mt-4 rounded-2xl border border-white/5 bg-white/[.025] p-3 text-center text-[9.5px] leading-relaxed opacity-45">Дополнительный прогресс бизнеса хранится отдельно от основного сейва. Старые сохранения, инвентарь и история ремонта не изменяются.</div>
    </div>
  );
}
