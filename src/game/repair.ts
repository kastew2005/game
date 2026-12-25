import { model } from './data/devices';
import { FAULT_BY_ID, STEP_COST, STEP_LABEL } from './data/faults';
import { conditionOf } from './economy';
import { chance, clamp, rand, randInt } from './rng';
import type { Device, GameState, PartKey, RepairStepId } from './types';
import type { Rng } from './rng';

/* ============================================================
   РЕМОНТ: качество мини-игры + навыки + инструмент → результат.
   Каждый этап может удасться на слава бога, а может дать КЗ.
   ============================================================ */

export interface StepResult {
  ok: boolean;
  quality: number;
  deltas: Partial<Record<PartKey, number>>;
  fixed: string[];
  newFaults: string[];
  crit?: 'short' | 'break';
  xp: number;
  text: string;
}

const STEP_SKILL: Record<RepairStepId, keyof GameState['skills'] | null> = {
  wipe: 'hands',
  coil: 'hands',
  battery: 'solder',
  board: 'solder',
  fill: 'hands',
  case: 'trade',
  test: 'diag',
};

const has = (state: GameState, id: string) => state.bench.includes(id);

/** итоговое качество этапа: руки игрока * навыки * инструмент */
export function stepQuality(state: GameState, step: RepairStepId, raw: number): number {
  const skill = STEP_SKILL[step];
  const lvl = skill ? state.skills[skill] : 0;
  let q = raw;
  q += lvl * 3.2; // 0..6 уровни навыка
  if (has(state, 'micro')) q += 10;
  if ((step === 'battery' || step === 'board') && has(state, 'iron')) q += 15;
  if (step === 'wipe' && has(state, 'ultrasonic')) q += 8;
  return clamp(Math.round(q), 0, 100);
}

/** вероятность аварии на этапе */
export function stepRisk(state: GameState, d: Device, step: RepairStepId): number {
  let risk = 0;
  if (step === 'battery' || step === 'board') {
    risk += 0.16;
    if (d.faults.includes('swollen')) risk += 0.1;
    if (d.faults.includes('bad-contact')) risk += 0.08;
    if (d.faults.includes('overheat')) risk += 0.08;
    if (!has(state, 'iron')) risk += 0.08;
    if (has(state, 'mat')) risk -= 0.09;
    if (has(state, 'termo')) risk -= 0.1;
    risk -= state.skills.solder * 0.012;
  }
  if (step === 'case' && d.faults.includes('cracked')) risk += 0.06;
  if (has(state, 'micro')) risk -= 0.03;
  return clamp(risk, 0, 0.55);
}

/** какие поломки лечит этап */
const curable = (d: Device, step: RepairStepId) => d.faults.filter((id) => FAULT_BY_ID[id]?.fix === step);

/** сколько расходников реально уйдёт (навык «скорость рук» экономит) */
export function stepConsumption(state: GameState, step: RepairStepId): { supply: string; qty: number } {
  const cfg = STEP_COST[step];
  let qty = cfg.qty;
  if (qty > 1 && state.skills.hands >= 3 && chance(Math.random, 0.35)) qty -= 1;
  return { supply: cfg.supply, qty };
}

const PART_BY_STEP: Partial<Record<RepairStepId, PartKey[]>> = {
  wipe: ['clean', 'case'],
  coil: ['coil'],
  battery: ['battery'],
  board: ['board'],
  fill: ['liquid', 'coil'],
  case: ['case'],
  test: [],
};

