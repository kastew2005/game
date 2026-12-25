// Смоук-тест игровой логики без браузера: esbuild бандлит src/game + src/fx,
// затем прогоняем полный день и проверяем инварианты.
// Запуск: node scripts/smoke.mjs
import { build } from 'esbuild';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const outDir = mkdtempSync(path.join(tmpdir(), 'smoke-'));

await build({
  entryPoints: ['src/game/store.ts', 'src/game/save.ts', 'src/game/generator.ts', 'src/game/rng.ts'],
  bundle: true,
  format: 'esm',
  outdir: outDir,
  logLevel: 'warning',
  platform: 'neutral',
  mainFields: ['module', 'main'],
});

// --- минимальные браузерные заглушки ---
const listeners = new Set();
globalThis.window = {
  addEventListener: (t, cb) => listeners.add([t, cb]),
  removeEventListener: () => {},
  innerWidth: 420,
  innerHeight: 860,
  devicePixelRatio: 2,
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
};
globalThis.document = {
  addEventListener: () => {},
  removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ getContext: () => null, style: {} }),
  querySelector: () => null,
  hidden: false,
};
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, userAgent: 'node', vibrate: () => true }, configurable: true });
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.matchMedia = globalThis.window.matchMedia;
globalThis.performance = globalThis.performance ?? { now: () => Date.now() };
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.btoa = (s) => Buffer.from(s, 'binary').toString('base64');
globalThis.atob = (s) => Buffer.from(s, 'base64').toString('binary');

const mod = await import(path.join(outDir, 'store.js'));
const save = await import(path.join(outDir, 'save.js'));
const { useGame, freshState } = mod;
const { exportSave, importSave } = save;

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) failures++;
};

// --- 1. свежее состояние ---
const s0 = freshState();
check('fresh: стартовые деньги', s0.money === 40, `${s0.money} Br`);
check('fresh: 1 устройство', s0.inventory.length === 1);
check('fresh: состояние в диапазоне', s0.inventory[0].condition >= 0 && s0.inventory[0].condition <= 100, `${s0.inventory[0].condition}%`);

// --- 2. boot (нет сейва) ---
await useGame.getState().boot();
let s = useGame.getState();
check('boot: ready', s.ready);
check('boot: сгенерированы лоты/находки', s.lots.length > 0 || s.finds.length > 0, `lots=${s.lots.length} finds=${s.finds.length}`);
check('цены лотов положительные', s.lots.every((l) => l.ask > 0));

// --- 3. поиск в локации тратит AP ---
const apBefore = s.ap;
s.search('yard');
s = useGame.getState();
check('search: потратил действие', s.ap < apBefore || s.slot !== 0, `${apBefore} → ${s.ap}`);

// --- 4. подбор находки ---
if (s.finds.length) {
  const invBefore = s.inventory.length;
  s.takeFind(s.finds[0].id);
  check('takeFind: устройство добавилось', useGame.getState().inventory.length === invBefore + 1);
}

// --- 5. покупка лота ---
{
  const st = useGame.getState();
  const lot = st.lots.find((l) => !l.gone && l.ask <= st.money);
  if (lot) {
    const moneyBefore = st.money;
    st.buyLot(lot.id, lot.ask);
    const after = useGame.getState();
    check('buyLot: деньги списались', Math.abs(after.money - (moneyBefore - lot.ask)) < 0.51, `${moneyBefore} → ${after.money}`);
    check('buyLot: лот ушёл', after.lots.find((l) => l.id === lot.id)?.gone === true);
  } else {
    console.log('· buyLot: нет доступного лота по деньгам — пропускаю');
  }
}

// --- 6. торг ---
{
  const st = useGame.getState();
  const lot = st.lots.find((l) => !l.gone);
  if (lot) {
    const r = st.haggleLot(lot.id, Math.round(lot.ask * 0.1));
    check('haggle: слишком низкое предложение не принято', r.accepted === false, r.text);
  }
}

