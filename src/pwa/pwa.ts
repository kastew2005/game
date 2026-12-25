import { create } from 'zustand';
import { useEffect, useState } from 'react';

/* ============================================================
   PWA: регистрация service worker, баннер установки, статус сети,
   проверка офлайн-кэша. Работает и в dev, и в проде, и из подпапки.
   ============================================================ */

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BIPEvent | null = null;

export function swSupported() {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

export function isStandalone() {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true)
  );
}

export function isIOS() {
  return typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/** мини-стор состояния PWA — отдельно от игрового, чтобы не дёргать автосейв */
export const usePwaState = create<{
  ready: boolean;
  online: boolean;
  installable: boolean;
  installed: boolean;
  update: boolean;
  cached: number | null;
  setReady: (v: boolean) => void;
  setUpdate: (v: boolean) => void;
  setOnline: (v: boolean) => void;
  setCached: (v: number | null) => void;
  refresh: () => void;
}>((set) => ({
  ready: false,
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  installable: false,
  installed: isStandalone(),
  update: false,
  cached: null,
  setReady: (v) => set({ ready: v }),
  setUpdate: (v) => set({ update: v }),
  setOnline: (v) => set({ online: v }),
  setCached: (v) => set({ cached: v }),
  refresh: () => set({ installable: !!deferred, installed: isStandalone() }),
}));

/** регистрация SW: относительный путь → работает из подпапки (GitHub Pages) */
export async function registerSW(): Promise<'ready' | 'unsupported'> {
  if (!swSupported() || !navigator.serviceWorker) return 'unsupported';
  try {
    const url = new URL('sw.js', document.baseURI).href;
    const scope = new URL('./', document.baseURI).pathname;
    const reg = await navigator.serviceWorker.register(url, { scope });

    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      installing?.addEventListener('statechange', () => {
        // установлен новый SW, а страница уже была под контролем старого → есть обновление
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          usePwaState.getState().setUpdate(true);
        }
      });
    });

    await navigator.serviceWorker.ready;
    usePwaState.getState().setReady(true);

    navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
      if (e.data?.type === 'CACHE_INFO') usePwaState.getState().setCached(e.data.count);
    });

    // после смены версии SW — обновляем счётчик кэша
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      usePwaState.getState().setReady(true);
      navigator.serviceWorker.controller?.postMessage({ type: 'CACHE_INFO' });
    });

    navigator.serviceWorker.controller?.postMessage({ type: 'CACHE_INFO' });
    return 'ready';
  } catch (err) {
    console.warn('[pwa] service worker registration failed', err);
    return 'unsupported';
  }
}

export async function applyUpdate() {
  const reg = await navigator.serviceWorker.getRegistration();
  reg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
  setTimeout(() => window.location.reload(), 120);
}

/** @returns 'available' — показали системный диалог, 'ios' — нужен мануал, 'unavailable' */
export function askInstall(): 'available' | 'ios' | 'unavailable' {
  if (deferred) {
    void deferred.prompt();
    void deferred.userChoice.then(() => {
      deferred = null;
      usePwaState.getState().refresh();
    });
    return 'available';
  }
  return isIOS() && !isStandalone() ? 'ios' : 'unavailable';
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BIPEvent;
    usePwaState.getState().refresh();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    usePwaState.getState().refresh();
  });
  window.addEventListener('online', () => {
    usePwaState.getState().setOnline(true);
    usePwaState.getState().refresh();
  });
  window.addEventListener('offline', () => usePwaState.getState().setOnline(false));
  window.addEventListener('focus', () => usePwaState.getState().refresh());
}

export function usePwa() {
  const ready = usePwaState((s) => s.ready);
  const [cached, setCached] = useState<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const handler = (e: MessageEvent) => {
      if (e.data?.type === 'CACHE_INFO') {
        setCached(e.data.count);
        usePwaState.getState().setCached(e.data.count);
      }
    };
    navigator.serviceWorker?.addEventListener('message', handler);
    navigator.serviceWorker.controller?.postMessage({ type: 'CACHE_INFO' });
    return () => navigator.serviceWorker?.removeEventListener('message', handler);
  }, [ready]);
  const state = usePwaState();
  return { ...state, cached: cached ?? state.cached };
}
