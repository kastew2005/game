import { create } from 'zustand';
import { field, type BurstKind } from '../fx/particles';
import type { Tab } from './layout';

/* ============================================================
   UI-STORE. Всё, что живёт «поверх игры»: тосты, всплывающие
   дельты, тряска экрана, вспышки, частицы, активный таб.
   ============================================================ */

export type Tone = 'good' | 'bad' | 'info' | 'gold';

export interface Toast {
  id: string;
  icon: string;
  title: string;
  text: string;
  tone: Tone;
}

export interface Delta {
  id: string;
  kind: 'money' | 'rep';
  value: number;
}

interface UiState {
  tab: Tab;
  toasts: Toast[];
  deltas: Delta[];
  shake: { id: number; power: number };
  flash: { id: number; color: string };
  inspectUid: string | null;
  benchUid: string | null;
  sellUid: string | null;
  eventOpen: boolean;
  nightAsk: boolean;
  pointer: { x: number; y: number };
  reducedMotion: boolean;
  rain: number;
  setTab: (t: Tab) => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  dropToast: (id: string) => void;
  delta: (kind: Delta['kind'], value: number) => void;
  dropDelta: (id: string) => void;
  shakeScreen: (power: number) => void;
  setFlash: (color: string) => void;
  burst: (kind: BurstKind, count?: number, at?: 'pointer' | 'center' | 'top' | 'bottom') => void;
  celebration: { title: string; text: string; reward?: string } | null;
  celebrate: (c: { title: string; text: string; reward?: string }) => void;
  clearCelebration: () => void;
  setInspect: (uid: string | null) => void;
  setBench: (uid: string | null) => void;
  setSell: (uid: string | null) => void;
  setEventOpen: (v: boolean) => void;
  setNightAsk: (v: boolean) => void;
  setRain: (amount: number) => void;
  setReducedMotion: (v: boolean) => void;
}

let seq = 0;
const nextId = (p: string) => `${p}${seq++}`;

export const useUi = create<UiState>((set, get) => ({
  tab: 'city',
  toasts: [],
  deltas: [],
  shake: { id: 0, power: 0 },
  flash: { id: 0, color: 'transparent' },
  inspectUid: null,
  benchUid: null,
  sellUid: null,
  eventOpen: false,
  nightAsk: false,
  pointer: { x: 0.5 * (typeof window !== 'undefined' ? window.innerWidth : 400), y: 0.45 * (typeof window !== 'undefined' ? window.innerHeight : 800) },
  reducedMotion: typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false,
  rain: 0,

  setTab: (t) => set({ tab: t }),

  toast: (t) => {
    const id = nextId('t');
    set((s) => ({ toasts: [...s.toasts, { ...t, id }].slice(-4) }));
    setTimeout(() => get().dropToast(id), 3600);
  },
  dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),

  delta: (kind, value) => {
    const id = nextId('d');
    set((s) => ({ deltas: [...s.deltas, { id, kind, value }].slice(-6) }));
    setTimeout(() => get().dropDelta(id), 1500);
  },
  dropDelta: (id) => set((s) => ({ deltas: s.deltas.filter((x) => x.id !== id) })),

  shakeScreen: (power) => set((s) => ({ shake: { id: s.shake.id + 1, power } })),
  setFlash: (color) => set((s) => ({ flash: { id: s.flash.id + 1, color } })),

  burst: (kind, count = 16, at = 'pointer') => {
    if (get().reducedMotion) return;
    const { pointer } = get();
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pos =
      at === 'center'
        ? { x: w / 2, y: h * 0.45 }
        : at === 'top'
          ? { x: w / 2, y: h * 0.12 }
          : at === 'bottom'
            ? { x: w / 2, y: h * 0.8 }
            : { x: pointer.x, y: pointer.y };
    field.spawn(kind, pos.x, pos.y, count);
  },

  celebration: null,
  celebrate: (c) => set({ celebration: c }),
  clearCelebration: () => set({ celebration: null }),
  setInspect: (uid) => set({ inspectUid: uid }),
  setBench: (uid) => set({ benchUid: uid }),
  setSell: (uid) => set({ sellUid: uid }),
  setEventOpen: (v) => set({ eventOpen: v }),
  setNightAsk: (v) => set({ nightAsk: v }),
  setRain: (amount) => {
    set({ rain: amount });
    field.setRain(amount);
  },
  setReducedMotion: (v) => {
    set({ reducedMotion: v });
    field.setQuality(v ? 0 : 1);
  },
}));

/** шорткаты, которые использует игровой стор */
export const ui = {
  toast: (t: Omit<Toast, 'id'>) => useUi.getState().toast(t),
  delta: (kind: Delta['kind'], value: number) => useUi.getState().delta(kind, value),
  shake: (power: number) => useUi.getState().shakeScreen(power),
  flash: (color: string) => useUi.getState().setFlash(color),
  burst: (kind: BurstKind, count = 16) => useUi.getState().burst(kind, count, 'top'),
  celebrate: (c: { title: string; text: string; reward?: string }) => useUi.getState().celebrate(c),
};

if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (e) => useUi.setState({ pointer: { x: e.clientX, y: e.clientY } }), { passive: true });
  window.addEventListener('pointerdown', (e) => useUi.setState({ pointer: { x: e.clientX, y: e.clientY } }), { passive: true });
}