/** применяем результат этапа к устройству (мутирует копию, которую вернём) */
export function applyStep(state: GameState, d: Device, step: RepairStepId, rawQuality: number, rng: Rng): StepResult {
  const q = stepQuality(state, step, rawQuality);
  const res: StepResult = { ok: q >= 34, quality: q, deltas: {}, fixed: [], newFaults: [], xp: 0, text: '' };

  const disaster = chance(rng, stepRisk(state, d, step)) && q < 62;
  const targets = PART_BY_STEP[step] ?? [];
  const lift = (part: PartKey, base: number, gain: number) => {
    const before = d.stats[part];
    d.stats[part] = clamp(Math.round(base + gain * (q / 100)), 0, 100);
    res.deltas[part] = d.stats[part] - before;
  };

  switch (step) {
    case 'wipe': {
      lift('clean', d.stats.clean, 30 + q * 0.75);
      if (q > 70) lift('case', d.stats.case, 6);
      if (has(state, 'ultrasonic') && q > 60) lift('case', d.stats.case, 10);
      break;
    }
    case 'coil': {
      lift('coil', 40, 60 + q * 0.55);
      if (q > 60) lift('liquid', d.stats.liquid, 6);
      break;
    }
    case 'battery': {
      lift('battery', 45, 55 + q * 0.5);
      if (q > 75) lift('board', d.stats.board, 5);
      break;
    }
    case 'board': {
      lift('board', 42, 58 + q * 0.5);
      break;
    }
    case 'fill': {
      lift('liquid', 55, 45 + q * 0.4);
      break;
    }
    case 'case': {
      lift('case', 45, 55 + q * 0.5);
      break;
    }
    case 'test': {
      // тест не чинит, но вскрывает скрытые косяки
      break;
    }
  }

  // лечим поломки, если качество достаточное
  for (const id of curable(d, step)) {
    const need = 30 + (FAULT_BY_ID[id]?.severity ?? 0.3) * 55;
    if (q >= need) {
      d.faults = d.faults.filter((x) => x !== id);
      d.known = d.known.includes(id) ? d.known : [...d.known, id];
      res.fixed.push(id);
    }
  }

  if (disaster) {
    const crit: 'short' | 'break' = step === 'battery' || step === 'board' ? 'short' : 'break';
    res.crit = crit;
    res.ok = false;
    if (crit === 'short') {
      d.stats.battery = clamp(d.stats.battery - randInt(rng, 10, 26), 0, 100);
      d.stats.board = clamp(d.stats.board - randInt(rng, 6, 18), 0, 100);
      res.deltas.battery = (res.deltas.battery ?? 0) - 14;
      for (const id of ['bad-contact', 'overheat']) {
        if (!d.faults.includes(id) && chance(rng, 0.55)) {
          d.faults.push(id);
          res.newFaults.push(id);
          break;
        }
      }
      res.text = 'КЗ! Пахнет палёной пластмассой.';
    } else {
      d.stats.case = clamp(d.stats.case - randInt(rng, 8, 20), 0, 100);
      for (const id of ['cracked', 'scratched']) {
        if (!d.faults.includes(id) && chance(rng, 0.6)) {
          d.faults.push(id);
          res.newFaults.push(id);
          break;
        }
      }
      res.text = 'Трещина по корпусу — перегрел/перестарался.';
    }
  } else if (targets.length === 0) {
    res.text = 'Прогнал тест: видно лучше.';
  } else {
    res.text = res.fixed.length
      ? `Ушло ${res.fixed.map((f) => FAULT_BY_ID[f]?.label).join(', ')}`
      : `${STEP_LABEL[step]}: ${q >= 80 ? 'как new' : q >= 55 ? 'не стыдно' : 'кривовато'}`;
  }

  d.condition = conditionOf(d);
  res.xp = 4 + Math.round(q / 12) + res.fixed.length * 5;
  void targets;
  return res;
}

/** диагностика: сколько скрытых косяков всплывёт */
export function runDiagnose(state: GameState, d: Device, rng: Rng): string[] {
  const hidden = d.faults.filter((id) => !d.known.includes(id));
  const depth = 1 + Math.round(state.skills.diag * 0.6) + (has(state, 'multi') ? 2 : 0);
  const found = hidden.slice(0, Math.max(1, Math.min(hidden.length, depth)));
  d.known = [...d.known, ...found];
  d.diagnosed = true;
  // «прозвонка» подсвечивает оригинальность
  if (!d.authentic && chance(rng, 0.4 + state.skills.diag * 0.08)) d.known = [...d.known, 'fake'];
  return found;
}

/** сборка «франкенштейна» из двух доноров */
export function buildFrankenstein(state: GameState, a: Device, b: Device, rng: Rng): { device: Device; note: string } {
  const ma = model(a.modelId);
  const mb = model(b.modelId);
  const keepBetterRarity = RARITY_RANK(mb.rarity) > RARITY_RANK(ma.rarity) ? mb : ma;
  const parts = (['case', 'battery', 'board', 'coil', 'liquid', 'clean'] as PartKey[]).reduce((acc, p) => {
    acc[p] = Math.max(a.stats[p], b.stats[p]) - randInt(rng, 2, 10);
    return acc;
  }, {} as Record<PartKey, number>);

  const faults = [...new Set([...a.faults, ...b.faults])].filter((f) => {
    const part = FAULT_BY_ID[f]?.part;
    return part ? parts[part] < 62 : true;
  });

  const device: Device = {
    uid: uidLocal(),
    modelId: keepBetterRarity.id,
    stats: parts,
    authentic: a.authentic && b.authentic,
    faults,
    known: [...new Set([...a.known, ...b.known])],
    diagnosed: true,
    frankenstein: true,
    source: 'donor',
    acquiredPrice: a.acquiredPrice * 0.5 + b.acquiredPrice * 0.5,
    acquiredDay: state.day,
    serial: `FRK-${randInt(rng, 100, 999)}`,
    condition: 0,
  };
  device.condition = conditionOf(device);
  return { device, note: `Собрал гибрид: ${ma.name} × ${mb.name}` };
}

const RARITY_ORDER = ['trash', 'common', 'rare', 'epic', 'legend'];
export const RARITY_RANK = (r: string) => RARITY_ORDER.indexOf(r);

let seq = 0;
const uidLocal = () => `frk-${Date.now().toString(36)}-${seq++}`;

/** цена этапа для отображения в UI */
export const stepCostLabel = (step: RepairStepId) => {
  const c = STEP_COST[step];
  return c.qty ? `${c.qty}× ${c.supply}` : 'без расходников';
};

export const stepApCost = (step: RepairStepId) => STEP_COST[step]?.ap ?? 1;
export const flipCoin = (rng: Rng) => rand(rng, 0, 1) > 0.5;