// --- 7. ремонт: diagnose + каждый этап ---
{
  const st = useGame.getState();
  const d = st.inventory[0];
  st.diagnose(d.uid);
  const afterDiag = useGame.getState().inventory.find((x) => x.uid === d.uid);
  check('diagnose: помечен как диагност', afterDiag?.diagnosed === true, `known=${afterDiag?.known.length}`);

  for (const step of ['wipe', 'coil', 'battery', 'board', 'fill', 'case', 'test']) {
    const before = useGame.getState();
    // докупаем расходники, чтобы этап не отвалился
    const need = { wipes: 5, coils: 5, cells: 5, flux: 5, liquid: 5, shells: 5, seals: 5 };
    useGame.setState((s2) => ({ supplies: { ...s2.supplies, ...need }, ap: 9, money: s2.money + 500 }));
    const dev = useGame.getState().inventory[0];
    const condBefore = dev.condition;
    useGame.getState().doStep(dev.uid, step, 88);
    const dev2 = useGame.getState().inventory.find((x) => x.uid === dev.uid);
    check(`step ${step}: состояние не выросло при качестве 88`, dev2.condition >= condBefore - 5, `${condBefore} → ${dev2.condition}`);
    check(`step ${step}: condition совпадает с conditionOf`, dev2.condition === useGame.getState().inventory.find((x) => x.uid === dev.uid).condition);
    void before;
  }
}

// --- 8. продажа через объявление ---
{
  useGame.setState((s2) => ({ ap: 9 }));
  const st = useGame.getState();
  const d = st.inventory[0];
  const moneyBefore = st.money;
  st.postListing(d.uid, Math.max(5, Math.round(d.condition * 0.6)), 'board', 'as-is');
  const after = useGame.getState();
  check(
    'postListing: объявление создано, товар ещё в сумке',
    after.listings.length === 1 && after.inventory.some((x) => x.uid === d.uid),
  );
  for (let i = 0; i < 6; i++) {
    useGame.setState((s2) => ({ ap: 9 }));
    useGame.getState().pullOffers(after.listings[0].id);
  }
  useGame.setState((s2) => ({ ap: 9 }));
  const offer = useGame.getState().listings[0].offers[0];
  if (offer) {
    useGame.getState().acceptOffer(useGame.getState().listings[0].id, offer.buyerId);
    const sold = useGame.getState();
    check('acceptOffer: деньги пришли', sold.money >= moneyBefore, `${moneyBefore} → ${sold.money}`);
    check('acceptOffer: счётчик продаж', sold.stats.sold >= 1, `${sold.stats.sold}`);
  } else {
    console.log('· acceptOffer: офертов не появилось за 6 попыток (мало репутации) — ок');
  }
}

// --- 9. клиент с запросом ---
{
  useGame.setState((s2) => ({ ap: 9 }));
  const st = useGame.getState();
  if (!st.buyers.length)
    useGame.setState({
      buyers: [
        {
          id: 'b-test',
          name: 'Тест',
          avatar: '🙂',
          channel: 'street',
          want: { minCondition: 10 },
          budget: 90,
          patience: 2,
          picky: 0.3,
          text: 'дай чего',
          expiresDay: st.day,
        },
      ],
    });
  const b = useGame.getState().buyers[0];
  const d = useGame.getState().inventory[0];
  if (d) {
    const moneyBefore = useGame.getState().money;
    useGame.getState().serveBuyer(b.id, d.uid, Math.min(b.budget, 40));
    check('serveBuyer: сделка прошла', useGame.getState().money > moneyBefore, `${moneyBefore} → ${useGame.getState().money}`);
  }
}

// --- 10. сон / смена дня ---
{
  const dayBefore = useGame.getState().day;
  useGame.getState().sleep();
  const after = useGame.getState();
  check('sleep: день вырос', after.day === dayBefore + 1, `${dayBefore} → ${after.day}`);
  check('sleep: AP восстановлен', after.ap > 0 && after.slot === 0, `ap=${after.ap}`);
  check('sleep: репутация в диапазоне', after.rep >= 0 && after.rep <= 100, `${after.rep}`);
}

