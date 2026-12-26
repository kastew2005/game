import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { ACHIEVEMENTS, BENCH, MAX_SKILL, SKILLS, skillCost, SUPPLIES, LIQUIDS } from '../game/data/meta';
import { MODELS, RARITY_COLOR, CLASS_SHORT } from '../game/data/devices';
import { RANKS } from '../game/ranks';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { exportSave, importSave } from '../game/save';
import { applyUpdate, askInstall, usePwa } from '../pwa/pwa';
import { enableGyro } from '../hooks/useTilt';
import { setHaptics } from '../fx/haptics';
import { sfx } from '../fx/audio';
import { field } from '../fx/particles';
import { Sheet } from '../components/Sheet';
import type { SkillTree } from '../game/types';

export function ShopScreen() {
  const money = useGame((s) => s.money);
  const rep = useGame((s) => s.rep);
  const day = useGame((s) => s.day);
  const supplies = useGame((s) => s.supplies);
  const liquids = useGame((s) => s.liquids ?? {});
  const buyLiquid = useGame((s) => s.buyLiquid);
  const bench = useGame((s) => s.bench);
  const skills = useGame((s) => s.skills);
  const xp = useGame((s) => s.xp);
  const rankIdx = useGame((s) => s.rank);
  const stats = useGame((s) => s.stats);
  const achievements = useGame((s) => s.achievements);
  const collection = useGame((s) => s.collection);
  const settings = useGame((s) => s.settings);
  const buySupply = useGame((s) => s.buySupply);
  const buyBench = useGame((s) => s.buyBench);
  const levelSkill = useGame((s) => s.levelSkill);
  const setSetting = useGame((s) => s.setSetting);
  const [importOpen, setImportOpen] = useState(false);
  const [code, setCode] = useState('');
  const [gyroOn, setGyroOn] = useState(false);
  const [supplyPack, setSupplyPack] = useState(1);
  const pwa = usePwa();

  return (
    <div className="scroll-y h-full bg-[#05080f] px-3 pb-[110px] pt-2 text-[#e8eefc]">
      <div className="screen-hero mb-3 p-4">
        <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-amber-300/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center justify-between gap-2"><span className="text-[9px] font-black uppercase tracking-[.22em] text-amber-200/60">СНАБЖЕНИЕ · ИНСТРУМЕНТЫ И РОСТ</span><span className="rounded-full border border-white/10 bg-white/[.04] px-2 py-1 text-[9px] font-bold text-white/55">ДЕНЬ {day}</span></div>
          <h2 className="mt-2 text-[23px] font-black tracking-tight">Магазин</h2>
          <p className="mt-1 text-[11px] text-white/55">Закупай расходники, улучшай мастерскую и открывай новые возможности.</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-white/[.06] bg-black/25 p-2"><div className="text-[9px] uppercase text-white/45">Касса</div><div className="mt-1 font-mono text-[15px] font-black">{Math.round(money)} Br</div></div>
            <div className="rounded-2xl border border-white/[.06] bg-black/25 p-2"><div className="text-[9px] uppercase text-white/45">Опыт</div><div className="mt-1 font-mono text-[15px] font-black">{xp} XP</div></div>
            <div className="rounded-2xl border border-white/[.06] bg-black/25 p-2"><div className="text-[9px] uppercase text-white/45">Сделки</div><div className="mt-1 font-mono text-[15px] font-black">{stats.sold}</div></div>
          </div>
        </div>
      </div>

      {/* ранги */}
      <Section title="🏅 Твой уровень на районе">
        <div className="grid gap-1.5">
          {RANKS.map((r, i) => {
            const now = i === rankIdx;
            const done = i < rankIdx;
            return (
              <div
                key={r.name}
                className={clsx('flex items-center gap-2 rounded-2xl border px-3 py-2', now ? 'border-amber/50 bg-amber/12' : done ? 'border-mint/30 bg-mint/8' : 'border-white/8 bg-white/4 opacity-55')}
              >
                <span className="text-lg">{r.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-extrabold">{r.name}</span>
                  <span className="block text-[10.5px] opacity-65">{r.blurb}</span>
                </span>
                <span className="text-right font-mono text-[10.5px] opacity-80">
                  {r.money} Br
                  <br />
                  {r.rep}★
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      {/* склад и закупка расходников */}
      <Section title="📦 Склад расходников">
        <div className="mb-2 rounded-2xl border border-white/[.07] bg-black/25 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold">Размер закупки</div>
              <div className="text-[9.5px] text-white/45">Выбери, сколько единиц добавить на склад</div>
            </div>
            <div className="flex gap-1">
              {[1, 5, 10].map((qty) => (
                <button key={qty} type="button" onClick={() => setSupplyPack(qty)} className={clsx('min-w-9 rounded-lg border px-2.5 py-2 text-[10px] font-black tap-pop', supplyPack === qty ? 'border-ice/50 bg-ice/15 text-ice' : 'border-white/10 bg-white/[.04] text-white/55')}>
                  ×{qty}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-white/[.04] p-2"><div className="text-[9px] text-white/40">Позиций</div><div className="font-mono text-[15px] font-black">{SUPPLIES.length}</div></div>
            <div className="rounded-xl bg-white/[.04] p-2"><div className="text-[9px] text-white/40">Единиц на складе</div><div className="font-mono text-[15px] font-black">{SUPPLIES.reduce((sum, item) => sum + (supplies[item.id] ?? 0), 0)}</div></div>
            <div className="rounded-xl bg-white/[.04] p-2"><div className="text-[9px] text-white/40">Стоимость закупки</div><div className="font-mono text-[15px] font-black text-mint">{SUPPLIES.reduce((sum, item) => sum + (supplies[item.id] ?? 0) * item.price, 0)} Br</div></div>
          </div>
        </div>
        <div className="mb-3">
          <div className="mb-2 flex items-center justify-between"><div className="text-[12px] font-black">🧴 Жидкости для заправки</div><span className="text-[9px] font-bold uppercase tracking-wider text-white/35">каталог</span></div>
          <div className="grid grid-cols-2 gap-2">
            {LIQUIDS.map((item) => (
              <div key={item.id} className="supply-product-card overflow-hidden rounded-[18px] border p-2.5">
                <div className="liquid-product-art relative mb-2 flex h-[68px] items-center justify-center overflow-hidden rounded-xl" style={{ '--liquid-color': item.color } as React.CSSProperties}>
                  <span className="absolute bottom-2 h-2 w-10 rounded-full bg-black/50 blur-sm" />
                  <span className="liquid-bottle relative flex h-12 w-7 items-end justify-center rounded-t-md rounded-b-lg border border-white/25 pb-1" style={{ background: `linear-gradient(90deg, ${item.color}55, ${item.color}dd, ${item.color}66)` }}>
                    <span className="absolute -top-2 h-3 w-3 rounded-t-sm border border-white/20 bg-slate-500" />
                    <span className="text-[7px] font-black text-slate-950">ML</span>
                  </span>
                  <span className="absolute right-2 top-2 rounded-md border border-white/10 bg-black/35 px-1.5 py-1 text-[7px] font-black text-white/70">{item.quality}%</span>
                </div>
                <div className="truncate text-[8px] font-black uppercase tracking-[.15em] text-white/40">{item.brand}</div>
                <div className="truncate text-[11px] font-black">{item.name}</div>
                <div className="mt-0.5 min-h-7 text-[9px] leading-snug text-white/45">{item.flavor} · {item.volumeMl} мл</div>
                <div className="mt-2 flex items-center justify-between gap-1">
                  <span className="text-[9px] font-bold text-emerald-300">{liquids[item.id] ?? 0} мл</span>
                  <span className="font-mono text-[9px] text-white/55">в наличии</span>
                </div>
                <button type="button" onClick={() => buyLiquid(item.id, supplyPack)} className="mt-2 w-full rounded-xl border border-cyan-200/20 bg-cyan-200/10 px-2 py-2 text-[9px] font-black text-cyan-100 tap-pop">
                  Купить · {item.price * supplyPack} Br
                  <span className="mt-0.5 block text-[8px] font-semibold text-cyan-100/60">+{item.volumeMl * supplyPack} мл</span>
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {SUPPLIES.map((s) => {
            const stock = supplies[s.id] ?? 0;
            const low = stock <= 1;
            const cost = s.price * supplyPack;
            return (
              <button
                key={s.id}
                onClick={() => buySupply(s.id, supplyPack)}
                className="supply-product-card relative flex flex-col gap-2 overflow-hidden rounded-[18px] border p-2.5 text-left tap-pop"
              >
                <div className="flex w-full items-center gap-2">
                  <span className="supply-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xl">{s.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-black">{s.label}</span>
                  <span className={clsx('shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-black', low ? 'border-amber/30 bg-amber/10 text-amber' : 'border-mint/25 bg-mint/10 text-mint')}>{low ? 'мало' : 'есть'}</span>
                </div>
                <div className="flex items-end justify-between gap-2">
                  <span className="text-[10px] text-white/55">Остаток <b className="font-mono text-white">{stock}</b></span>
                  <span className="text-right font-mono text-[12px] font-black text-mint">{cost} Br</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/8"><div className={clsx('h-full rounded-full', low ? 'bg-amber' : 'bg-mint')} style={{ width: Math.min(100, stock / 10 * 100) + '%' }} /></div>
                <div className="text-[9px] font-bold text-amber-100/75">+{supplyPack} на склад · {s.price} Br / шт.</div>
              </button>
            );
          })}
        </div>
      </Section>

      {/* стол */}
      <Section title="🔧 Стол ремонта">
        <div className="grid gap-2">
          {BENCH.map((b) => {
            const owned = bench.includes(b.id);
            const locked = day < b.unlockDay || rep < b.unlockRep;
            return (
              <motion.button
                key={b.id}
                layout
                disabled={owned}
                onClick={() => buyBench(b.id)}
                className={clsx('flex items-center gap-2.5 rounded-2xl border p-3 text-left tap-pop', owned ? 'border-mint/40 bg-mint/10' : locked ? 'border-white/8 bg-white/4 opacity-50' : 'border-white/12 bg-white/6')}
              >
                <span className="text-2xl">{b.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-extrabold">{b.name}</span>
                  <span className="block text-[11px] leading-tight opacity-65">{b.desc}</span>
                  {locked && !owned && <span className="mt-0.5 block text-[10.5px] text-amber">🔒 день {b.unlockDay} · {b.unlockRep}★</span>}
                </span>
                {owned ? (
                  <span className="chip text-mint">стоит</span>
                ) : (
                  <span className="font-mono text-[13px] font-black">{b.price} Br</span>
                )}
              </motion.button>
            );
          })}
        </div>
      </Section>

      {/* навыки */}
      <Section title="🧠 Навыки">
        <div className="grid gap-2">
          {SKILLS.map((sk) => {
            const lvl = skills[sk.id];
            const cost = skillCost(lvl);
            return (
              <div key={sk.id} className="relative overflow-hidden rounded-[18px] border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-[0_10px_26px_-20px_rgba(0,0,0,.95)] flex items-center gap-2.5 p-3">
                <span className="text-xl">{sk.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-extrabold">{sk.name}</div>
                  <div className="text-[11px] leading-tight opacity-65">{sk.desc}</div>
                  <div className="mt-1.5 flex gap-1">
                    {[...Array(MAX_SKILL)].map((_, i) => (
                      <motion.span
                        key={i}
                        initial={false}
                        animate={{ scale: i < lvl ? 1 : 0.75, opacity: i < lvl ? 1 : 0.25 }}
                        className={clsx('h-2 w-4 rounded-full', i < lvl ? 'bg-ice' : 'bg-white/25')}
                      />
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    levelSkill(sk.id as keyof SkillTree);
                    field.spawn('confetti', window.innerWidth - 60, window.innerHeight * 0.6, 10);
                  }}
                  disabled={lvl >= MAX_SKILL}
                  className={clsx('shrink-0 rounded-xl px-3 py-2 text-[11.5px] font-black tap-pop', lvl >= MAX_SKILL ? 'bg-white/8 opacity-50' : 'bg-grape/90 text-ink')}
                >
                  {lvl >= MAX_SKILL ? 'макс' : `${cost} Br`}
                </button>
              </div>
            );
          })}
        </div>
      </Section>

      {/* коллекция */}
      <Section title={`🏆 Коллекция (${collection.length}/${MODELS.length})`}>
        <div className="grid grid-cols-4 gap-2">
          {MODELS.map((m) => {
            const has = collection.includes(m.id);
            return (
              <div
                key={m.id}
                className={clsx('rounded-2xl border p-2 text-center', has ? 'border-white/15 bg-white/6' : 'border-white/8 bg-black/30 opacity-45')}
                style={has ? { boxShadow: `inset 0 0 20px -8px ${RARITY_COLOR[m.rarity]}` } : undefined}
              >
                <div className="text-[16px]">{has ? '💨' : '❔'}</div>
                <div className="mt-0.5 truncate text-[9.5px] font-bold" style={{ color: has ? RARITY_COLOR[m.rarity] : undefined }}>
                  {has ? m.name : 'не встречался'}
                </div>
                <div className="text-[8.5px] opacity-55">{CLASS_SHORT[m.class]}</div>
              </div>
            );
          })}
        </div>
      </Section>

      {/* достижения */}
      <Section title="🎖 Достижения">
        <div className="grid grid-cols-2 gap-2">
          {ACHIEVEMENTS.map((a) => {
            const got = achievements.includes(a.id);
            return (
              <div key={a.id} className={clsx('flex items-center gap-2 rounded-2xl border p-2.5', got ? 'border-amber/40 bg-amber/10' : 'border-white/8 bg-white/4 opacity-55')}>
                <span className="text-xl">{got ? a.icon : '🔒'}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[11.5px] font-extrabold">{a.name}</span>
                  <span className="block text-[10px] leading-tight opacity-65">{a.desc}</span>
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      {/* настройки + PWA + сейв */}
      <Section title="⚙️ Настройки, PWA и сейв">
        <div className="grid gap-2">
          <Toggle label="🔊 Звуки" value={settings.sound} onChange={(v) => setSetting('sound', v)} />
          <Toggle label="📳 Вибрация" value={settings.haptics} onChange={(v) => { setSetting('haptics', v); setHaptics(v); }} />
          <Toggle
            label="🌀 Анимации и частицы"
            value={settings.motion}
            onChange={(v) => {
              setSetting('motion', v);
              useUi.getState().setReducedMotion(!v);
              field.setQuality(v ? 1 : 0);
            }}
          />
          <button
            onClick={async () => setGyroOn(await enableGyro())}
            className="relative overflow-hidden rounded-[18px] border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-[0_10px_26px_-20px_rgba(0,0,0,.95)] flex items-center gap-2 p-3 text-left tap-pop"
          >
            <span className="text-lg">🧭</span>
            <span className="flex-1 text-[12.5px] font-bold">Гироскоп для tilt-эффекта</span>
            <span className={clsx('chip', gyroOn ? 'text-mint' : '')}>{gyroOn ? 'включён' : 'разрешить'}</span>
          </button>

          <div className="relative overflow-hidden rounded-[18px] border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-[0_10px_26px_-20px_rgba(0,0,0,.95)] flex flex-wrap items-center gap-2 p-3">
            <span className="text-[12.5px] font-bold">📲 Установка</span>
            <span className="chip">{pwa.installed ? 'уже на телефоне' : pwa.installable ? 'готово' : 'через меню браузера'}</span>
            <span className="chip">{pwa.ready ? `SW: кэш ${pwa.cached ?? '…'} файлов` : 'SW: не активен'}</span>
            <span className="chip">{pwa.online ? 'онлайн' : 'офлайн'}</span>
            <div className="flex gap-2">
              <button onClick={() => askInstall()} className="rounded-xl bg-ice/85 px-3 py-2 text-[11.5px] font-black text-ink tap-pop">
                Установить
              </button>
              {pwa.update && (
                <button onClick={applyUpdate} className="rounded-xl bg-amber/90 px-3 py-2 text-[11.5px] font-black text-ink tap-pop">
                  Обновить
                </button>
              )}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[18px] border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-[0_10px_26px_-20px_rgba(0,0,0,.95)] flex flex-wrap items-center gap-2 p-3">
            <span className="text-[12.5px] font-bold">💾 Сейв</span>
            <span className="chip">авто: localStorage + IndexedDB</span>
            <button
              onClick={async () => {
                const txt = exportSave(useGame.getState());
                try {
                  await navigator.clipboard.writeText(txt);
                  useUi.getState().toast({ icon: '📋', title: 'Код скопирован', text: `${txt.length} символов.`, tone: 'good' });
                } catch {
                  setCode(txt);
                  setImportOpen(true);
                }
              }}
              className="rounded-xl bg-mint/85 px-3 py-2 text-[11.5px] font-black text-ink tap-pop"
            >
              Экспорт
            </button>
            <button onClick={() => setImportOpen(true)} className="rounded-xl border border-white/15 px-3 py-2 text-[11.5px] font-bold tap-pop">
              Импорт
            </button>
            <button
              onClick={() => {
                if (confirm('Стереть сейв и начать заново?')) useGame.getState().hardReset();
              }}
              className="rounded-xl border border-blood/40 px-3 py-2 text-[11.5px] font-bold text-blood tap-pop"
            >
              Стереть
            </button>
          </div>
        </div>
      </Section>

      <Sheet open={importOpen} onClose={() => setImportOpen(false)} title="Импорт / экспорт сейва">
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Вставь сюда код сейва…"
          className="scroll-y h-36 w-full rounded-2xl border border-white/12 bg-black/40 p-3 font-mono text-[11px] outline-none focus:border-ice/60"
          style={{ userSelect: 'text' }}
        />
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => {
              const s = importSave(code);
              if (!s) {
                useUi.getState().toast({ icon: '❌', title: 'Не читается', text: 'Проверь код целиком, без пробелов в начале.', tone: 'bad' });
                sfx.play('error');
                return;
              }
              useGame.getState().hydrate(s);
              setImportOpen(false);
            }}
            className="flex-1 rounded-2xl bg-mint/90 py-3 text-sm font-black text-ink tap-pop"
          >
            Загрузить
          </button>
          <button
            onClick={() => {
              setCode(exportSave(useGame.getState()));
              sfx.play('tick');
            }}
            className="flex-1 rounded-2xl border border-white/15 py-3 text-sm font-bold tap-pop"
          >
            Подставить текущий
          </button>
        </div>
      </Sheet>

      <p className="mt-4 text-center text-[10.5px] leading-snug opacity-45">
        Игра вымышленная. бренды и устройства придуманы, возраст 18+, никакой реальной рекламы никотина.
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mt-3">
      <button onClick={() => setOpen((v) => !v)} className="mb-2 flex w-full items-center gap-2 rounded-xl border border-white/10 bg-slate-950/90 px-3 py-2.5 text-left text-slate-100 shadow-[0_8px_24px_-18px_rgba(0,0,0,.95)]">
        <span className="text-[14px] font-black">{title}</span>
        <motion.span animate={{ rotate: open ? 90 : 0 }} className="text-[11px] opacity-60">
          ▶
        </motion.span>
        <span className="hairline flex-1" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 32 }} className="overflow-hidden rounded-2xl bg-[#080e1a]">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="relative overflow-hidden rounded-[18px] border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-[0_10px_26px_-20px_rgba(0,0,0,.95)] flex items-center gap-2 p-3 text-left tap-pop">
      <span className="flex-1 text-[12.5px] font-bold">{label}</span>
      <span className={clsx('relative h-7 w-12 rounded-full transition-colors', value ? 'bg-mint/80' : 'bg-white/15')}>
        <motion.span layout transition={{ type: 'spring', stiffness: 520, damping: 30 }} className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white shadow', value ? 'left-6' : 'left-1')} />
      </span>
    </button>
  );
}
