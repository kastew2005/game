/* ============================================================
   ТАКТИЛЬНОСТЬ. navigator.vibrate с безопасным фолбэком:
   на iOS вибрации нет — возвращаем false, и UI добавляет
   визуальный «пульс», чтобы отклик всё равно ощущался.
   ============================================================ */

export type HapticKind = 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'tick';

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 8,
  medium: 16,
  heavy: 30,
  success: [10, 40, 18],
  error: [26, 50, 26, 50, 40],
  tick: 4,
};

let enabled = true;
let supported: boolean | null = null;

export const hapticSupported = () => {
  if (supported === null) supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  return supported;
};

export function setHaptics(v: boolean) {
  enabled = v;
}

/** @returns true, если вибрация реально сработала */
export function haptic(kind: HapticKind = 'light'): boolean {
  if (!enabled) return false;
  if (!hapticSupported()) return false;
  try {
    return navigator.vibrate(PATTERNS[kind]);
  } catch {
    return false;
  }
}

/** «мягкий» отклик: вибрация + короткий клик, если вибрации нет */
export function feedback(kind: HapticKind = 'light') {
  const ok = haptic(kind);
  return ok;
}
