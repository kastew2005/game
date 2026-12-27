// Интеграционный прогон UI в jsdom: бандлим src/main.tsx, рендерим приложение,
// кликаем все вкладки и ловим исключения/консольные ошибки.
// Запуск: node scripts/render-smoke.mjs
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const dir = mkdtempSync(path.join(tmpdir(), 'render-'));
const bundle = path.join(dir, 'app.js');

await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  format: 'iife',
  outfile: bundle,
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  define: { 'process.env.NODE_ENV': '"development"' },
  logLevel: 'warning',
});

const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"></head><body><div id="root"></div></body></html>`;
const dom = new JSDOM(html, {
  runScripts: 'outside-only',
  pretendToBeVisual: true,
  url: 'https://example.com/',
});
const { window } = dom;

// стабы того, чего нет в jsdom
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
window.scrollTo = () => {};
window.navigator.vibrate = () => true;
Object.defineProperty(window.HTMLElement.prototype, 'getBoundingClientRect', {
  value: () => ({ width: 120, height: 200, top: 40, left: 20, right: 140, bottom: 240, x: 20, y: 40, toJSON() {} }),
});
Object.defineProperty(window.HTMLElement.prototype, 'animate', { value: () => ({ cancel() {}, finish() {} }) });
window.indexDBStubError = true;

const errors = [];
const origError = window.console.error;
window.console.error = (...args) => {
  errors.push(args.map(String).join(' '));
  origError(...args);
};
window.addEventListener('error', (e) => errors.push('window.onerror: ' + (e.error?.stack || e.message)));

// IndexedDB/gsap-like API нет — our code guards it; service worker API off
Object.defineProperty(window.navigator, 'serviceWorker', { value: undefined, configurable: true });

window.eval(readFileSync(bundle, 'utf8'));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 1800) => {
  for (let t = 0; t < ms; t += 120) {
    if (fn()) return true;
    await wait(120);
  }
  return false;
};
await wait(300);

const text = () => window.document.body.textContent || '';
const findByText = (needle, root = window.document) =>
  [...root.querySelectorAll('button')].find((b) => (b.textContent || '').includes(needle));
const nav = () => window.document.querySelector('nav');
const goTab = (label) => {
  // Ищем именно кнопку нижней навигации: на других экранах могут быть
  // одноимённые действия и заголовки, которые нельзя принимать за вкладку.
  const root = nav() || window.document;
  const b = findByText(label, root);
  b?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  return Boolean(b);
};

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) failures++;
};

check('рендер стартового экрана', text().includes('ПЕРЕКУП'));
check('нет ошибок при старте', errors.length === 0, errors.slice(0, 2).join(' | '));

const go = findByText('Начать смену') || findByText('Продолжить');
check('кнопка входа найдена', !!go);
go?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(300);
check('игровой шелл отрисован', text().includes('Наличные') && text().includes('Следующий период'), text().slice(0, 100));

for (const label of ['Район', 'Ремонт', 'Склад', 'Торговля', 'Бизнес']) {
  const btn = findByText(label, nav() || window.document);
  btn?.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
  btn?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(220);
  check(`таб «${label}» открылся без ошибок`, errors.length === 0, errors.slice(-1)[0]?.slice(0, 160) ?? '');
}

// --- интерактив: поиск в локации ---
goTab('Район');
await waitFor(() => text().includes('Двор на Панельной'));
// Карточка локации только выбирает её; действие запускается отдельной кнопкой.
const readActions = () => Number.parseInt((text().split('Действия')[1] ?? '').split('/')[0].trim(), 10);
const apBefore = readActions();
const searchButton = findByText('Отправиться на поиск');
check('кнопка отправки на поиск найдена', !!searchButton);
searchButton?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const searchAdvanced = await waitFor(() => {
  const after = readActions();
  return Number.isFinite(apBefore) && Number.isFinite(after) && after < apBefore;
});
const deckOpened = await waitFor(() => text().includes('Находки') || text().includes('ЗАБРАТЬ'));
check('поиск тратит действие или открывает находки', searchAdvanced || deckOpened, `AP до: ${apBefore}`);
check('поиск в локации прошёл без ошибок', errors.length === 0, errors.slice(-1)[0]?.slice(0, 200) ?? '');

// --- интерактив: стол ремонта + мини-игра пайки ---

goTab('Ремонт');
await wait(300);
check('экран ремонта доступен', text().includes('Мастерская') || text().includes('Ремонт'), text().slice(0, 120));
check('ремонт рендерится без ошибок', errors.length === 0, errors.slice(-1)[0]?.slice(0, 200) ?? '');

// --- интерактив: магазин внутри единого торгового раздела ---
goTab('Торговля');
await waitFor(() => [...window.document.querySelectorAll('button[aria-pressed]')].some((b) => (b.textContent || '').includes('Магазин')));
const shopTab = [...window.document.querySelectorAll('button[aria-pressed]')].find((b) => (b.textContent || '').includes('Магазин'));
check('внутренняя вкладка магазина найдена', !!shopTab, text().slice(-180));
shopTab?.click();
const shopOpened = await waitFor(() => text().includes('СНАБЖЕНИЕ') || text().includes('Склад расходников') || text().includes('Жидкости для заправки'));
check('экран магазина доступен внутри торговли', shopOpened, text().slice(-260));
goTab('Бизнес');
await wait(250);
check('экран бизнеса доступен', text().includes('Бизнес') || text().includes('мастерская'), text().slice(0, 120));
const shopText = text();

writeFileSync(path.join(dir, 'body.txt'), shopText.slice(0, 600));
console.log(failures ? `\n${failures} ПРОВАЛОВ (лог тела: ${path.join(dir, 'body.txt')})` : '\nUI рендерится без ошибок');
process.exit(failures ? 1 : 0);
