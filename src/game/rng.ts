/* Детерминированный ГПСЧ (mulberry32) + утилиты.
   Сид живёт в сейве, чтобы «день» можно было пересчитать при необходимости. */

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const makeRng = (seed = Date.now() & 0xffffffff): Rng => mulberry32(seed);

export const rand = (rng: Rng, min: number, max: number) => min + rng() * (max - min);
export const randInt = (rng: Rng, min: number, max: number) => Math.floor(rand(rng, min, max + 1));
export const chance = (rng: Rng, p: number) => rng() < p;
export function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}
export function pickMany<T>(rng: Rng, arr: readonly T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  return out;
}
/** взвешенный выбор */
export function weighted<T>(rng: Rng, items: readonly T[], weight: (item: T) => number): T {
  const total = items.reduce((s, it) => s + Math.max(0.0001, weight(it)), 0);
  let r = rng() * total;
  for (const it of items) {
    r -= Math.max(0.0001, weight(it));
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}
export const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));
export const round = (v: number, step = 1) => Math.round(v / step) * step;
/** гаусс вокруг центра */
export const gauss = (rng: Rng, center: number, spread: number) =>
  center + (rng() + rng() + rng() - 1.5) * spread;

let uidCounter = 0;
export const uid = (prefix = 'u') =>
  `${prefix}-${Date.now().toString(36).slice(-4)}${(uidCounter++).toString(36)}${Math.floor(Math.random() * 1296)
    .toString(36)
    .padStart(2, '0')}`;

export const serial = (rng: Rng) =>
  `SN-${randInt(rng, 1000, 9999)}${String.fromCharCode(65 + randInt(rng, 0, 25))}`;
