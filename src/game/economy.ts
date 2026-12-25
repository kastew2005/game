import { model, RARITY_MULT } from './data/devices';
import { FAULT_BY_ID, PART_WEIGHT, partKeys } from './data/faults';
import { SEASON_DEMAND, SEASON_LENGTH, SLOT_CONFIG, WEATHER_INFO } from './data/world';
import type { Device, DeviceModel, GameState } from './types';
import { clamp, round } from './rng';

/* ============================================================
   ЭКОНОМИКА: состояние, спрос, справедливая цена, маржа.
   ============================================================ */

export interface EcoCtx {
  rep: number;
  day: number;
  slot: number;
  weather: string;
  bench: string[];
}

/** Итоговая «боевая готовность» 0..100: взвешенные узлы минус активные косяки */
export function conditionOf(d: Device): number {
  let sum = 0;
  for (const p of partKeys()) sum += (d.stats[p] ?? 0) * PART_WEIGHT[p];
  const penalty = d.faults.reduce((s, id) => s + (FAULT_BY_ID[id]?.severity ?? 0.2) * 26, 0);
  const frank = d.frankenstein ? -4 : 0;
  return clamp(Math.round(sum - penalty + frank), 0, 100);
}

export function conditionLabel(c: number): { label: string; tone: 'good' | 'ok' | 'bad' | 'dead' } {
  if (c >= 88) return { label: 'Идеал', tone: 'good' };
  if (c >= 68) return { label: 'Живой', tone: 'ok' };
  if (c >= 42) return { label: 'Устал', tone: 'ok' };
  if (c >= 20) return { label: 'Труповат', tone: 'bad' };
  return { label: 'Мёртвый', tone: 'dead' };
}

/** множитель спроса: сезон + время суток + погода + популярность + репутация */
export function demandOf(state: EcoCtx, m: DeviceModel): number {
  const season = SEASON_DEMAND[Math.floor((state.day - 1) / SEASON_LENGTH) % 4][m.class];
  const slot = SLOT_CONFIG[state.slot]?.price ?? 1;
  const weather = WEATHER_INFO[state.weather as keyof typeof WEATHER_INFO]?.price ?? 1;
  const repPull = 0.85 + (state.rep / 100) * 0.35;
  return season * slot * weather * (0.55 + m.popularity * 0.75) * repPull;
}

/** справедливая цена за устройство прямо сейчас */
export function fairPrice(d: Device, state: EcoCtx): number {
  const m = model(d.modelId);
  const c = conditionOf(d) / 100;
  const condFactor = 0.1 + 0.98 * Math.pow(c, 1.55);
  const fake = d.authentic ? 1 : 0.52;
  const rare = RARITY_MULT[m.rarity];
  const demand = demandOf(state, m);
  const showcase = state.bench.includes('showcase') && (m.rarity === 'rare' || m.rarity === 'epic' || m.rarity === 'legend') ? 1.12 : 1;
  const frank = d.frankenstein ? 0.93 : 1;
  const value = m.basePrice * rare * condFactor * demand * fake * showcase * frank;
  return Math.max(2, round(value, 1));
}

/** сколько реально просят/дадут с учётом канала */
export function channelPrice(base: number, channelPriceMult: number, rep: number): number {
  return Math.max(2, round(base * channelPriceMult * (0.94 + (rep / 100) * 0.14), 1));
}

/** цена лота у продавца с учётом честности (врёт = просит больше за то же самое) */
export function lotAsk(m: DeviceModel, d: Device, honesty: number, bias: number, state: EcoCtx): number {
  const fair = fairPrice(d, state);
  const lie = 1 + (1 - honesty) * 0.42;
  return Math.max(3, round(fair * lie * (0.92 + bias * 0.16) * 1.18, 1));
}

/** оценка стоимости запчастей для ремонта */
export function repairEstimate(d: Device): number {
  return d.faults.reduce((sum, id) => {
    const f = FAULT_BY_ID[id];
    if (!f) return sum;
    return sum + ({ wipe: 2, coil: 6, battery: 9, board: 4, fill: 7, case: 8, test: 0 } as Record<string, number>)[f.fix];
  }, 0);
}

export function margin(cost: number, price: number): { abs: number; pct: number } {
  const abs = price - cost;
  return { abs, pct: cost > 0 ? (abs / cost) * 100 : 100 };
}

export const money = (v: number) => `${Math.round(v)} Br`;
export const signed = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v))} Br`;

/** риск того, что покупатель найдёт подвох при сделке */
export function riskOfComplaint(d: Device, claim: 'honest' | 'as-is' | 'perfect', picky: number, rep: number): number {
  const hidden = d.faults.filter((f) => !d.known.includes(f)).length;
  const cond = conditionOf(d);
  const hiddenPenalty = hidden * 0.16 + (100 - cond) / 320;
  const claimMod = claim === 'perfect' ? 1.75 : claim === 'as-is' ? 1.1 : 0.5;
  const repShield = 1 - (rep / 100) * 0.25;
  return clamp(pickiness(picky) * hiddenPenalty * claimMod * repShield, 0, 0.92) / 100;
}

const pickiness = (p: number) => 28 + p * 62;

/** репутационная отдача за честную продажу */
export function repGain(cond: number, claim: 'honest' | 'as-is' | 'perfect', fair: number, price: number): number {
  const over = price / Math.max(1, fair);
  let gain = 0.6 + cond / 55;
  if (claim === 'honest') gain += 0.9;
  if (claim === 'perfect' && over > 1.25) gain -= 1.4;
  return Math.max(-4, Math.round(gain * 10) / 10);
}
