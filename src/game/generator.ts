import { model, MODELS, RARITY_MULT, SHELL_TINTS } from './data/devices';
import { FAULTS, FAULTS_BY_PART, STEP_COST } from './data/faults';
import { BUYERS, LOCATIONS, SELLER_BLURBS, SELLERS } from './data/world';
import { conditionOf, fairPrice, lotAsk } from './economy';
import { chance, clamp, gauss, pick, pickMany, rand, randInt, serial, uid, weighted } from './rng';
import type { Buyer, Device, DeviceModel, FindCard, GameEvent, GameState, Lot, Seller } from './types';
import type { Rng } from './rng';
import type { Location } from './data/world';

/* ============================================================
   ГЕНЕРАТОР: устройства, поломки, лоты, находки, покупатели.
   ============================================================ */

const RARITY_WEIGHT: Record<string, number> = { trash: 26, common: 44, rare: 20, epic: 9, legend: 3 };

/** пул моделей с учётом прогресса: редкое появляется позже */
export function rollModel(rng: Rng, state: GameState): DeviceModel {
  return weighted(rng, MODELS, (m) => {
    let w = RARITY_WEIGHT[m.rarity] ?? 10;
    if (m.rarity === 'epic') w *= clamp((state.day - 2) * 0.28 + state.rep / 60, 0.05, 2.2);
    if (m.rarity === 'legend') w *= clamp((state.day - 5) * 0.14 + (state.rep - 40) / 120, 0, 1.4);
    if (m.class === 'mod') w *= clamp((state.day - 3) * 0.25, 0.15, 1.5);
    return w;
  });
}

interface DeviceOpts {
  modelId?: string;
  source: Device['source'];
  /** 0 = почти новый, 1 = убитый в хлам */
  wear: number;
  day: number;
  fakeBias?: number;
}

export function makeDevice(rng: Rng, opts: DeviceOpts): Device {
  const m = opts.modelId ? model(opts.modelId) : rollModel(rng, { day: opts.day, rep: 40 } as GameState);
  const wear = clamp(opts.wear, 0, 1);
  const base = 100 - wear * 78;
  const spread = 16 + wear * 22;

  const stats: Device['stats'] = {
    case: clamp(Math.round(gauss(rng, base + 6, spread)), 2, 100),
    battery: clamp(Math.round(gauss(rng, base - 6, spread + 6)), 1, 100),
    board: clamp(Math.round(gauss(rng, base, spread)), 2, 100),
    coil: clamp(Math.round(gauss(rng, base - 3, spread)), 1, 100),
    liquid: clamp(Math.round(gauss(rng, base - 14, spread + 10)), 0, 100),
    clean: clamp(Math.round(gauss(rng, base - 18, spread + 16)), 0, 100),
  };

  // одноразке некуда «заправиться» — жидкость зависит от тяги
  if (m.class === 'disposable') stats.liquid = clamp(Math.round(stats.liquid * 0.8), 0, 100);

  const faults = rollFaults(rng, m, stats, wear);
  const fakeChance = (opts.fakeBias ?? 0) + (m.class === 'disposable' ? 0.18 : 0.08) + wear * 0.12;
  const authentic = !chance(rng, clamp(fakeChance, 0, 0.6));

  const d: Device = {
    uid: uid('d'),
    modelId: m.id,
    stats,
    authentic,
    faults,
    known: faults.filter((id) => !FAULTS.find((f) => f.id === id)?.hidden),
    diagnosed: false,
    frankenstein: false,
    source: opts.source,
    acquiredPrice: 0,
    acquiredDay: opts.day,
    serial: serial(rng),
    condition: 0,
  };
  d.condition = conditionOf(d);
  return d;
}

/** поломки: сначала по просевшим узлам, потом случайные «сюрпризы» */
export function rollFaults(rng: Rng, m: DeviceModel, stats: Device['stats'], wear: number): string[] {
  const out = new Set<string>();
  const maxFaults = 1 + Math.round(wear * (m.class === 'disposable' ? 3 : 4));

  (['battery', 'board', 'coil', 'case', 'liquid', 'clean'] as const).forEach((part) => {
    const v = stats[part];
    if (v < 30 && chance(rng, 0.72)) out.add(pick(rng, FAULTS_BY_PART[part]).id);
    else if (v < 55 && chance(rng, 0.34)) out.add(pick(rng, FAULTS_BY_PART[part]).id);
    else if (v < 72 && chance(rng, 0.12)) out.add(pick(rng, FAULTS_BY_PART[part]).id);
  });

  while (out.size < maxFaults && chance(rng, 0.55)) {
    out.add(pick(rng, FAULTS).id);
    if (out.size > 5) break;
  }
  return [...out].slice(0, maxFaults);
}

let lotSeq = 0;

export function makeSeller(rng: Rng, wholesale = false): Seller {
  const pool = wholesale ? SELLERS.filter((s) => ['den', 'kolya', 'guram', 'kaspar'].includes(s.id)) : SELLERS;
  return pick(rng, pool);
}

export function makeLot(rng: Rng, state: GameState, loc: Location): Lot {
  const wholesale = loc.id === 'depot' || loc.id === 'garage';
  const seller = makeSeller(rng, wholesale);
  const wear = wholesale ? rand(rng, 0.35, 0.85) : rand(rng, 0.15, 0.8);
  const device = makeDevice(rng, {
    source: wholesale ? 'wholesale' : 'lots',
    wear,
    day: state.day,
    fakeBias: wholesale ? 16 : seller.honesty < 0.4 ? 10 : 0,
  });
  device.acquiredPrice = 0;
  const ask = lotAsk(model(device.modelId), device, seller.honesty, loc.priceBias, state);
  const claimed = clamp(Math.round(conditionOf(device) + (1 - seller.honesty) * rand(rng, 10, 34)), 5, 100);
  return {
    id: `lot-${state.day}-${lotSeq++}`,
    seller,
    device,
    ask,
    honesty: seller.honesty,
    blurb: pick(rng, SELLER_BLURBS),
    claimedCondition: claimed,
    gone: false,
    wholesale,
  };
}

