import { create } from 'zustand';
import { model, MODELS } from './data/devices';
import { FAULT_BY_ID, STEP_COST } from './data/faults';
import { ACHIEVEMENTS, BASE_CAPACITY, CAPACITY_PER_SHELF, MAX_SKILL, skillCost, START_MONEY } from './data/meta';
import { BENCH, SUPPLY_BY_ID, LIQUID_BY_ID } from './data/meta';
import { LOCATIONS, SLOT_CONFIG } from './data/world';
import { conditionOf, fairPrice } from './economy';
import { buildFrankenstein, applyStep, runDiagnose, stepApCost, stepConsumption } from './repair';
import { buyerOffer, haggle, sellerFloor } from './trade';
import { applyRep, repDecay, repTier } from './reputation';
import { nextRank, rankOf, RANKS } from './ranks';
import { makeBuyer, makeDevice, makeFind, makeLot, makeRandomEvent, starterDevice } from './generator';
import { makeRng, clamp, rand, randInt, uid, type Rng } from './rng';
import { loadState, persist, STATE_VERSION, wipeSave } from './save';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';
import { ui } from '../ui/uiStore';
import type { Buyer, Channel, Device, FindCard, GameState, Listing, Lot, Slot } from './types';

/* ============================================================
   STORE. Единный источник правды игры + все действия.
   ============================================================ */

const SUPPLY_START: Record<string, number> = { wipes: 3, coils: 1, cells: 1, flux: 1, liquid: 2, shells: 1, seals: 2 };

export function freshState(): GameState {
  const rng = makeRng(Date.now() & 0xffff);
  const start = starterDevice(rng);
  return {
    version: STATE_VERSION,
    createdAt: Date.now(),
    savedAt: Date.now(),
    money: START_MONEY,
    rep: 12,
    day: 1,
    slot: 0,
    ap: SLOT_CONFIG[0].ap,
    weather: 'cloudy',
    season: 0,
    skills: { diag: 0, solder: 0, hands: 0, trade: 0, charm: 0 },
    xp: 0,
    rank: 0,
    bench: [],
    supplies: { ...SUPPLY_START, liquid: 0 },
    liquids: { classic: 60 },
    liquidStockVersion: 2,
    selectedLiquidId: 'classic',
    inventory: [start],
    donors: [],
    listings: [],
    buyers: [],
    lots: [],
    finds: [],
    eventQueue: [],
    log: ['День 1. Карманы пусты, руки чешутся.'],
    seen: [],
    collection: [start.modelId],
    achievements: [],
    stats: { sold: 0, earned: 0, spent: 0, repaired: 0, fried: 0, returns: 0, best: 0, found: 0, frankensteins: 0, bestDay: 0 },
    settings: { sound: true, haptics: true, motion: true },
  };
}

export interface GameStore extends GameState {
  ready: boolean;
  seed: number;
  /* ---Lifecycle--- */
  boot: () => Promise<void>;
  newGame: () => void;
  hardReset: () => void;
  hydrate: (s: GameState) => void;
  /* ---Время--- */
  spendAp: (n: number) => void;
  sleep: () => void;
  /* ---Город--- */
  search: (locationId: string) => void;
  takeFind: (findId: string) => void;
  buyLot: (lotId: string, price: number) => void;
  haggleLot: (lotId: string, offer: number) => ReturnType<typeof haggle>;
  /* ---Стол--- */
  diagnose: (devUid: string) => void;
  doStep: (devUid: string, step: keyof typeof STEP_COST, quality: number) => void;
  toDonor: (devUid: string) => void;
  scrapDevice: (devUid: string) => void;
  frankenstein: (aUid: string, bUid: string) => void;
  buyCrate: (locationId: string) => void;
  /* ---Продажи--- */
  postListing: (devUid: string, price: number, channel: Channel, claim: Listing['claim']) => void;
  pullOffers: (listingId: string) => void;
  acceptOffer: (listingId: string, buyerId: string) => void;
  cancelListing: (listingId: string) => void;
  serveBuyer: (buyerId: string, devUid: string, price: number) => void;
  /* ---Прокачка--- */
  buySupply: (id: string, qty?: number) => void;
  buyLiquid: (id: string, qty?: number) => void;
  selectLiquid: (id: string) => void;
  buyBench: (id: string) => void;
  levelSkill: (id: keyof GameState['skills']) => void;
  resolveEvent: (eventId: string, choice: number) => void;
  /* ---Настройки--- */
  setSetting: (key: keyof GameState['settings'], value: boolean) => void;
  capacity: () => number;
  roomLeft: () => number;
}

let rng: Rng = makeRng(Date.now() & 0xffff);
let get!: () => GameStore;

