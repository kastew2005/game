/* ============================================================
   МОДЕЛЬ ДАННЫХ. Всё, что знает движок об устройствах, поломках,
   клиентах, локациях и прогрессе. Чистые типы, без React.
   ============================================================ */

export type DeviceClass = 'disposable' | 'pod' | 'mod';
export type Rarity = 'trash' | 'common' | 'rare' | 'epic' | 'legend';
export type Slot = 0 | 1 | 2 | 3; // утро, день, вечер, ночь
export type Weather = 'clear' | 'cloudy' | 'rain' | 'fog' | 'neon';
export type PartKey = 'case' | 'battery' | 'board' | 'coil' | 'liquid' | 'clean';

/** Паспорт модели из каталога — «что это вообще за прибор» */
export interface DeviceModel {
  id: string;
  brand: string;
  name: string;
  class: DeviceClass;
  rarity: Rarity;
  /** справедливая рыночная цена в Br при состоянии ~100% */
  basePrice: number;
  /** базовый спрос 0..1 — как часто эту модель ищут */
  popularity: number;
  /** насколько легко чинить 0..1 (1 = копеечный ремонт) */
  fixability: number;
  liquidMl: number;
  puffs: number;
  /** теги для вкуса и для запросов постоянных клиентов */
  tags: string[];
  flavor: string;
  color: string;
  /** снята с производства — влияет на коллекцию и цену */
  discontinued?: boolean;
}

export interface Fault {
  id: string;
  label: string;
  part: PartKey;
  /** 0..1: насколько сильно режет цену/состояние */
  severity: number;
  /** скрыта до диагностики */
  hidden: boolean;
  /** какой этап ремонта лечит */
  fix: RepairStepId;
  risk?: 'short' | 'break';
  note?: string;
}

export type RepairStepId = 'wipe' | 'coil' | 'battery' | 'board' | 'fill' | 'test' | 'case';

/** Экземпляр устройства — карточка в инвентаре */
export interface Device {
  uid: string;
  modelId: string;
  /** все параметры 0..100 */
  stats: Record<PartKey, number>;
  authentic: boolean;
  faults: string[];
  /** что игрок уже увидел на диагностике */
  known: string[];
  diagnosed: boolean;
  /** собран из доноров */
  frankenstein: boolean;
  /** откуда взялся лот — для историй и достижений */
  source: 'find' | 'lots' | 'wholesale' | 'donor' | 'start' | 'gift';
  acquiredPrice: number;
  acquiredDay: number;
  serial: string;
  /** состояние 0..100 — считается из статов и поломок */
  condition: number;
}

export interface Supply {
  id: string;
  label: string;
  icon: string;
  price: number;
  desc: string;
  /** где расходуется */
  step?: RepairStepId;
}

/** Лот на барахолке / оптовке */
export interface Lot {
  id: string;
  seller: Seller;
  device: Device;
  ask: number;
  /** скрытая «честность»: низкая = врёт про состояние */
  honesty: number;
  blurb: string;
  claimedCondition: number;
  gone: boolean;
  wholesale?: boolean;
}

export interface Seller {
  id: string;
  name: string;
  avatar: string;
  honesty: number;
  temper: 'спокойный' | 'торгуется' | 'наглый' | 'спешит';
}

export type Channel = 'friends' | 'street' | 'board' | 'regular';

/** Покупатель/заказ */
export interface Buyer {
  id: string;
  name: string;
  avatar: string;
  channel: Channel;
  /** чего хочет */
  want: { class?: DeviceClass; modelId?: string; minCondition: number; tag?: string };
  budget: number;
  patience: number;
  /** насколько придерётся при проверке 0..1 */
  picky: number;
  text: string;
  expiresDay: number;
  /** выставленный нами лот */
  listingId?: string;
}

export interface Listing {
  id: string;
  uid: string;
  price: number;
  channel: Channel;
  /** как подали товар покупателю */
  claim: 'honest' | 'as-is' | 'perfect';
  postedDay: number;
  postedSlot: Slot;
  views: number;
  offers: Offer[];
}

export interface Offer {
  buyerId: string;
  name: string;
  avatar: string;
  money: number;
  bluff: boolean;
}

export interface GameEvent {
  id: string;
  day: number;
  slot: Slot;
  kind: 'rumor' | 'conflict' | 'luck' | 'news' | 'police' | 'market';
  title: string;
  text: string;
  icon: string;
  money?: number;
  rep?: number;
  /** выбор игрока */
  choices?: { label: string; hint?: string; money?: number; rep?: number; effect?: string }[];
}

export interface FindCard {
  id: string;
  place: string;
  placeIcon: string;
  device: Device;
  /** заметная подсказка глазу: грязь, трещина, мигает диод */
  hint: string;
  rewardText: string;
}

export interface SkillTree {
  diag: number;
  solder: number;
  hands: number;
  trade: number;
  charm: number;
}

export interface Stats {
  sold: number;
  earned: number;
  spent: number;
  repaired: number;
  fried: number;
  returns: number;
  best: number;
  found: number;
  frankensteins: number;
  bestDay: number;
}

export interface Settings {
  sound: boolean;
  haptics: boolean;
  motion: boolean;
}

export interface RegularCustomer {
  id: string;
  name: string;
  avatar: string;
  visits: number;
  trust: number;
  lastSeenDay: number;
  preferredClass?: DeviceClass;
}

export interface GameState {
  version: number;
  createdAt: number;
  savedAt: number;

  money: number;
  rep: number;
  day: number;
  slot: Slot;
  /** очки действий в текущем слоте */
  ap: number;
  weather: Weather;
  season: number;

  skills: SkillTree;
  xp: number;
  rank: number;
  bench: string[];
  supplies: Record<string, number>;
  liquids?: Record<string, number>;
  liquidStockVersion?: number;
  selectedLiquidId?: string;
  inventory: Device[];
  donors: Device[];
  listings: Listing[];
  buyers: Buyer[];
  /** постоянные клиенты и история отношений */
  regularCustomers?: RegularCustomer[];
  lots: Lot[];
  finds: FindCard[];
  eventQueue: GameEvent[];
  log: string[];
  seen: string[];
  collection: string[];
  achievements: string[];
  stats: Stats;
  settings: Settings;
  /** активный заказ на «франкенштейна» */
  job?: { id: string; buyerId: string; need: PartKey[]; pay: number; expiresDay: number };
}
