import type { GameState } from './types';

/* ============================================================
   РАНГИ: общий знаменатель прогресса (капитал + репутация).
   ============================================================ */

export interface Rank {
  name: string;
  icon: string;
  money: number;
  rep: number;
  blurb: string;
}

export const RANKS: Rank[] = [
  { name: 'Шпанёнок', icon: '🐣', money: 0, rep: 0, blurb: 'Карманы пусты, зато руки есть.' },
  { name: 'Пацан с лавки', icon: '🚬', money: 80, rep: 18, blurb: 'Тебя уже знают и иногда ждут.' },
  { name: 'Мастер-перекуп', icon: '🔧', money: 250, rep: 38, blurb: 'Народ говорит: «сходи к нему, он оживит».' },
  { name: 'Хозяин гаражей', icon: '🏴', money: 700, rep: 58, blurb: 'Оптовик откладывает тебе короб первым.' },
  { name: 'Легенда панелек', icon: '👑', money: 1500, rep: 78, blurb: 'Твой ценник обсуждают, но берут.' },
];

export function rankOf(state: Pick<GameState, 'money' | 'rep'>): number {
  let r = 0;
  RANKS.forEach((rank, i) => {
    if (state.money >= rank.money && state.rep >= rank.rep) r = i;
  });
  return r;
}

export const nextRank = (i: number): Rank | null => RANKS[i + 1] ?? null;