export const useGame = create<GameStore>((zustandSet, zustandGet) => {
  get = zustandGet as () => GameStore;
  const set = (patch: Partial<GameStore> | ((s: GameStore) => Partial<GameStore>)) =>
    zustandSet(patch as never);

  const log = (text: string) =>
    set((s) => ({ log: [text, ...s.log].slice(0, 60) }));

  const bump = (money: number, rep = 0) => {
    set((s) => ({
      money: Math.max(0, Math.round((s.money + money) * 10) / 10),
      rep: rep ? applyRep(s, rep) : s.rep,
      stats: { ...s.stats, earned: s.stats.earned + Math.max(0, money), spent: s.stats.spent + Math.max(0, -money) },
    }));
    if (money) ui.delta('money', money);
    if (rep) ui.delta('rep', rep);
    checkRank();
  };

  /** ранг района: капитал + репутация. Повышение — праздник с конфетти */
  const checkRank = () => {
    const s = get();
    const r = rankOf(s);
    if (r > s.rank) {
      set({ rank: r });
      const rank = RANKS[r];
      ui.celebrate({
        title: `${rank.icon} ${rank.name}`,
        text: rank.blurb,
        reward: r === RANKS.length - 1 ? 'Ты собрал всю улицу вокруг себя.' : `Открыт следующий уровень: ${nextRank(r)?.name ?? '—'}`,
      });
      log(`Ранг повышен: ${rank.name}`);
    }
  };

  const grantXp = (n: number) => {
    set((s) => ({ xp: s.xp + n }));
  };

  const checkAchievements = () =>
    set((s) => {
      const unlocked = ACHIEVEMENTS.filter((a) => !s.achievements.includes(a.id) && a.check(s as never));
      if (!unlocked.length) return {};
      unlocked.forEach((a) => {
        ui.toast({ icon: a.icon, title: 'Достижение: ' + a.name, text: a.desc, tone: 'gold' });
        sfx.play('unlock');
      });
      haptic('success');
      return { achievements: [...s.achievements, ...unlocked.map((a) => a.id)] };
    });

  /** устройство в инвентаре с проверкой места */
  const addDevice = (d: Device): boolean => {
    const s = get();
    if (s.inventory.length >= s.capacity()) {
      ui.toast({ icon: '🎒', title: 'Нет места', text: 'Инвентарь забит. Продай, разбери на доноры или купи стеллаж.', tone: 'bad' });
      sfx.play('error');
      return false;
    }
    set((st) => ({
      inventory: [d, ...st.inventory],
      collection: st.collection.includes(d.modelId) ? st.collection : [...st.collection, d.modelId],
    }));
    return true;
  };

  const findDevice = (devUid: string): Device | undefined =>
    get().inventory.find((d) => d.uid === devUid) ?? get().donors.find((d) => d.uid === devUid);

  const replaceDevice = (d: Device) =>
    set((s) => ({
      inventory: s.inventory.map((x) => (x.uid === d.uid ? d : x)),
      donors: s.donors.map((x) => (x.uid === d.uid ? d : x)),
    }));

  const removeDevice = (devUid: string) =>
    set((s) => ({
      inventory: s.inventory.filter((x) => x.uid !== devUid),
      donors: s.donors.filter((x) => x.uid !== devUid),
      listings: s.listings.filter((l) => l.uid !== devUid),
    }));

  /** advance slot / day: обновляет город, покупателей, лоты, события */
  const advance = (toNextDay = false) => {
    const s = get();
    let { day, slot, ap, weather, season } = s;

    if (toNextDay) {
      day += 1;
      slot = 0;
      season = Math.floor((day - 1) / 8) % 4;
    } else if (slot < 3) {
      slot = (slot + 1) as Slot;
    } else {
      day += 1;
      slot = 0;
      season = Math.floor((day - 1) / 8) % 4;
    }
    ap = SLOT_CONFIG[slot].ap;

    // погода
    const wRoll = rng();
    weather =
      slot === 3
        ? wRoll < 0.55
          ? 'neon'
          : 'clear'
        : wRoll < 0.18
          ? 'rain'
          : wRoll < 0.32
            ? 'fog'
            : wRoll < 0.6
              ? 'cloudy'
              : 'clear';

    const next: GameState = { ...s, day, slot, ap, weather, season };

    // лоты и находки частично протухают
    const lots = next.lots.filter((l) => !l.gone && rng() > 0.35);
    const finds = next.finds.filter(() => rng() > 0.5);
    const buyers = next.buyers.filter((b) => b.expiresDay >= day);
    const wantBuyers = 1 + Math.floor(next.rep / 30) + (next.slot === 2 ? 1 : 0);
    while (buyers.length < Math.min(4, wantBuyers)) buyers.push(makeBuyer(rng, next));
    // Постоянный клиент может вернуться на следующий игровой день.
    if (day !== s.day && buyers.length < 4) {
      const returning = [...(s.regularCustomers ?? [])]
        .filter((c) => c.trust >= 8 && c.lastSeenDay < day - 1 && !buyers.some((b) => b.name === c.name))
        .sort((a, b) => b.trust - a.trust)[0];
      if (returning && rng() < Math.min(0.9, 0.35 + returning.trust / 180)) {
        buyers.push({
          id: uid('b'),
          name: returning.name,
          avatar: returning.avatar,
          channel: 'regular',
          want: {
            class: returning.preferredClass,
            modelId: returning.trust >= 30
              ? (MODELS.filter((m) => !returning.preferredClass || m.class === returning.preferredClass)[randInt(rng, 0, Math.max(0, MODELS.filter((m) => !returning.preferredClass || m.class === returning.preferredClass).length - 1))]?.id)
              : undefined,
            minCondition: clamp(42 + Math.round(returning.trust * 0.25), 40, 75),
          },
          budget: Math.round(55 + returning.trust * 1.15 + next.rep * 0.35),
          patience: 2,
          picky: clamp(0.55 - returning.trust / 220, 0.12, 0.55),
          text: returning.trust >= 55 ? 'Снова к тебе. В прошлый раз всё было чётко.' : 'Слышал, ты нормально работаешь. Есть что-нибудь?',
          expiresDay: day + 2,
        });
      }
    }

    // оферты по объявлениям
    const listings = next.listings.map((l) => {
      const d = next.inventory.find((x) => x.uid === l.uid);
      if (!d) return l;
      const m = model(d.modelId);
      const fair = fairPrice(d, next);
      const speed = 0.35 + (m.popularity * 0.35 + next.rep / 240) * (l.channel === 'board' ? 0.8 : 1.2);
      const offers = [...l.offers];
      let views = l.views + randInt(rng, 2, 14);
      if (rng() < speed) {
        const o = buyerOffer(next, l.price, fair, 0.5, speed, rng);
        if (o && !offers.some((x) => x.money === o.money)) offers.push(o);
      }
      return { ...l, offers: offers.slice(-4), views };
    });

    const events = next.eventQueue.length < 2 && rng() < 0.4 ? [makeRandomEvent(rng, next)] : [];

    set({
      day,
      slot,
      ap,
      rep: clamp(Math.round((next.rep + repDecay(next.rep)) * 10) / 10, 0, 100),
      weather,
      season,
      lots: [...lots, ...(day !== s.day ? generateDayLots(next) : [])],
      finds,
      buyers,
      listings,
      eventQueue: [...next.eventQueue, ...events].slice(0, 4),
    });

    if (day !== s.day) {
      log(`— День ${day}. ${weatherLabel(weather)}. ${repTier(next.rep).label.toLowerCase()} на районе.`);
      ui.toast({ icon: '🌅', title: `День ${day}`, text: `Смена курса. Погода: ${weatherLabel(weather).toLowerCase()}.`, tone: 'info' });
      // возвраты: проверяем старые сделки
      resolveReturns();
    } else {
      sfx.play('whoosh');
    }
    checkAchievements();
    checkRank();
  };

  const weatherLabel = (w: string) =>
    ({ clear: 'Ясно', cloudy: 'Пасмурно', rain: 'Дождь', fog: 'Туман', neon: 'Неон и толпа' })[w] ?? 'Пасмурно';

  const generateDayLots = (s: GameState): Lot[] => {
    const openLocs = LOCATIONS.filter((l) => s.day >= l.unlockDay && s.rep >= l.unlockRep);
    const out: Lot[] = [];
    openLocs.slice(0, 3).forEach((loc) => {
      if (rng() < 0.75) out.push(makeLot(rng, s, loc));
    });
    return out;
  };

  const resolveReturns = () => {
    const s = get();
    const pending = s.seen.filter((x) => x.startsWith('pending:'));
    if (!pending.length) return;
    pending.forEach((p) => {
      const [, , risk] = p.split(':');
      if (rng() < Number(risk)) {
        const refund = randInt(rng, 8, 45);
        bump(-refund, -randInt(rng, 2, 7));
        set((st) => ({ stats: { ...st.stats, returns: st.stats.returns + 1 } }));
        ui.toast({ icon: '😡', title: 'Возврат', text: `Клиент пришёл с претензией: −${refund} Br и репутация.`, tone: 'bad' });
        ui.shake(0.8);
        sfx.play('error');
      }
      set((st) => ({ seen: st.seen.filter((x) => x !== p) }));
    });
  };

  const payStep = (step: keyof typeof STEP_COST, devUid?: string): boolean => {
    const s = get();
    const cfg = STEP_COST[step];
    if (step === 'fill') {
      const selected = s.selectedLiquidId ?? 'classic';
      const targetMl = devUid ? model(findDevice(devUid)?.modelId ?? '').liquidMl : 1;
      if ((s.liquids?.[selected] ?? 0) < targetMl) {
        ui.toast({ icon: '🧴', title: 'Недостаточно жидкости', text: `Для этого резервуара нужно ${targetMl} мл. Пополни запас или выбери другой флакон.`, tone: 'bad' });
        sfx.play('error');
        return false;
      }
      if (s.ap < stepApCost(step)) { ui.toast({ icon: '⌛', title: 'Времени нет', text: 'Слот дня закончился.', tone: 'bad' }); return false; }
      set((st) => ({ liquids: { ...(st.liquids ?? {}), [selected]: Math.max(0, (st.liquids?.[selected] ?? 0) - targetMl) } }));
      return true;
    }
    if (cfg.supply) {
      const need = stepConsumption(s, step);
      if ((s.supplies[cfg.supply] ?? 0) < need.qty) {
        ui.toast({ icon: '📭', title: 'Нет расходников', text: `${SUPPLY_BY_ID[cfg.supply]?.label ?? cfg.supply}: нужно ${need.qty} шт. Купи в магазине.`, tone: 'bad' });
        sfx.play('error');
        return false;
      }
      set((st) => ({ supplies: { ...st.supplies, [cfg.supply]: (st.supplies[cfg.supply] ?? 0) - need.qty } }));
    }
    if (s.ap < stepApCost(step)) {
      ui.toast({ icon: '⌛', title: 'Времени нет', text: 'Слот дня закончился — иди спать или продавай.', tone: 'bad' });
      return false;
    }
    return true;
  };

  return {
    ...freshState(),
    ready: false,
    seed: Date.now() & 0xffff,

    boot: async () => {
      const saved = await loadState();
      if (saved) {
        const migratedLiquids = saved.liquidStockVersion === 2 ? (saved.liquids ?? {}) : Object.fromEntries(Object.entries(saved.liquids ?? { classic: Math.max(0, saved.supplies?.liquid ?? 0) }).map(([id, count]) => [id, Math.max(0, count) * (LIQUID_BY_ID[id]?.volumeMl ?? 30)]));
        set({ ...saved, liquids: migratedLiquids, liquidStockVersion: 2, selectedLiquidId: saved.selectedLiquidId ?? 'classic', supplies: { ...saved.supplies, liquid: 0 }, ready: true });
        rng = makeRng((saved.createdAt & 0xffff) + saved.day * 977);
        ui.toast({ icon: '💾', title: 'Сейв загружен', text: `День ${saved.day}, ${Math.round(saved.money)} Br в кармане.`, tone: 'good' });
      } else {
        const s = freshState();
        set({ ...s, ready: true });
        const ctx2 = { ...s };
        ctx2.lots = generateDayLots(ctx2 as GameState);
        const loc = LOCATIONS[0];
        ctx2.finds = [makeFind(rng, ctx2 as GameState, loc), makeFind(rng, ctx2 as GameState, LOCATIONS[1])];
        ctx2.buyers = [makeBuyer(rng, ctx2 as GameState)];
        set({ lots: ctx2.lots, finds: ctx2.finds, buyers: ctx2.buyers });
        sfx.play('chime');
      }
      checkAchievements();
    },

    newGame: () => {
      const s = freshState();
      rng = makeRng(Date.now() & 0xffff);
      set({ ...s, ready: true, lots: generateDayLots(s), finds: [], buyers: [makeBuyer(rng, s)], eventQueue: [] });
      ui.toast({ icon: '🆕', title: 'Чистый лист', text: '40 Br, спальник и надежда на руку.', tone: 'info' });
      persist(get());
    },

    hardReset: () => {
      wipeSave();
      get().newGame();
    },

    hydrate: (s) => {
      rng = makeRng((s.createdAt & 0xffff) + s.day * 977);
      const migrated = { ...s, liquids: s.liquidStockVersion === 2 ? (s.liquids ?? {}) : Object.fromEntries(Object.entries(s.liquids ?? { classic: Math.max(0, s.supplies?.liquid ?? 0) }).map(([id, count]) => [id, Math.max(0, count) * (LIQUID_BY_ID[id]?.volumeMl ?? 30)])), liquidStockVersion: 2, selectedLiquidId: s.selectedLiquidId ?? 'classic', supplies: { ...s.supplies, liquid: 0 } };
      set({ ...migrated, ready: true });
      persist(migrated);
      ui.toast({ icon: '📥', title: 'Сейв импортирован', text: `День ${s.day}`, tone: 'good' });
    },

    spendAp: (n) => {
      const s = get();
      const after = s.ap - n;
      if (after > 0) {
        set({ ap: after });
        return;
      }
      // остаток AP сгорает, переходим к следующему слоту
      set({ ap: 0 });
      advance(after === 0 && s.slot === 3);
    },

    sleep: () => advance(true),

    search: (locationId) => {
      const s = get();
      const loc = LOCATIONS.find((l) => l.id === locationId);
      if (!loc) return;
      if (s.day < loc.unlockDay || s.rep < loc.unlockRep) {
        ui.toast({ icon: '🔒', title: 'Рано', text: `Локация откроется позже (день ${loc.unlockDay}, репутация ${loc.unlockRep}).`, tone: 'bad' });
        return;
      }
      if (s.ap < loc.ap) {
        ui.toast({ icon: '⌛', title: 'Нет времени', text: `Нужно ${loc.ap} действия, осталось ${s.ap}.`, tone: 'bad' });
        sfx.play('error');
        return;
      }
      if (s.inventory.length >= s.capacity() && s.finds.length + s.lots.length > 6) {
        ui.toast({ icon: '🎒', title: 'Сумка набита', text: 'Разгрузи инвентарь — нести некуда.', tone: 'bad' });
        return;
      }
      const ctxNow = { ...s };
      const nFinds = clamp(Math.round(loc.finds * (1 + s.skills.hands * 0.1) * 1.2), 1, 3);
      const finds: FindCard[] = [];
      for (let i = 0; i < nFinds; i++) if (rng() < 0.8) finds.push(makeFind(rng, ctxNow, loc));
      const lots: Lot[] = [];
      for (let i = 0; i < 2; i++) if (rng() < 0.35 + loc.lots * 0.3) lots.push(makeLot(rng, ctxNow, loc));

      set((st) => ({ finds: [...finds, ...st.finds].slice(0, 8), lots: [...lots, ...st.lots].slice(0, 12) }));
      sfx.play('whoosh');
      haptic('light');
      if (!finds.length && !lots.length) {
        ui.toast({ icon: '👀', title: loc.name, text: 'Пусто. Только ветер гоняет пакет по асфальту.', tone: 'info' });
        grantXp(2);
      } else {
        ui.toast({ icon: loc.icon, title: loc.name, text: `Нашёл ${finds.length} штук(и), лотов: ${lots.length}.`, tone: 'good' });
        if (rng() < loc.risk * 0.5) set((st) => ({ eventQueue: [...st.eventQueue, makeRandomEvent(rng, ctxNow)].slice(0, 4) }));
      }
      get().spendAp(loc.ap);
      checkAchievements();
    },

    takeFind: (findId) => {
      const s = get();
      const f = s.finds.find((x) => x.id === findId);
      if (!f) return;
      const d = { ...f.device, acquiredPrice: 0 };
      if (!addDevice(d)) return;
      set((st) => ({
        finds: st.finds.filter((x) => x.id !== findId),
        stats: { ...st.stats, found: st.stats.found + 1 },
      }));
      sfx.play('pick');
      haptic('medium');
      ui.burst('steam');
      log(`Подобрал: ${model(d.modelId).name} (${d.serial}) — ${f.place}`);
      checkAchievements();
    },

    buyLot: (lotId, price) => {
      const s = get();
      const lot = s.lots.find((l) => l.id === lotId);
      if (!lot || lot.gone) return;
      if (price > s.money) {
        ui.toast({ icon: '💸', title: 'Мало денег', text: `Нужно ${Math.round(price)} Br, у тебя ${Math.round(s.money)} Br.`, tone: 'bad' });
        sfx.play('error');
        return;
      }
      const d: Device = { ...lot.device, acquiredPrice: price, acquiredDay: s.day };
      if (!addDevice(d)) return;
      bump(-price);
      set((st) => ({ lots: st.lots.map((l) => (l.id === lotId ? { ...l, gone: true } : l)) }));
      sfx.play('coin');
      haptic('success');
      ui.burst('coin');
      log(`Купил ${model(d.modelId).name} за ${Math.round(price)} Br у ${lot.seller.name}`);
      if (rng() < 0.25) {
        ui.toast({ icon: '🤥', title: 'Продавец слукавил', text: `«${lot.blurb}» — смотри внимательнее.`, tone: 'bad' });
      }
      checkAchievements();
    },

    haggleLot: (lotId, offer) => {
      const s = get();
      const lot = s.lots.find((l) => l.id === lotId);
      const res = lot ? haggle(lot, s, offer, rng) : { accepted: false, walkAway: true, counter: 0, mood: -1, text: 'Лот исчез.' };
      if (res.accepted && lot) {
        get().buyLot(lotId, res.counter);
      } else if (res.walkAway && lot) {
        set((st) => ({ lots: st.lots.map((l) => (l.id === lotId ? { ...l, gone: true } : l)) }));
        ui.toast({ icon: '💢', title: `${lot.seller.name} ушёл`, text: res.text, tone: 'bad' });
        ui.shake(0.5);
        sfx.play('error');
      }
      return res;
    },

    diagnose: (devUid) => {
      const s = get();
      const d = findDevice(devUid);
      if (!d) return;
      if (!payStep('test')) return;
      const copy: Device = { ...d, stats: { ...d.stats }, faults: [...d.faults], known: [...d.known] };
      const found = runDiagnose(s, copy, rng);
      replaceDevice(copy);
      grantXp(6);
      sfx.play('multimeter');
      haptic('light');
      ui.burst('spark');
      if (found.length) {
        ui.toast({
          icon: '🔍',
          title: `Диагностика: ${found.length} новых`,
          text: found.map((f) => FAULT_BY_ID[f]?.label).join(', ') + (copy.authentic ? '' : ' · похоже, палёный'),
          tone: 'bad',
        });
      } else {
        ui.toast({ icon: '🔍', title: 'Чисто', text: `${model(copy.modelId).name}: сюрпризов не найдено.`, tone: 'good' });
      }
      get().spendAp(stepApCost('test'));
    },

    doStep: (devUid, step, quality) => {
      const s = get();
      const d = findDevice(devUid);
      if (!d) return;
      if (!payStep(step, devUid)) return;
      const copy: Device = { ...d, stats: { ...d.stats }, faults: [...d.faults], known: [...d.known] };
      const res = applyStep(s, copy, step, quality, rng);
      replaceDevice(copy);
      grantXp(res.xp);
      set((st) => ({
        stats: {
          ...st.stats,
          repaired: st.stats.repaired + (res.fixed.length ? 1 : 0),
          fried: st.stats.fried + (res.crit ? 1 : 0),
        },
      }));
      if (res.crit === 'short') {
        ui.flash('rgba(255,93,115,.32)');
        ui.shake(1);
        ui.burst('spark');
        sfx.play('zap');
        haptic('heavy');
      } else if (res.crit === 'break') {
        ui.shake(0.7);
        ui.burst('dust');
        sfx.play('error');
        haptic('error');
      } else if (step === 'wipe') {
        ui.burst('drops');
        sfx.play('wipe');
        haptic('light');
      } else if (step === 'fill') {
        ui.burst('drops');
        sfx.play('fill');
      } else if (step === 'test') {
        ui.burst('steam');
        sfx.play('steam');
      } else if (res.fixed.length) {
        ui.burst('spark');
        sfx.play('success');
        haptic('success');
      } else {
        sfx.play('tick');
      }
      ui.toast({
        icon: res.crit ? '⚡' : res.fixed.length ? '✅' : '🔧',
        title: res.crit ? 'Авария' : `Качество ${res.quality}%`,
        text: res.text,
        tone: res.crit ? 'bad' : res.quality >= 60 ? 'good' : 'info',
      });
      if (res.newFaults.length) log(`Появилось: ${res.newFaults.map((f) => FAULT_BY_ID[f]?.label).join(', ')}`);
      get().spendAp(stepApCost(step));
      checkAchievements();
    },

    toDonor: (devUid) => {
      const s = get();
      const d = findDevice(devUid);
      if (!d) return;
      removeDevice(devUid);
      set((st) => ({ donors: [d, ...st.donors].slice(0, 10) }));
      sfx.play('pick');
      log(`${model(d.modelId).name} отправлен в доноры.`);
    },

    scrapDevice: (devUid) => {
      const s = get();
      const d = findDevice(devUid);
      if (!d) return;
      const back = Math.max(1, Math.round(fairPrice(d, s) * 0.35));
      const gained = { coils: randInt(rng, 0, 1), cells: randInt(rng, 0, 1), liquid: randInt(rng, 0, 1), shells: randInt(rng, 0, 1) };
      removeDevice(devUid);
      bump(back);
      set((st) => ({
        supplies: Object.fromEntries(
          Object.entries(st.supplies).map(([k, v]) => [k, v + (gained[k as keyof typeof gained] ?? 0)]),
        ) as GameState['supplies'],
      }));
      sfx.play('crush');
      ui.burst('dust');
      haptic('medium');
      log(`Разобрал ${model(d.modelId).name} на запчасти: +${back} Br`);
    },

    frankenstein: (aUid, bUid) => {
      const s = get();
      const a = s.donors.find((d) => d.uid === aUid) ?? s.inventory.find((d) => d.uid === aUid);
      const b = s.donors.find((d) => d.uid === bUid) ?? s.inventory.find((d) => d.uid === bUid);
      if (!a || !b) return;
      if (s.ap < 2) {
        ui.toast({ icon: '⌛', title: 'Нужен слот', text: 'Сборка занимает 2 действия.', tone: 'bad' });
        return;
      }
      const { device, note } = buildFrankenstein(s, a, b, rng);
      removeDevice(aUid);
      removeDevice(bUid);
      if (!addDevice(device)) return;
      set((st) => ({ stats: { ...st.stats, frankensteins: st.stats.frankensteins + 1 } }));
      grantXp(18);
      sfx.play('build');
      ui.burst('spark');
      ui.shake(0.35);
      haptic('success');
      log(note);
      ui.toast({ icon: '🧟', title: 'Франкенштейн', text: note, tone: 'gold' });
      get().spendAp(2);
      checkAchievements();
    },

    buyCrate: (locationId) => {
      const s = get();
      const loc = LOCATIONS.find((l) => l.id === locationId);
      if (!loc) return;
      if (s.day < loc.unlockDay || s.rep < loc.unlockRep) {
        ui.toast({ icon: '🔒', title: 'Туда не пускают', text: 'Нужны день и репутация повыше.', tone: 'bad' });
        return;
      }
      const price = Math.round(38 + s.rep * 0.7 + s.day * 4);
      if (price > s.money) {
        ui.toast({ icon: '💸', title: 'Не тянет', text: `Короб стоит ${price} Br, в кассе ${Math.round(s.money)} Br.`, tone: 'bad' });
        sfx.play('error');
        return;
      }
      if (s.ap < 1) {
        ui.toast({ icon: '⌛', title: 'Нет времени', text: 'Распаковка — 1 действие.', tone: 'bad' });
        return;
      }
      const room = s.capacity() - s.inventory.length;
      if (room < 2) {
        ui.toast({ icon: '🎒', title: 'Мало места', text: 'Короб — это три аппарата. Освободи сумку.', tone: 'bad' });
        return;
      }
      bump(-price);
      const out: Device[] = [];
      for (let i = 0; i < Math.min(3, room); i++) {
        const d = makeDevice(rng, {
          source: 'wholesale',
          wear: rand(rng, 0.25, 0.9),
          day: s.day,
          fakeBias: 14,
        });
        d.acquiredPrice = Math.round(price / 3);
        if (addDevice(d)) out.push(d);
      }
      sfx.play('build');
      ui.burst('confetti', 24);
      haptic('success');
      log(`Вскрыл короб на ${price} Br: ${out.map((d) => model(d.modelId).name).join(', ')}`);
      ui.toast({
        icon: '📦',
        title: `Короб за ${price} Br`,
        text: out.map((d) => `${model(d.modelId).name} (${d.condition}%)`).join(' · ') || 'Пусто',
        tone: 'gold',
      });
      get().spendAp(1);
      checkAchievements();
    },

    postListing: (devUid, price, channel, claim) => {
      const s = get();
      const d = findDevice(devUid);
      if (!d) return;
      if (s.ap < 1) {
        ui.toast({ icon: '⌛', title: 'Нет времени', text: 'Выставить — 1 действие.', tone: 'bad' });
        return;
      }
      if (s.listings.some((l) => l.uid === devUid)) {
        ui.toast({ icon: '📌', title: 'Уже висит', text: 'Это устройство уже выставлено.', tone: 'bad' });
        return;
      }
      const listing: Listing = {
        id: uid('l'),
        uid: devUid,
        price: Math.round(price),
        channel,
        claim,
        postedDay: s.day,
        postedSlot: s.slot,
        views: 0,
        offers: [],
      };
      // товар остаётся в сумке (место занято), но в интерфейсе показывается в «объявлениях»
      set((st) => ({ listings: [listing, ...st.listings] }));
      sfx.play('post');
      haptic('light');
      log(`Выставил ${model(d.modelId).name}: ${Math.round(price)} Br · ${claim}`);
      ui.toast({ icon: '📣', title: 'Объявление висит', text: 'Оферты придут со временем. Жди.', tone: 'info' });
      get().spendAp(1);
    },

    pullOffers: (listingId) => {
      const s = get();
      const l = s.listings.find((x) => x.id === listingId);
      if (!l) return;
      const d = s.inventory.find((x) => x.uid === l.uid);
      const m = model(d?.modelId ?? 'podik-mini');
      const fair = d ? fairPrice(d, s) : l.price * 0.8;
      const speed = 0.4 + m.popularity * 0.3 + s.rep / 300;
      if (rng() < speed) {
        const o = buyerOffer(s, l.price, fair, 0.5, speed, rng);
        if (o)
          set((st) => ({
            listings: st.listings.map((x) => (x.id === listingId ? { ...x, offers: [...x.offers, o].slice(-4), views: x.views + randInt(rng, 1, 8) } : x)),
          }));
      } else {
        set((st) => ({ listings: st.listings.map((x) => (x.id === listingId ? { ...x, views: x.views + randInt(rng, 0, 4) } : x)) }));
      }
      sfx.play('tick');
    },

    acceptOffer: (listingId, buyerId) => {
      const s = get();
      const l = s.listings.find((x) => x.id === listingId);
      const o = l?.offers.find((x) => x.buyerId === buyerId);
      if (!l || !o) return;
      const d = s.inventory.find((x) => x.uid === l.uid);
      if (!d) return;
      const fair = fairPrice(d, s);
      const m = model(d.modelId);
      // вероятность претензии: скрытые косяки + заниженное состояние + «идеал»
      const hidden = d.faults.filter((f) => !d.known.includes(f)).length;
      const cond = conditionOf(d);
      let riskP = (hidden * 0.14 + (100 - cond) / 260) * (l.claim === 'perfect' ? 1.8 : l.claim === 'as-is' ? 1.15 : 0.5) * (0.7 + (o.bluff ? 0.18 : 0));
      riskP *= 1 - s.rep / 320;
      riskP = clamp(riskP, 0, 0.9);

      const complains = riskP > 0.08 && rng() < riskP;
      removeDevice(d.uid);
      bump(o.money, l.claim === 'honest' ? 1.6 : 0.4);
      set((st) => ({
        listings: st.listings.filter((x) => x.id !== listingId),
        stats: { ...st.stats, sold: st.stats.sold + 1, best: Math.max(st.stats.best, o.money) },
        seen: !complains && riskP > 0.08 ? [...st.seen, `pending:${m.id}:${riskP.toFixed(2)}`] : st.seen,
      }));
      sfx.play('coin');
      haptic('success');
      ui.burst('coin');
      log(`Продал ${m.name} за ${Math.round(o.money)} Br (${l.claim})`);
      if (complains) {
        const refund = randInt(rng, 6, 40);
        bump(-refund, -randInt(rng, 2, 8));
        set((st) => ({ stats: { ...st.stats, returns: st.stats.returns + 1 } }));
        ui.toast({ icon: '😡', title: 'Претензия на месте', text: `«Ты мне гарь продал!» Вернул ${refund} Br.`, tone: 'bad' });
        ui.shake(1);
        sfx.play('error');
        set((st) => ({ seen: st.seen.filter((x) => !x.endsWith(`:${riskP.toFixed(2)}`)) }));
      } else {
        ui.toast({ icon: '🤝', title: 'Сделка закрыта', text: `${o.name} доволен, деньги в кармане.`, tone: 'good' });
      }
      get().spendAp(1);
      checkAchievements();
    },

    cancelListing: (listingId) => {
      const s = get();
      const l = s.listings.find((x) => x.id === listingId);
      if (!l) return;
      const d = s.inventory.find((x) => x.uid === l.uid);
      set((st) => ({ listings: st.listings.filter((x) => x.id !== listingId) }));
      void d;
      sfx.play('back');
    },

    serveBuyer: (buyerId, devUid, price) => {
      const s = get();
      const b: Buyer | undefined = s.buyers.find((x) => x.id === buyerId);
      const d = findDevice(devUid);
      if (!b || !d) return;
      if (price > b.budget) {
        ui.toast({ icon: '🙅', title: `${b.name} не тянет`, text: `Максимум ${Math.round(b.budget)} Br.`, tone: 'bad' });
        return;
      }
      const m = model(d.modelId);
      const cond = conditionOf(d);
      const wantOk =
        (!b.want.class || b.want.class === m.class) &&
        (!b.want.modelId || b.want.modelId === m.id) &&
        cond >= b.want.minCondition &&
        (!b.want.tag || m.tags.includes(b.want.tag));
      const hidden = d.faults.filter((f) => !d.known.includes(f)).length;
      const perfectMatch = wantOk && hidden === 0;
      const previous = (s.regularCustomers ?? []).find((c) => c.name === b.name && c.avatar === b.avatar);
      const trustGain = perfectMatch ? 18 : wantOk ? 8 : -8;
      const updatedCustomer = {
        id: previous?.id ?? uid('customer'),
        name: b.name,
        avatar: b.avatar,
        visits: (previous?.visits ?? 0) + 1,
        trust: clamp((previous?.trust ?? 0) + trustGain, 0, 100),
        lastSeenDay: s.day,
        preferredClass: m.class,
      };
      set((st) => ({
        regularCustomers: [
          updatedCustomer,
          ...(st.regularCustomers ?? []).filter((c) => c.id !== updatedCustomer.id),
        ].sort((a, b) => b.trust - a.trust).slice(0, 12),
      }));
      removeDevice(d.uid);
      set((st) => ({ buyers: st.buyers.filter((x) => x.id !== buyerId) }));

      if (wantOk && hidden === 0) {
        bump(price, 2.4);
        set((st) => ({ stats: { ...st.stats, sold: st.stats.sold + 1, best: Math.max(st.stats.best, price) } }));
        sfx.play('coin');
        ui.burst('coin');
        ui.toast({ icon: '🌟', title: 'Точно в запрос', text: `${b.name}: «Ты лучший, скажу всем». Доверие: ${updatedCustomer.trust}/100.`, tone: 'gold' });
      } else if (wantOk) {
        bump(price, 0.8);
        set((st) => ({ stats: { ...st.stats, sold: st.stats.sold + 1, best: Math.max(st.stats.best, price) } }));
        sfx.play('coin');
        ui.burst('coin');
        ui.toast({ icon: '🤝', title: 'Продал', text: `${b.name} ушёл доволен. Доверие: ${updatedCustomer.trust}/100.`, tone: 'good' });
      } else {
        bump(price * 0.72, -3.5);
        ui.toast({ icon: '😕', title: 'Не то, что просили', text: `${b.name} кривит нос: «ну ладно, возьму за ${Math.round(price * 0.72)}»`, tone: 'bad' });
        ui.shake(0.5);
        sfx.play('error');
      }
      get().spendAp(1);
      checkAchievements();
    },

    buyLiquid: (id, qty = 1) => {
      const item = LIQUID_BY_ID[id]; const st = get();
      if (!item || qty < 1) return;
      const cost = item.price * qty;
      if (cost > st.money) { ui.toast({ icon: '💸', title: 'Не хватает', text: 'Недостаточно денег для закупки.', tone: 'bad' }); sfx.play('error'); return; }
      bump(-cost);
      set((current) => ({ liquids: { ...(current.liquids ?? {}), [id]: (current.liquids?.[id] ?? 0) + item.volumeMl * qty } }));
      sfx.play('purchase'); haptic('success');
      ui.toast({ icon: '🧴', title: 'Поставка принята', text: item.brand + ' · ' + item.name + ' ×' + qty, tone: 'good' });
    },
    selectLiquid: (id) => { if (LIQUID_BY_ID[id]) { set({ selectedLiquidId: id }); sfx.play('tap'); haptic('light'); } },
    buySupply: (id, qty = 1) => {
      const s = get();
      const sup = SUPPLY_BY_ID[id];
      if (!sup || id === 'liquid') return;
      const cost = Math.round(sup.price * qty * 10) / 10;
      if (cost > s.money) {
        ui.toast({ icon: '💸', title: 'Не хватает', text: `${Math.round(cost - s.money)} Br до покупки.`, tone: 'bad' });
        sfx.play('error');
        return;
      }
      bump(-cost);
      set((st) => ({ supplies: { ...st.supplies, [id]: (st.supplies[id] ?? 0) + qty } }));
      sfx.play('pick');
      haptic('light');
    },

    buyBench: (id) => {
      const s = get();
      const b = BENCH.find((x) => x.id === id);
      if (!b || s.bench.includes(id)) return;
      if (s.rep < b.unlockRep || s.day < b.unlockDay) {
        ui.toast({ icon: '🔒', title: 'Рано', text: `Нужен день ${b.unlockDay} и репутация ${b.unlockRep}.`, tone: 'bad' });
        return;
      }
      if (b.price > s.money) {
        ui.toast({ icon: '💸', title: 'Не хватает', text: `${Math.round(b.price - s.money)} Br.`, tone: 'bad' });
        sfx.play('error');
        return;
      }
      bump(-b.price);
      set((st) => ({ bench: [...st.bench, id] }));
      sfx.play('unlock');
      ui.burst('spark');
      haptic('success');
      ui.toast({ icon: b.icon, title: b.name, text: 'Установлено на стол.', tone: 'gold' });
      log(`Купил на стол: ${b.name}`);
      checkAchievements();
    },

    levelSkill: (id) => {
      const s = get();
      const lvl = s.skills[id];
      if (lvl >= MAX_SKILL) return;
      const cost = skillCost(lvl);
      if (cost > s.money) {
        ui.toast({ icon: '💸', title: 'Не хватает денег', text: `Курс стоит ${cost} Br.`, tone: 'bad' });
        sfx.play('error');
        return;
      }
      bump(-cost);
      set((st) => ({ skills: { ...st.skills, [id]: lvl + 1 } }));
      sfx.play('unlock');
      ui.burst('coin');
      haptic('success');
      checkAchievements();
    },

    resolveEvent: (eventId, choice) => {
      const s = get();
      const e = s.eventQueue.find((x) => x.id === eventId);
      if (!e) return;
      const c = e.choices?.[choice];
      if (c) {
        if (c.money) bump(c.money);
        if (c.rep) bump(0, c.rep);
        if (c.effect === 'found') {
          const d = makeDevice(rng, { source: 'gift', wear: 0.35, day: s.day });
          addDevice(d);
          ui.toast({ icon: '🎁', title: 'Подарок', text: model(d.modelId).name, tone: 'good' });
        }
      }
      set((st) => ({ eventQueue: st.eventQueue.filter((x) => x.id !== eventId) }));
      sfx.play('tick');
    },

    setSetting: (key, value) => {
      set((s) => ({ settings: { ...s.settings, [key]: value } }));
      persist(get());
      if (key === 'sound' && value) sfx.play('chime');
      if (key === 'haptics' && value) haptic('medium');
    },

    capacity: () => BASE_CAPACITY + get().bench.filter((b) => b === 'shelves').length * CAPACITY_PER_SHELF,
    roomLeft: () => Math.max(0, get().capacity() - get().inventory.length),
  };
});

/** автосохранение: debounce, чтобы не писать каждое движение */
let saveTimer: ReturnType<typeof setTimeout> | null = null;
useGame.subscribe((state) => {
  if (!state.ready) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => persist({ ...useGame.getState(), savedAt: Date.now() }), 500);
});