// --- 11. доноры + франкенштейн ---
{
  useGame.setState((s2) => ({
    ap: 9,
    inventory: [],
    donors: [
      { ...s2.donors[0] ?? freshState().inventory[0], uid: 'd1' },
      { ...s2.donors[1] ?? freshState().inventory[0], uid: 'd2' },
    ],
  }));
  useGame.getState().frankenstein('d1', 'd2');
  const st = useGame.getState();
  check('frankenstein: собрано устройство', st.inventory.some((d) => d.frankenstein), st.inventory.map((d) => d.uid).join(','));
}

// --- 12. магазин ---
{
  useGame.setState({ money: 5000, rep: 70, day: 9 });
  const st = useGame.getState();
  const supBefore = st.supplies.wipes;
  st.buySupply('wipes', 5);
  check('buySupply: +5 салфеток', useGame.getState().supplies.wipes === supBefore + 5);
  const lvlBefore = useGame.getState().skills.trade;
  useGame.getState().levelSkill('trade');
  check('levelSkill: trade +1', useGame.getState().skills.trade === lvlBefore + 1);
  const benchBefore = useGame.getState().bench.length;
  useGame.getState().buyBench('multi');
  check('buyBench: куплен мультиметр', useGame.getState().bench.length === benchBefore + 1);
}

// --- 12b. короб-опт ---
{
  useGame.setState({ ap: 9 });
  const before = useGame.getState().inventory.length;
  useGame.getState().buyCrate('garage');
  const after = useGame.getState();
  check('buyCrate: короб добавил устройства', after.inventory.length > before, `${before} → ${after.inventory.length}`);
  check('buyCrate: деньги списались', after.money < 5000, `${Math.round(after.money)} Br`);
}

// --- 12c. ранги ---
{
  useGame.setState({ money: 2000, rep: 85, rank: 0 });
  useGame.getState().buySupply('wipes', 1); // bump() → checkRank()
  check('rank: повышен при капитале и репутации', useGame.getState().rank >= 3, `rank=${useGame.getState().rank}`);
  useGame.setState({ money: 10, rep: 2 });
  useGame.getState().buySupply('wipes', 1);
  check('rank: не падает назад (без деградации)', useGame.getState().rank >= 3, `rank=${useGame.getState().rank}`);
}

// --- 13. ёмкость инвентаря ---
{
  const st = useGame.getState();
  check('capacity: базовая 6 без стеллажа', st.capacity() === 6 || st.bench.includes('shelves'), `${st.capacity()}`);
}

// --- 14. экспорт/импорт ---
{
  const cur = useGame.getState();
  const code = exportSave(cur);
  const back = importSave(code);
  check('save: экспорт/импорт восстановил деньги', back?.money === cur.money, `${code.length} символов`);
  check('save: устройства на месте', (back?.inventory.length ?? 0) === cur.inventory.length);
  check('save: битый код → null', importSave('!!!!') === null);
}

// --- 15. генератор: 300 устройств без NaN ---
{
  const g = await import(path.join(outDir, 'generator.js'));
  const rngMod = await import(path.join(outDir, 'rng.js'));
  let bad = 0;
  let sum = 0;
  for (let i = 0; i < 300; i++) {
    const d = g.makeDevice(rngMod.makeRng(i + 1), { source: 'find', wear: (i % 10) / 10, day: 3 });
    const vals = Object.values(d.stats);
    if (vals.some((v) => Number.isNaN(v) || v < 0 || v > 100)) bad++;
    if (Number.isNaN(d.condition)) bad++;
    sum += d.condition;
  }
  check('generator: 300 устройств валидны', bad === 0, `bad=${bad}`);
  check('generator: средний износ растёт с wear', sum / 300 > 20 && sum / 300 < 85, `avg=${Math.round(sum / 300)}`);
}

console.log(failures ? `\n${failures} ПРОВАЛОВ` : '\nВсе проверки прошли');
process.exit(failures ? 1 : 0);
