/* PЕРЕКУП · service worker
 * Ручной SW без Workbox: нулевые зависимости, работает и в dev, и в проде, и из подпапки.
 * Стратегии:
 *   • навигация  → network-first с фолбэком на кэшированный shell (офлайн запуск)
 *   • ассеты     → stale-while-revalidate (мгновенно офлайн, обновляются в фоне)
 *   • остальное  → сеть, кэш только для однодоменных GET
 */
const VERSION = 'perekup-v1';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const SHELL_URLS = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // последовательно: в dev-режиме часть ресурсов может быть ещё недоступна
      for (const url of SHELL_URLS) {
        try {
          await cache.add(new Request(url, { cache: 'reload' }));
        } catch (err) {
          console.warn('[sw] shell miss', url, err);
        }
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

const isAsset = (url) => /\.(?:js|mjs|css|png|jpg|jpeg|webp|svg|woff2?|json|webmanifest|html?)(?:\?|$)/i.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1. Навигация: сеть, при offline — кэш, при полном offline — сохранённый shell
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(SHELL_CACHE);
          cache.put('./index.html', fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          const cached =
            (await caches.match(req)) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./'));
          return (
            cached ||
            new Response('<h1>Офлайн</h1><p>Открой игру один раз в сети, чтобы играть без интернета.</p>', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          );
        }
      })()
    );
    return;
  }

  // 2. Ассеты: stale-while-revalidate
  if (isAsset(url) || url.pathname.endsWith('/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const cached = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok && res.type !== 'opaque') cache.put(req, res.clone()).catch(() => {});
            return res;
          })
          .catch(() => null);
        return cached || (await network) || Response.error();
      })()
    );
    return;
  }

  event.respondWith(fetch(req).catch(() => Response.error()));
});

// Управление из приложения: проверка обновлений и статистика кэша
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'PING') event.source?.postMessage({ type: 'PONG', version: VERSION });
  if (data.type === 'CACHE_INFO') {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        let count = 0;
        for (const k of keys.filter((k) => k.startsWith(VERSION))) {
          const c = await caches.open(k);
          count += (await c.keys()).length;
        }
        event.source?.postMessage({ type: 'CACHE_INFO', count, keys: keys.filter((k) => k.startsWith(VERSION)) });
      })()
    );
  }
  if (data.type === 'PURGE_CACHE') {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
        event.source?.postMessage({ type: 'PURGED' });
      })()
    );
  }
});
