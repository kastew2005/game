import { clamp } from './rng';
import type { GameState } from './types';

/* ============================================================
   РЕПУТАЦИЯ: слои влияния на спрос, оферты и риск конфликтов.
   ============================================================ */

export interface RepTier {
  label: string;
  icon: string;
  price: number;
  buyers: number;
  shield: number;
  color: string;
}

const TIERS: RepTier[] = [
  { label: 'Никто с района', icon: '🌫️', price: 0.86, buyers: 0.6, shield: 0, color: '#8b94a8' },
  { label: 'Пару раз брали', icon: '🚶', price: 0.96, buyers: 0.9, shield: 0.05, color: '#9fb4d6' },
  { label: 'Свой человек', icon: '🤝', price: 1.05, buyers: 1.2, shield: 0.12, color: '#5fd0a8' },
  { label: 'Мастер с улицы', icon: '🛠️', price: 1.14, buyers: 1.45, shield: 0.2, color: '#4cc2ff' },
  { label: 'Легенда панелек', icon: '👑', price: 1.26, buyers: 1.75, shield: 0.3, color: '#ffb347' },
];

export const repTier = (rep: number): RepTier => TIERS[clamp(Math.floor(rep / 20), 0, TIERS.length - 1)];

/** прибавка репутации с «пружинкой» к центру, чтобы не улетало в максимум за день */
export function applyRep(state: GameState, delta: number): number {
  const pull = (50 - state.rep) * 0.008;
  const charmBonus = delta > 0 ? 1 + state.skills.charm * 0.06 : 1;
  return clamp(Math.round((state.rep + delta * charmBonus + pull) * 10) / 10, 0, 100);
}

/** что происходит, когда покупатель пришёл с браком назад */
export function returnConsequences(reputation: number): { rep: number; money: number; text: string }[] {
  const tier = repTier(reputation);
  const shield = tier.shield;
  return [
    { rep: -(4 + Math.round((1 - shield) * 6)), money: 0, text: 'Вернул деньги, остался при своём мнении.' },
    { rep: -(2 + Math.round((1 - shield) * 3)), money: -10, text: 'Помирились за «ремонт за спасибо».' },
    { rep: -(9 + Math.round((1 - shield) * 8)), money: -25, text: 'Конфликт. Тебя «развели» на сдачу и нервы.' },
  ];
}

/** репутация медленно остывает, если ничего не делаешь хорошо */
export const repDecay = (rep: number) => (rep > 55 ? -0.4 : 0);
