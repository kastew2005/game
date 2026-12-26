import type { Fault, PartKey, RepairStepId } from '../types';

/* ============================================================
   ПОЛОМКИ. Каждая привязана к узлу и к этапу ремонта.
   severity режет состояние; скрытые всплывают только после
   диагностики (или когда «поехало» в процессе).
   ============================================================ */

export const PART_LABEL: Record<PartKey, string> = {
  case: 'Корпус',
  battery: 'Батарея',
  board: 'Плата / датчик',
  coil: 'Испаритель',
  liquid: 'Жидкость',
  clean: 'Чистота',
};

export const PART_ICON: Record<PartKey, string> = {
  case: '🧊',
  battery: '🔋',
  board: '🧠',
  coil: '🌀',
  liquid: '💧',
  clean: '🧼',
};

export const STEP_LABEL: Record<RepairStepId, string> = {
  wipe: 'Протирка спиртом',
  coil: 'Замена испарителя',
  battery: 'Перепайка батареи',
  board: 'Ремонт платы',
  fill: 'Заправка',
  case: 'Восстановление корпуса',
  test: 'Тест-продувка',
};

export const STEP_ICON: Record<RepairStepId, string> = {
  wipe: '🧻',
  coil: '🌀',
  battery: '🔥',
  board: '🧠',
  fill: '💧',
  case: '🛠️',
  test: '🌬️',
};

export const FAULTS: Fault[] = [
  { id: 'dirty', label: 'Грязь и налёт', part: 'clean', severity: 0.12, hidden: false, fix: 'wipe', note: 'Пахнет чужим карманом' },
  { id: 'sticky', label: 'Липкий корпус', part: 'clean', severity: 0.2, hidden: false, fix: 'wipe', note: 'Протекал в чьём-то рюкзаке' },
  { id: 'scratched', label: 'Царапины', part: 'case', severity: 0.15, hidden: false, fix: 'case' },
  { id: 'cracked', label: 'Трещина корпуса', part: 'case', severity: 0.32, hidden: false, fix: 'case', risk: 'break' },
  { id: 'dead-cell', label: 'Мёртвая батарея', part: 'battery', severity: 0.55, hidden: true, fix: 'battery', note: 'Не заряжается вообще' },
  { id: 'swollen', label: 'Вздутый аккумулятор', part: 'battery', severity: 0.6, hidden: true, fix: 'battery', risk: 'short', note: 'Корпус чуть разошёлся' },
  { id: 'weak-cell', label: 'Батарея садится за час', part: 'battery', severity: 0.3, hidden: true, fix: 'battery' },
  { id: 'bad-contact', label: 'Плохой контакт', part: 'battery', severity: 0.28, hidden: true, fix: 'battery', risk: 'short' },
  { id: 'sensor-dead', label: 'Не срабатывает датчик затяжки', part: 'board', severity: 0.5, hidden: true, fix: 'board', note: 'Молчит, если не дунуть' },
  { id: 'firmware', label: 'Слетела прошивка', part: 'board', severity: 0.42, hidden: true, fix: 'board' },
  { id: 'burnt', label: 'Сгоревший испаритель', part: 'coil', severity: 0.45, hidden: false, fix: 'coil', note: 'Гарь в первую же затяжку' },
  { id: 'dry-hit', label: 'Подсыхает на затяжке', part: 'coil', severity: 0.26, hidden: true, fix: 'coil' },
  { id: 'clogged', label: 'Забит воздуховод', part: 'coil', severity: 0.22, hidden: false, fix: 'coil' },
  { id: 'leaking', label: 'Течёт по резьбе', part: 'coil', severity: 0.3, hidden: true, fix: 'coil', note: 'Нужны новые уплотнители' },
  { id: 'empty', label: 'Пустой бак', part: 'liquid', severity: 0.25, hidden: false, fix: 'fill' },
  { id: 'burnt-liquid', label: 'Жидкость выродилась', part: 'liquid', severity: 0.3, hidden: true, fix: 'fill' },
  { id: 'fake', label: 'Подделка', part: 'board', severity: 0.45, hidden: true, fix: 'board', note: 'Клеймо с завода — кривое' },
  { id: 'overheat', label: 'Греется до 60°', part: 'board', severity: 0.38, hidden: true, fix: 'board', risk: 'short' },
];

export const FAULT_BY_ID: Record<string, Fault> = Object.fromEntries(FAULTS.map((f) => [f.id, f]));

/** таблица «узел → какие поломки бывают» */
export const FAULTS_BY_PART: Record<PartKey, Fault[]> = PART_KEYS().reduce((acc, key) => {
  acc[key] = FAULTS.filter((f) => f.part === key);
  return acc;
}, {} as Record<PartKey, Fault[]>);

function PART_KEYS(): PartKey[] {
  return ['case', 'battery', 'board', 'coil', 'liquid', 'clean'];
}

export const partKeys = PART_KEYS;

/** Насколько узел критичен для общей оценки состояния */
export const PART_WEIGHT: Record<PartKey, number> = {
  case: 0.16,
  battery: 0.24,
  board: 0.2,
  coil: 0.2,
  liquid: 0.1,
  clean: 0.1,
};

/** что нужно для этапа (расходники) */
export const STEP_COST: Record<RepairStepId, { supply: string; qty: number; ap: number }> = {
  wipe: { supply: 'wipes', qty: 1, ap: 1 },
  coil: { supply: 'coils', qty: 1, ap: 1 },
  battery: { supply: 'cells', qty: 1, ap: 2 },
  board: { supply: 'flux', qty: 1, ap: 2 },
  fill: { supply: 'liquid', qty: 1, ap: 1 },
  case: { supply: 'shells', qty: 1, ap: 1 },
  test: { supply: '', qty: 0, ap: 1 },
};