export function makeFind(rng: Rng, state: GameState, loc: Location): FindCard {
  const place = pick(rng, loc.spots);
  const roll = rng();
  const wear = roll < 0.3 ? rand(rng, 0.05, 0.35) : roll < 0.7 ? rand(rng, 0.35, 0.7) : rand(rng, 0.7, 0.98);
  const device = makeDevice(rng, { source: 'find', wear, day: state.day, fakeBias: 8 });
  const hints = [
    'тускло мигает диод',
    'пахнет мятной гарью',
    'внутри булькает',
    'корпус в разводах',
    'мундштук с зубами',
    'лёгкий люфт батареи',
    'на наклейке кривое клеймо',
    'экран треснут, но горит',
  ];
  return {
    id: uid('f'),
    place,
    placeIcon: loc.icon,
    device,
    hint: pick(rng, hints),
    rewardText: `${Math.round(fairPrice(device, state))} Br на руке`,
  };
}

export function makeBuyer(rng: Rng, state: GameState): Buyer {
  const persona = weighted(rng, BUYERS, (b) => {
    let w = 10;
    if (b.channel === 'regular') w *= clamp((state.rep - 30) / 40, 0.05, 2);
    if (b.channel === 'friends') w *= clamp(1.6 - state.rep / 90, 0.3, 1.6);
    if (b.channel === 'board') w *= 0.8;
    return w;
  });
  const wantClass = persona.wantsClass ?? (chance(rng, 0.3) ? undefined : pick(rng, ['disposable', 'pod', 'mod'] as const));
  const minCondition = clamp(Math.round(gauss(rng, 40 + persona.picky * 42, 18)), 15, 95);
  const tagPool = ['mesh', 'экран', 'rgb', 'type-c', 'раритет', 'картридж', 'бак', 'прошивка'];
  const budget = Math.round(
    rand(rng, 30, 200) * persona.money * (0.7 + minCondition / 130) * (state.rep > 50 ? 1.12 : 1),
  );
  return {
    id: uid('b'),
    name: persona.name,
    avatar: persona.avatar,
    channel: persona.channel,
    want: { class: wantClass, minCondition, tag: chance(rng, 0.35) ? pick(rng, tagPool) : undefined },
    budget,
    patience: persona.patience,
    picky: persona.picky,
    text: pick(rng, persona.lines),
    expiresDay: state.day + persona.patience,
  };
}

const EVENT_TEMPLATES: ((rng: Rng, s: GameState) => GameEvent)[] = [
  (rng, s) => ({
    id: uid('e'),
    day: s.day,
    slot: 1,
    kind: 'rumor',
    icon: '🗣️',
    title: 'Слух на районе',
    text: pick(rng, [
      'Говорят, у «Каспера» партия палёных подов. Народ осторожничает.',
      'Кто-то скупает старые «Zeus Pod» — цены на поды подросли.',
      'В ТЦ охрана гоняет торговцев, на улице спокойнее.',
      'В чате барахолки обсуждают, что «мёртвая батарея» — это норма.',
    ]),
    rep: chance(rng, 0.5) ? 1 : 0,
  }),
  (rng, s) => ({
    id: uid('e'),
    day: s.day,
    slot: 2,
    kind: 'market',
    icon: '📉',
    title: 'Рынок шевельнулся',
    text: pick(rng, [
      'Поставщик выкинул короб «всё по 15», перекупы демпингуют.',
      'Зима подкралась: поды уходят лучше модов.',
      'Популярный вкус закрыли — одноразки с ним дорожают.',
    ]),
    money: chance(rng, 0.35) ? -randInt(rng, 2, 9) : 0,
  }),
  (rng, s) => ({
    id: uid('e'),
    day: s.day,
    slot: 3,
    kind: 'police',
    icon: '🚓',
    title: 'Проверка на остановке',
    text: 'Участковый интересовался, «это ты тут коробочки продаёшь?»',
    choices: [
      { label: 'Отшутиться', hint: 'репутация ±', rep: chance(rng, 0.5) ? -1 : 2 },
      { label: 'Дать взятку чаевых', money: -15, rep: 1 },
      { label: 'Свернуть точку', rep: -2 },
    ],
  }),
  (rng, s) => ({
    id: uid('e'),
    day: s.day,
    slot: 0,
    kind: 'luck',
    icon: '🍀',
    title: 'Подарок судьбы',
    text: pick(rng, [
      'Знакомый оставил у тебя «донора» и уехал в рейс.',
      'В кармане куртки нашлась купюра.',
      'Бабушка у подъезда отдала «внучкин под» за спасибо.',
    ]),
    money: randInt(rng, 5, 24),
    rep: 1,
  }),
];

export function makeRandomEvent(rng: Rng, state: GameState): GameEvent {
  return pick(rng, EVENT_TEMPLATES)(rng, state);
}

/** запасной «идеальный» девайс для стартового набора */
export function starterDevice(rng: Rng): Device {
  const d = makeDevice(rng, { modelId: 'podik-mini', source: 'start', wear: 0.55, day: 1 });
  d.acquiredPrice = 12;
  return d;
}

export const stepAp = (step: keyof typeof STEP_COST) => STEP_COST[step]?.ap ?? 1;
export const deviceValue = (d: Device, state: GameState) => fairPrice(d, state);
