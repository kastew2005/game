import type { SkillTree, Supply } from '../types';

/* ============================================================
   РАСХОДНИКИ, ИНСТРУМЕНТ, НАВЫКИ, ДОСТИЖЕНИЯ
   ============================================================ */

export const SUPPLIES: Supply[] = [
  { id: 'wipes', label: 'Спиртовые салфетки', icon: '🧻', price: 2, desc: 'Протирка: чистота +', step: 'wipe' },
  { id: 'coils', label: 'Испарители / картриджи', icon: '🌀', price: 6, desc: 'Замена испарителя', step: 'coil' },
  { id: 'cells', label: 'Аккумуляторы 18650 / Li-Po', icon: '🔋', price: 9, desc: 'Перепайка батареи', step: 'battery' },
  { id: 'flux', label: 'Флюс и припой', icon: '🧪', price: 4, desc: 'Ремонт платы и контактов', step: 'board' },
  { id: 'shells', label: 'Корпуса-доноры', icon: '🧊', price: 8, desc: 'Восстановление корпуса', step: 'case' },
  { id: 'seals', label: 'Уплотнители', icon: '⭕', price: 3, desc: 'Лечит течь, дешевле ремонта' },
];

export const SUPPLY_BY_ID: Record<string, Supply> = Object.fromEntries(SUPPLIES.map((s) => [s.id, s]));

export interface BenchUpgrade {
  id: string;
  name: string;
  icon: string;
  desc: string;
  price: number;
  /** бонусы */
  effect: string;
  unlockRep: number;
  unlockDay: number;
}

export const BENCH: BenchUpgrade[] = [
  { id: 'mat', name: 'Антистатический коврик', icon: '🟦', desc: 'Меньше случайных КЗ при пайке', price: 60, effect: 'shortResist', unlockRep: 0, unlockDay: 1 },
  { id: 'iron', name: 'Паяльная станция', icon: '🔥', desc: '+15% качества пайки, этап быстрее', price: 140, effect: 'solderQuality', unlockRep: 15, unlockDay: 2 },
  { id: 'multi', name: 'Мультиметр с прозвонкой', icon: '📟', desc: 'Диагностика открывает 2 скрытых поломки сразу', price: 110, effect: 'diagDepth', unlockRep: 10, unlockDay: 2 },
  { id: 'micro', name: 'Лупа на стойке', icon: '🔍', desc: '+10% ко всем мини-играм', price: 220, effect: 'minigame', unlockRep: 30, unlockDay: 4 },
  { id: 'shelves', name: 'Стеллаж на 8 слотов', icon: '🗄️', desc: '+6 мест в инвентаре', price: 180, effect: 'capacity', unlockRep: 20, unlockDay: 3 },
  { id: 'showcase', name: 'Витрина с подсветкой', icon: '✨', desc: '+12% к цене продажи редких', price: 320, effect: 'showcase', unlockRep: 45, unlockDay: 5 },
  { id: 'ultrasonic', name: 'Ультразвуковая ванна', icon: '🫧', desc: 'Протирка восстанавливает корпус', price: 260, effect: 'ultrasonic', unlockRep: 40, unlockDay: 5 },
  { id: 'termo', name: 'Термофен и станиоль', icon: '🌡️', desc: 'Разбор без риска сломать плату', price: 420, effect: 'safeOpen', unlockRep: 60, unlockDay: 7 },
];

export interface SkillDef {
  id: keyof SkillTree;
  name: string;
  icon: string;
  desc: string;
  base: number;
}

export const SKILLS: SkillDef[] = [
  { id: 'diag', name: 'Диагностика', icon: '🔍', desc: 'Больше скрытых поломок видно сразу, быстрее тест', base: 40 },
  { id: 'solder', name: 'Пайка', icon: '🔥', desc: 'Точное окно в мини-игре пайки, меньше КЗ', base: 45 },
  { id: 'hands', name: 'Скорость рук', icon: '🖐️', desc: 'Короткие этапы, меньше расходников', base: 40 },
  { id: 'trade', name: 'Торг', icon: '💬', desc: 'Скидки у продавцов и лучшие оферты', base: 50 },
  { id: 'charm', name: 'Обаяние', icon: '😎', desc: 'Быстрее репутация, больше постоянных клиентов', base: 55 },
];

