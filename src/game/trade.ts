import { fairPrice } from './economy';
import { clamp, rand } from './rng';
import type { Lot, GameState, Offer } from './types';
import type { Rng } from './rng';

/* ============================================================
   ТОРГ. Продавец имеет «дно», игрок — навык торга и обаяние.
   ============================================================ */

const TEMPER: Record<string, { floor: number; concession: number; aggression: number }> = {
  спокойный: { floor: 0.82, concession: 0.16, aggression: 0.2 },
  торгуется: { floor: 0.74, concession: 0.12, aggression: 0.45 },
  наглый: { floor: 0.92, concession: 0.06, aggression: 0.8 },
  спешит: { floor: 0.62, concession: 0.22, aggression: 0.15 },
};

/** минимальная цена, за которую продавец реально отдаст */
export function sellerFloor(lot: Lot, state: GameState): number {
  const t = TEMPER[lot.seller.temper] ?? TEMPER['спокойный'];
  const fair = fairPrice(lot.device, state);
  return Math.max(2, Math.round(fair * t.floor * (1 - state.skills.trade * 0.012)));
}

export interface HaggleResult {
  accepted: boolean;
  walkAway: boolean;
  counter: number;
  mood: number;
  text: string;
}

/** один раунд торга: игрок предлагает offer */
export function haggle(lot: Lot, state: GameState, offer: number, rng: Rng): HaggleResult {
  const t = TEMPER[lot.seller.temper] ?? TEMPER['спокойный'];
  const floor = sellerFloor(lot, state);
  const charm = state.skills.charm * 0.02 + state.rep / 900;
  const gap = (offer - floor) / Math.max(1, floor);

  if (offer >= lot.ask * 0.995) {
    return { accepted: true, walkAway: false, counter: Math.round(offer), mood: 1, text: 'Бери, не торгуясь.' };
  }
  if (gap >= -0.02 + 0.05 * charm * 10) {
    return {
      accepted: true,
      walkAway: false,
      counter: Math.round(offer),
      mood: 0.7,
      text: pick(rng, ['Ну ладно, уговорил.', 'По-братски, бери.', 'Только не говори, что дёшево отдал.']),
    };
  }
  if (offer < floor * 0.55) {
    return {
      accepted: false,
      walkAway: chance01(rng) < t.aggression,
      counter: Math.round(lot.ask * rand(rng, 0.9, 1)),
      mood: -0.6,
      text: pick(rng, ['Ты там в своём уме?', 'За такие деньги сам ищи.', 'Спасибо, следующий.']),
    };
  }

  const counter = Math.round(Math.max(floor, offer + (lot.ask - offer) * (t.concession + charm)));
  return {
    accepted: false,
    walkAway: false,
    counter: clamp(counter, Math.round(floor), Math.round(lot.ask)),
    mood: -0.15,
    text: pick(rng, [
      `${counter} и ни копейкой меньше.`,
      'Давай так: ' + counter + ', и я ещё в пакетик положу.',
      'Ты меня не ломай, ' + counter + '.',
    ]),
  };
}

const chance01 = (rng: Rng) => rng();
const pick = <T,>(rng: Rng, arr: T[]): T => arr[Math.floor(rng() * arr.length)];

/** покупатель скидывает оферт на выставленный лот */
export function buyerOffer(
  state: GameState,
  price: number,
  fair: number,
  picky: number,
  channelSpeed: number,
  rng: Rng,
): Offer | null {
  const discount = rand(rng, 0.55, 0.98) - state.skills.trade * 0.02 + picky * 0.06;
  const base = Math.max(fair * rand(rng, 0.72, 1.05), price * discount);
  const money = Math.round(clamp(base, Math.max(2, fair * 0.4), price * 1.08));
  if (rng() > channelSpeed) return null;
  return {
    buyerId: `o${Math.floor(rng() * 1e6)}`,
    name: pick(rng, ['Дима', 'Аноним', 'Серёга', 'Настя', 'Игорь', 'Тимур', 'Лёха']),
    avatar: pick(rng, ['🙂', '😎', '🤨', '😏', '🧢', '👀']),
    money,
    bluff: money > price * 0.95 && rng() < 0.25,
  };
}
