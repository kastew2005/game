import type { GameState } from './types';

/* ============================================================
   СОХРАНЕНИЯ. Быстрый слот в localStorage + надёжный в IndexedDB,
   плюс экспорт/импорт base64 для переноса между устройствами.
   ============================================================ */

export const SAVE_KEY = 'perekup:save:v1';
export const SETTINGS_KEY = 'perekup:settings:v1';
const DB_NAME = 'perekup';
const STORE = 'saves';
const ROW = 'main';
export const STATE_VERSION = 1;

const hasIDB = typeof indexedDB !== 'undefined';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut(value: unknown): Promise<void> {
  if (!hasIDB) return;
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, ROW);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    console.warn('[save] idb write failed', err);
  }
}

export async function idbGet<T>(): Promise<T | null> {
  if (!hasIDB) return null;
  try {
    const db = await openDB();
    const value = await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(ROW);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return value;
  } catch (err) {
    console.warn('[save] idb read failed', err);
    return null;
  }
}

/** запись: localStorage синхронно (не потеряется при резком закрытии), IndexedDB — перезапписью */
export function persist(state: GameState): void {
  try {
    const payload = JSON.stringify(state);
    localStorage.setItem(SAVE_KEY, payload);
    void idbPut(payload);
  } catch (err) {
    console.warn('[save] persist failed', err);
  }
}

/** загрузка: сначала IDB (больше лимит), фолбэк на localStorage */
export async function loadState(): Promise<GameState | null> {
  const fromIDB = await idbGet<string>();
  const raw = fromIDB ?? localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  const parsed = decode<GameState>(raw);
  return parsed && parsed.version === STATE_VERSION ? parsed : null;
}

export function decode<T = GameState>(raw: string): T | null {
  try {
    const obj = JSON.parse(raw) as T;
    return obj && typeof obj === 'object' ? obj : null;
  } catch {
    return null;
  }
}

/* ---------- экспорт / импорт ---------- */

export function exportSave(state: GameState): string {
  const json = JSON.stringify({ v: STATE_VERSION, t: Date.now(), s: state });
  // b64 через encodeURIComponent — чтобы кириллица в текстах не ломалась
  return btoa(String.fromCharCode(...new TextEncoder().encode(json)));
}

export function importSave(code: string): GameState | null {
  try {
    const bytes = Uint8Array.from(atob(code.trim().replace(/\s+/g, '')), (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as { v?: number; s?: GameState };
    const state = parsed?.v === STATE_VERSION ? parsed.s : (parsed as GameState);
    if (!state || typeof state !== 'object' || !('money' in state) || !Array.isArray((state as GameState).inventory)) return null;
    return state as GameState;
  } catch {
    return null;
  }
}

export function wipeSave(): void {
  localStorage.removeItem(SAVE_KEY);
  if (hasIDB) {
    openDB()
      .then((db) =>
        new Promise<void>((resolve) => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).delete(ROW);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => resolve();
        }),
      )
      .catch(() => {});
  }
}