/** стоимость следующего уровня навыка */
export const skillCost = (level: number) => Math.round(30 + level * level * 26);

export const MAX_SKILL = 6;

export interface Achievement {
  id: string;
  name: string;
  icon: string;
  desc: string;
  check: (s: { stats: Record<string, number>; money: number; rep: number; bench: string[]; collection: string[]; skills: SkillTree }) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-sale', name: 'Первая продажа', icon: '🧾', desc: 'Продай первый аппарат', check: (s) => s.stats.sold >= 1 },
  { id: 'ten-repairs', name: 'Руки в канифоли', icon: '🔧', desc: 'Почини 10 устройств', check: (s) => s.stats.repaired >= 10 },
  { id: 'hundred-hits', name: 'Сотка', icon: '💰', desc: 'Продай 100 устройств', check: (s) => (s.stats.sold as number) >= 100 },
  { id: 'fried', name: 'Пахнет гарью', icon: '⚡', desc: 'Угробь устройство пайкой впервые', check: (s) => s.stats.fried >= 1 },
  { id: 'frank', name: 'Франкенштейн', icon: '🧟', desc: 'Собери устройство из доноров', check: (s) => s.stats.frankensteins >= 1 },
  { id: 'clean-100', name: 'Стерильно', icon: '🧼', desc: 'Доведи устройство до состояния «идеал»', check: (s) => s.stats.repaired >= 1 },
  { id: 'rep-70', name: 'Мастер с улицы', icon: '⭐', desc: 'Репутация 70', check: (s) => s.rep >= 70 },
  { id: 'rich', name: 'Полная касса', icon: '🏦', desc: 'Накопи 1500 Br', check: (s) => s.money >= 1500 },
  { id: 'collector', name: 'Коллекционер', icon: '🏆', desc: 'Владей 8 разными моделями', check: (s) => s.collection.length >= 8 },
  { id: 'legend', name: 'Легенда двора', icon: '👑', desc: 'Достань легендарный аппарат', check: (s) => s.stats.found >= 1 && s.rep >= 80 },
  { id: 'full-bench', name: 'Мастерская', icon: '🛠️', desc: 'Купи 4 апгрейда стола', check: (s) => s.bench.length >= 4 },
];

export const START_MONEY = 40;
export const BASE_CAPACITY = 6;
export const CAPACITY_PER_SHELF = 6;

export interface LiquidProduct { id: string; brand: string; name: string; flavor: string; volumeMl: number; price: number; quality: number; color: string; desc: string; }
export const LIQUIDS: LiquidProduct[] = [
{ id: 'classic', brand: 'North Lab', name: 'Классик', flavor: 'Нейтральный', volumeMl: 30, price: 7, quality: 55, color: '#8bb8c9', desc: 'Базовая линейка.' },
{ id: 'berry', brand: 'Cloud District', name: 'Лесные ягоды', flavor: 'Ягодный микс', volumeMl: 30, price: 11, quality: 72, color: '#bd78c9', desc: 'Насыщенный ягодный профиль.' },
{ id: 'citrus', brand: 'North Lab', name: 'Цитрусовый заряд', flavor: 'Цитрус', volumeMl: 60, price: 18, quality: 78, color: '#d8b65b', desc: 'Большой флакон.' },
{ id: 'ice', brand: 'Polar Works', name: 'Ледяная мята', flavor: 'Мята', volumeMl: 30, price: 15, quality: 88, color: '#65c9c4', desc: 'Премиальная линейка.' },
{ id: 'dessert', brand: 'Cloud District', name: 'Ванильный крем', flavor: 'Десертный', volumeMl: 60, price: 24, quality: 94, color: '#d5a77c', desc: 'Премиальный микс.' }
];
export const LIQUID_BY_ID: Record<string, LiquidProduct> = Object.fromEntries(LIQUIDS.map((item) => [item.id, item]));
