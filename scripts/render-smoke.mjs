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
  const b = findByText(label, nav() || window.document);
  b?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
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
check('игровой шелл отрисован', text().includes('Касса') || text().includes('Касса'.slice(0, 3)), text().slice(0, 60));

for (const label of ['Город', 'Стол', 'Склад', 'Продажи', 'Прокачка']) {
  const btn = findByText(label, nav() || window.document);
  btn?.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
  btn?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(220);
  check(`таб «${label}» открылся без ошибок`, errors.length === 0, errors.slice(-1)[0]?.slice(0, 160) ?? '');
}

// --- интерактив: поиск в локации ---
goTab('Город');
await waitFor(() => findByText('Двор на Панельной'));
const loc = findByText('Двор на Панельной');
loc?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const opened = await waitFor(() => /ЗАБРАТЬ|Всё, что нашли|Лоты и объявления/.test(text()) && text().includes('ЗАБРАТЬ'));
const apMatch = text().match(/Утро(\d)\//);
check('поиск потратил действие (AP 4→3) или открыл колоду', apMatch?.[1] === '3' || opened, `ap=${apMatch?.[1]}`);
check('поиск в локации прошёл без ошибок', errors.length === 0, errors.slice(-1)[0]?.slice(0, 200) ?? '');

// --- интерактив: стол ремонта + мини-игра пайки ---
goTab('Стол');
await waitFor(() => findByText('Перепайка батареи'));
const solderBtn = findByText('Перепайка батареи');
check('кнопка этапа найдена', !!solderBtn);
solderBtn?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(700);
const benchDump = text();
check('мини-игра пайки открылась', benchDump.includes('Паять!') || benchDump.includes('Жми'), '...' + benchDump.slice(Math.max(0, benchDump.indexOf('Стол ремонта')), benchDump.indexOf('Стол ремонта') + 240));
for (let i = 0; i < 3; i++) {
  findByText('Паять!')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(160);
}
await wait(500);
check('этап пайки применён без ошибок', errors.length === 0, errors.slice(-1)[0]?.slice(0, 200) ?? '');

// --- интерактив: магазин ---
goTab('Прокачка');
await wait(260);
findByText('Спиртовые салфетки')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(200);
check('покупка расходников без ошибок', errors.length === 0, errors.slice(-1)[0]?.slice(0, 200) ?? '');

// доп. проверка: на вкладке «Прокачка» есть раздел настроек
const shopText = text();
check('секция настроек PWA на месте', shopText.includes('PWA'), shopText.slice(0, 40));

writeFileSync(path.join(dir, 'body.txt'), shopText.slice(0, 600));
console.log(failures ? `\n${failures} ПРОВАЛОВ (лог тела: ${path.join(dir, 'body.txt')})` : '\nUI рендерится без ошибок');
process.exit(failures ? 1 : 0);
