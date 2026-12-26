// Проверка РЕАЛЬНОГО продакшен-бандла: vite build → dist/index.html + assets прогоняются в jsdom.
// Ловит те самые «белый экран», которые не видны в dev-режиме (битые пути, base, кэш, упавший модуль).
// Запуск: node scripts/dist-smoke.mjs   (или в составе npm test)
import { build as viteBuild } from 'vite';
import { build as esbuild } from 'esbuild';
import { readFileSync, readdirSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const dir = mkdtempSync(path.join(tmpdir(), 'dist-smoke-'));
let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) failures++;
};

// 1. сборка
await viteBuild({ logLevel: 'error' });
const html = readFileSync('dist/index.html', 'utf8');
const entry = readdirSync('dist/assets').find((f) => /^index-.*\.js$/.test(f));
const cssFile = readdirSync('dist/assets').find((f) => f.endsWith('.css'));

check('dist/index.html собран', html.includes('<div id="root"'));
check('есть JS-чанк приложения', !!entry, entry ?? '');
check('есть CSS', !!cssFile, cssFile ?? '');
// все ссылки относительные → работает и в подпапке /game/
check(
  'ресурсы по относительным путям (base: "./")',
  !/["'](\/assets|\/src|http:\/\/localhost)/.test(html),
  (html.match(/(?:src|href)="\.\/assets\/[^"]+"/g) ?? []).length + ' ссылок',
);
check('манифест PWA подключён', html.includes('manifest.webmanifest'));
check('бэкпэйдж от белого экрана на месте', html.includes('boot-error'));

// 2. ESM-чанки → один IIFE, который умеет исполнять jsdom
const bundle = path.join(dir, 'app.iife.js');
await esbuild({
  entryPoints: [path.join('dist/assets', entry)],
  bundle: true,
  format: 'iife',
  outfile: bundle,
  logLevel: 'error',
});

const dom = new JSDOM(html.replace(/<script[^>]*><\/script>/g, ''), {
  runScripts: 'outside-only',
  pretendToBeVisual: true,
  url: 'https://kastew2005.github.io/game/',
});
const { window } = dom;
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.fetch = () => new Promise(() => {});
window.matchMedia ??= (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
window.scrollTo = () => {};
Object.defineProperty(window.HTMLElement.prototype, 'getBoundingClientRect', {
  value: () => ({ width: 120, height: 200, top: 40, left: 20, right: 140, bottom: 240, x: 20, y: 40, toJSON() {} }),
});
Object.defineProperty(window.HTMLElement.prototype, 'animate', { value: () => ({ cancel() {}, finish() {} }) });

const errors = [];
window.console.error = (...a) => errors.push(a.map(String).join(' '));
window.addEventListener('error', (e) => errors.push('onerror: ' + (e.error?.message || e.message)));

window.eval(readFileSync(bundle, 'utf8'));
await new Promise((r) => setTimeout(r, 900));

const text = () => window.document.body.textContent || '';
check('прод-бандл рендерит стартовый экран', text().includes('ПЕРЕКУП'), text().replace(/\s+/g, ' ').slice(0, 60));
check('нет ошибок при монтировании', errors.length === 0, errors.slice(0, 1).join(''));

// клик «Начать смену» → игровой шелл
const btn = [...window.document.querySelectorAll('button')].find((b) => /Начать смену|Продолжить/.test(b.textContent || ''));
btn?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 700));
check('после входа появляется шелл (Касса/Район)', /Касса|Район/.test(text()));
check('анти-белый-экран скрыт после успешного рендера', window.document.getElementById('boot-error')?.hidden !== false);

rmSync(dir, { recursive: true, force: true });
console.log(failures ? `\n${failures} ПРОВАЛОВ в прод-сборке` : '\nПродакшен-сборка рендерится корректно');
process.exit(failures ? 1 : 0);
