import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { model } from '../game/data/devices';
import { FAULT_BY_ID, STEP_COST, STEP_ICON, STEP_LABEL, PART_ICON } from '../game/data/faults';
import { SUPPLY_BY_ID, LIQUIDS, LIQUID_BY_ID } from '../game/data/meta';
import { conditionOf, fairPrice } from '../game/economy';
import { stepQuality, stepRisk } from '../game/repair';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { DeviceArt } from '../components/DeviceArt';
import { MiniGame } from '../components/Minigames';
import { Portal } from '../components/Portal';
import { RingStat, StatBar } from '../components/StatBar';
import { partKeys } from '../game/data/faults';
import { haptic } from '../fx/haptics';
import { sfx } from '../fx/audio';
import type { PartKey, RepairStepId } from '../game/types';

const STEPS: RepairStepId[] = ['wipe', 'case', 'coil', 'battery', 'board', 'fill', 'test'];

export function BenchScreen() {
  const benchUid = useUi((s) => s.benchUid);
  const setBench = useUi((s) => s.setBench);
  const inventory = useGame((s) => s.inventory);
  const donors = useGame((s) => s.donors);
  const supplies = useGame((s) => s.supplies);
  const liquids = useGame((s) => s.liquids ?? {});
  const selectedLiquidId = useGame((s) => s.selectedLiquidId ?? 'classic');
  const selectLiquid = useGame((s) => s.selectLiquid);
  const ap = useGame((s) => s.ap);
  const doStep = useGame((s) => s.doStep);
  const diagnose = useGame((s) => s.diagnose);
  const frank = useGame((s) => s.frankenstein);
  const [game, setGame] = useState<RepairStepId | null>(null);
  const [explode, setExplode] = useState(0.25);
  const [focus, setFocus] = useState<PartKey | null>(null);
  const [pair, setPair] = useState<string[]>([]);
  const [removedParts, setRemovedParts] = useState<PartKey[]>([]);
  const [activeSection, setActiveSection] = useState<'repair' | 'diagnostics' | 'disassembly' | 'stand' | 'supplies' | 'donors'>('repair');
  const [menuOpen, setMenuOpen] = useState(false);

  const listings = useGame((s) => s.listings);
  const device = useGame((s) => {
    const free = s.inventory.filter((d) => !s.listings.some((l) => l.uid === d.uid));
    return free.find((d) => d.uid === benchUid) ?? free[0];
  });
  const gstate = useGame.getState();

  if (!inventory.length && !donors.length) {
    return (
      <div className="grid h-full place-items-center px-8 text-center">
        <div>
          <div className="mb-2 text-4xl">🪫</div>
          <div className="text-[15px] font-black">Пока нечего ремонтировать</div>
          <p className="mt-1 text-[12px] opacity-60">Сначала найди устройство в районе или купи лот на барахолке. После этого сможешь провести диагностику и ремонт.</p>
          <button onClick={() => useUi.getState().setTab('city')} className="mt-4 rounded-2xl bg-ice/90 px-5 py-2.5 text-sm font-black text-ink tap-pop">
            В район
          </button>
        </div>
      </div>
    );
  }

  const m = device ? model(device.modelId) : null;
  const skill = gstate.skills;

  const pickStep = (step: RepairStepId) => {
    if (!device) return;
    const cfg = STEP_COST[step];
    if (step === 'fill' && (liquids[selectedLiquidId] ?? 0) < (m?.liquidMl ?? 1)) { useUi.getState().toast({ icon: '🧴', title: 'Нет выбранной жидкости', text: `Нужно ${m?.liquidMl ?? 1} мл. Выбери подходящий запас или закупи жидкость.`, tone: 'bad' }); sfx.play('error'); return; }
    if (step !== 'fill' && cfg.supply && (supplies[cfg.supply] ?? 0) < cfg.qty) {
      useUi.getState().toast({ icon: '📭', title: 'Нет расходников', text: `${SUPPLY_BY_ID[cfg.supply]?.label}: нужно ${cfg.qty}. Загляни в магазин.`, tone: 'bad' });
      sfx.play('error');
      return;
    }
    if (ap < cfg.ap) {
      useUi.getState().toast({ icon: '⌛', title: 'Слот закончился', text: 'Отдохни или продавай то, что есть.', tone: 'bad' });
      return;
    }
    haptic('medium');
    sfx.play('repair');
    setFocus(step === 'battery' ? 'battery' : step === 'board' ? 'board' : step === 'coil' ? 'coil' : step === 'case' || step === 'wipe' ? 'case' : step === 'fill' ? 'liquid' : null);
    setGame(step);
  };

  return (
    <div className="bench-screen scroll-y h-full bg-[#05080f] px-3 pt-2 text-[#e8eefc]">
      <div className="screen-hero mb-2 p-3">
        <div className="pointer-events-none absolute -right-8 -top-12 h-32 w-32 rounded-full bg-violet-300/10 blur-3xl" />
        <div className="relative flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="mb-1 text-[9px] font-black uppercase tracking-[.2em] text-violet-200/55">МАСТЕРСКАЯ</div>
            <h2 className="text-[20px] font-black leading-none tracking-tight">Ремонт и диагностика</h2>
            <p className="mt-1 truncate text-[10px] text-white/45">Рабочее место · {device ? model(device.modelId).name : 'выбери устройство'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-xl border border-sky-200/20 bg-sky-200/[.07] px-2 py-2 text-[10px] font-black text-sky-100">⚡ {ap}</span>
            <button type="button" aria-label="Открыть меню мастерской" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/[.07] text-lg font-black text-white tap-pop">{menuOpen ? '×' : '☰'}</button>
          </div>
        </div>
      </div>
      {menuOpen && (
        <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-slate-950/95 p-2 shadow-xl">
          {([
            { id: 'repair', icon: '🔧', label: 'Ремонт', hint: 'Этапы восстановления' },
            { id: 'diagnostics', icon: '🔍', label: 'Диагностика', hint: 'Поломки и состояние' },
            { id: 'disassembly', icon: '🧩', label: 'Разборка', hint: 'Детали и порядок' },
            { id: 'stand', icon: '🛠️', label: 'Стенд', hint: 'Осмотр узлов' },
            { id: 'supplies', icon: '📦', label: 'Материалы', hint: 'Запасы и жидкость' },
            { id: 'donors', icon: '🧟', label: 'Сборка из доноров', hint: `${donors.length} в резерве` },
          ] as const).map((item) => (
            <button key={item.id} type="button" onClick={() => { setActiveSection(item.id); setMenuOpen(false); sfx.play('tap'); }} className={clsx('flex min-w-0 items-center gap-2 rounded-xl border p-2.5 text-left tap-pop', activeSection === item.id ? 'border-ice/40 bg-ice/10' : 'border-white/[.07] bg-white/[.025]')}>
              <span className="text-lg">{item.icon}</span>
              <span className="min-w-0"><b className="block truncate text-[11px]">{item.label}</b><span className="block truncate text-[8px] text-white/40">{item.hint}</span></span>
            </button>
          ))}
        </div>
      )}
      <div className="mb-2 flex items-center justify-between rounded-xl border border-white/[.07] bg-black/20 px-3 py-2">
        <span className="text-[10px] font-bold text-white/65">{({ repair: '🔧 Этапы ремонта', diagnostics: '🔍 Диагностика', disassembly: '🧩 Разборка устройства', stand: '🛠️ Зона осмотра', supplies: '📦 Материалы и жидкость', donors: '🧟 Сборка из доноров' } as const)[activeSection]}</span>
        <button type="button" onClick={() => setMenuOpen((v) => !v)} className="text-[9px] font-black text-ice">{menuOpen ? 'Закрыть' : 'МЕНЮ ☰'}</button>
      </div>

      {/* выбор устройства */}
      <div className="no-scrollbar -mx-3 mb-3 flex gap-2 overflow-x-auto px-3">
        {inventory.filter((d) => !listings.some((l) => l.uid === d.uid)).map((d) => (
          <button
            key={d.uid}
            onClick={() => {
              setBench(d.uid);
              setRemovedParts([]);
              setExplode(0.25);
              setFocus(null);
              sfx.play('tap');
              haptic('light');
            }}
            className={clsx(
              'bench-device-picker-card flex w-[84px] shrink-0 flex-col items-center gap-1 rounded-2xl border p-2 tap-pop',
              device?.uid === d.uid ? 'border-ice/60 bg-ice/12' : 'border-white/10 bg-white/5',
            )}
          >
            <div className="h-12 w-9">
              <DeviceArt device={d} className="h-full w-full" />
            </div>
            <div className="w-full truncate text-[10px] font-bold opacity-80">{model(d.modelId).name}</div>
            <div className={clsx('font-mono text-[11px] font-black', d.condition > 65 ? 'text-mint' : d.condition > 35 ? 'text-amber' : 'text-blood')}>{d.condition}%</div>
          </button>
        ))}
      </div>

      {device && m && (
        <div className="relative overflow-hidden rounded-[26px] border border-white/10 bg-slate-950/80 p-3.5 shadow-[0_20px_44px_-26px_rgba(0,0,0,.98)] backdrop-blur-xl">
          {/* лампа стола */}
          <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-ice/12 blur-2xl" />
          <div className="bench-device-layout relative flex gap-3 rounded-[20px] border border-white/[.06] bg-gradient-to-br from-white/[.045] to-transparent p-2">
            <div className="bench-device-art relative h-[210px] w-[120px] shrink-0" style={{ perspective: 700 }}>
              <DeviceArt device={device} explode={explode} highlight={focus} className="h-full w-full" steam={game === 'test'} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-extrabold leading-tight">
                {m?.brand ?? 'Устройство'} {m?.name ?? ''}
              </div>
              <div className="mt-0.5 text-[11px] opacity-60">{device.serial}</div>
              <div className="mt-2 flex items-center gap-3">
                <RingStat value={conditionOf(device)} size={48} label="состояние" />
                <div className="text-[11px] opacity-70">
                  <div>рынок: <b className="font-mono">{Math.round(fairPrice(device, gstate))} Br</b></div>
                  <div>скрытых косяков: <b className="text-amber">{device.faults.filter((f) => !device.known.includes(f)).length}</b></div>
                </div>
              </div>
              {activeSection === 'disassembly' && (
              <div className="mt-2 rounded-xl border border-white/[.07] bg-black/20 p-2">
                <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wide text-white/55">
                  <span>Разборка устройства</span>
                  <span className="font-mono text-ice">{Math.round(explode * 100)}%</span>
                </div>
                <div className="mb-2 grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setExplode(0); sfx.play('snap'); haptic('light'); }}
                    className={clsx('rounded-lg border py-1.5 text-[9px] font-black tap-pop', explode < 0.15 ? 'border-mint/40 bg-mint/10 text-mint' : 'border-white/10 bg-white/[.04] text-white/60')}
                  >Собрать</button>
                  <button
                    type="button"
                    onClick={() => { setExplode(0.5); sfx.play('repair'); haptic('medium'); }}
                    className={clsx('rounded-lg border py-1.5 text-[9px] font-black tap-pop', explode >= 0.15 && explode < 0.85 ? 'border-ice/40 bg-ice/10 text-ice' : 'border-white/10 bg-white/[.04] text-white/60')}
                  >Частично</button>
                  <button
                    type="button"
                    onClick={() => { setExplode(1); sfx.play('snap'); haptic('medium'); }}
                    className={clsx('rounded-lg border py-1.5 text-[9px] font-black tap-pop', explode >= 0.85 ? 'border-grape/40 bg-grape/10 text-grape' : 'border-white/10 bg-white/[.04] text-white/60')}
                  >Разобрать</button>
                </div>
                <input
                  aria-label="Степень разборки устройства"
                  type="range"
                  min={0}
                  max={100}
                  value={explode * 100}
                  onChange={(e) => setExplode(Number(e.target.value) / 100)}
                  className="w-full accent-[#b57cff]"
                  style={{ touchAction: 'none' }}
                />
                <div className="mt-1 flex justify-between text-[8px] font-bold uppercase tracking-wider text-white/30">
                  <span>Целое</span><span>Разобрано</span>
                </div>
                <div className="mt-3 border-t border-white/[.07] pt-2">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[9px] font-black uppercase tracking-wider text-white/50">Порядок разборки</span>
                    <span className="font-mono text-[9px] text-ice">{removedParts.length}/5 деталей</span>
                  </div>
                  <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all" style={{ width: (removedParts.length / 5 * 100) + '%' }} />
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {([
                      { part: 'case' as PartKey, label: 'Крышка', icon: '▱' },
                      { part: 'coil' as PartKey, label: 'Узел', icon: '〰' },
                      { part: 'liquid' as PartKey, label: 'Канал', icon: '◉' },
                      { part: 'battery' as PartKey, label: 'АКБ', icon: '▥' },
                      { part: 'board' as PartKey, label: 'Плата', icon: '⌘' },
                    ]).map((item, index) => {
                      const removed = removedParts.includes(item.part);
                      const canRestore = removed && index === removedParts.length - 1;
                      const unlocked = !removed && index === removedParts.length;
                      return (
                        <button
                          key={item.part}
                          type="button"
                          disabled={removed ? !canRestore : !unlocked}
                          onClick={() => {
                            if (removed) {
                              const next = removedParts.filter((part) => part !== item.part);
                              setRemovedParts(next);
                              setExplode(next.length / 5);
                              setFocus(item.part);
                              sfx.play('snap');
                              haptic('light');
                            } else {
                              const next = [...removedParts, item.part];
                              setRemovedParts(next);
                              setExplode(next.length / 5);
                              setFocus(item.part);
                              sfx.play('repair');
                              haptic('medium');
                            }
                          }}
                          className={clsx(
                            'flex min-w-0 flex-col items-center gap-1 rounded-lg border px-0.5 py-2 text-center text-[8px] font-bold transition',
                            removed ? 'border-mint/35 bg-mint/10 text-mint' : unlocked ? 'border-white/10 bg-white/[.04] text-white/65' : 'border-white/[.04] bg-black/20 text-white/20',
                          )}
                        >
                          <span className="text-[15px]">{removed ? '✓' : item.icon}</span>
                          <span className="w-full truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="min-w-0 text-[8px] text-white/40">
                      {removedParts.length === 5 ? 'Устройство разобрано. Собирай в обратном порядке.' : removedParts.length ? 'Снимай детали по порядку, не пропуская предыдущие.' : 'Начни с крышки корпуса. Следующие детали откроются по очереди.'}
                    </span>
                    <button
                      type="button"
                      disabled={!removedParts.length}
                      onClick={() => {
                        setRemovedParts([]);
                        setExplode(0);
                        setFocus(null);
                        sfx.play('snap');
                        haptic('light');
                      }}
                      className="shrink-0 rounded-lg border border-white/10 px-2 py-1 text-[8px] font-bold text-white/65 disabled:opacity-30"
                    >Собрать</button>
                  </div>
                </div>
              </div>
              )}
            </div>
          </div>

          <div className="mt-2 grid gap-1">
            {partKeys().map((p) => (
              <StatBar key={p} part={p} value={device.stats[p]} unknown={!device.diagnosed && (p === 'battery' || p === 'board')} compact />
            ))}
          </div>

          {activeSection === 'diagnostics' && (<>
          {!device.diagnosed && (
            <button onClick={() => diagnose(device.uid)} className="mt-2 w-full rounded-2xl border border-ice/50 bg-ice/12 py-2.5 text-[13px] font-black text-ice tap-pop">
              🔍 Прогнать диагностику
            </button>
          )}
          <div className="mt-3 rounded-xl border border-white/[.08] bg-black/25 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black">Карта неисправностей</span>
              <span className={clsx('rounded-full px-2 py-1 text-[8px] font-black', device.diagnosed ? 'bg-mint/10 text-mint' : 'bg-amber/10 text-amber')}>
                {device.diagnosed ? 'ДИАГНОСТИКА ПРОВЕДЕНА' : 'ПРЕДВАРИТЕЛЬНЫЙ ОСМОТР'}
              </span>
            </div>
            {device.faults.some((id) => device.known.includes(id)) ? (
              <div className="mt-2 grid gap-1.5">
                {device.faults.filter((id) => device.known.includes(id)).map((id) => {
                  const fault = FAULT_BY_ID[id];
                  if (!fault) return null;
                  return (
                    <div key={id} className="flex items-center gap-2 rounded-lg border border-white/[.05] bg-white/[.035] px-2 py-1.5">
                      <span>{PART_ICON[fault.part]}</span>
                      <span className="min-w-0 flex-1 text-[10px] font-semibold">{fault.label}</span>
                      <span className="text-right text-[8px] font-bold text-ice/75">{STEP_LABEL[fault.fix]}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-2 rounded-lg bg-white/[.035] px-2 py-2 text-[10px] text-white/50">
                Подтверждённых неисправностей пока нет. Проведи диагностику, чтобы раскрыть скрытые дефекты.
              </div>
            )}
            {device.faults.some((id) => !device.known.includes(id)) && (
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-amber/15 bg-amber/[.06] px-2 py-1.5 text-[9px] text-amber/90">
                <span>⚠</span>
                <span>Есть скрытые дефекты: {device.faults.filter((id) => !device.known.includes(id)).length}. Не спеши с дорогим ремонтом.</span>
              </div>
            )}
            {device.faults.includes('swollen') && (
              <div className="mt-2 rounded-lg border border-blood/25 bg-blood/[.08] px-2 py-2 text-[9px] font-bold text-blood">
                Опасный дефект аккумулятора. Сначала устрани проблему батареи — не рискуй остальными узлами.
              </div>
            )}
          </div>
          </>)}
        </div>
      )}

      {/* интерактивная рабочая зона */}
      {device && activeSection === 'stand' && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="workbench-station mt-3 overflow-hidden rounded-[24px] border border-white/10 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[9px] font-black uppercase tracking-[.22em] text-ice/60">Рабочее место · модульный стенд</div>
              <div className="mt-0.5 text-[14px] font-black">Зона осмотра</div>
            </div>
            <span className="rounded-full border border-mint/20 bg-mint/10 px-2.5 py-1 text-[9px] font-bold text-mint">● СТЕНД ГОТОВ</span>
          </div>
          {/* Устройство остаётся прямо в зоне осмотра: выбранная деталь и подсветка всегда рядом с органами управления. */}
          <div className="mt-3 grid grid-cols-[minmax(116px, .82fr)_minmax(0,1.18fr)] items-center gap-3 rounded-2xl border border-white/[.08] bg-black/25 p-2.5">
            <div className="relative mx-auto h-[220px] w-full max-w-[132px] rounded-xl bg-[radial-gradient(ellipse_at_50%_48%,rgba(76,194,255,.16),transparent_72%)]">
              <DeviceArt device={device} explode={explode} highlight={focus} className="h-full w-full" steam={game === 'test'} />
              {focus && <div className="absolute inset-x-1 bottom-1 rounded-lg border border-ice/30 bg-slate-950/85 px-2 py-1 text-center text-[9px] font-black text-ice">{({ case: 'Корпус', coil: 'Испаритель', battery: 'Батарея', board: 'Плата', liquid: 'Канал жидкости' } as Record<PartKey, string>)[focus]}</div>}
            </div>
            <div className="min-w-0">
              <div className="text-[9px] font-black uppercase tracking-[.16em] text-white/40">Объект осмотра</div>
              <div className="mt-1 text-[13px] font-black leading-tight">{m?.brand ?? 'Устройство'} {m?.name ?? ''}</div>
              <div className="mt-1 text-[9px] text-white/45">Подсветка выбранного узла отображается непосредственно на модели.</div>
              <div className="mt-3 rounded-xl border border-white/[.07] bg-white/[.035] p-2">
                <div className="text-[8px] uppercase tracking-wider text-white/40">Выбранный узел</div>
                <div className="mt-1 text-[11px] font-bold text-ice">{focus ? ({ case: 'Корпус', coil: 'Испаритель', battery: 'Батарея', board: 'Плата', liquid: 'Канал жидкости' } as Record<PartKey, string>)[focus] : 'Не выбран'}</div>
              </div>
              <button type="button" onClick={() => { setExplode((value) => value >= .85 ? 0 : .5); sfx.play('snap'); haptic('light'); }} className="mt-2 w-full rounded-lg border border-white/10 bg-white/[.05] px-2 py-2 text-[9px] font-bold text-white/70 tap-pop">{explode >= .85 ? 'Собрать устройство' : 'Изменить разборку'}</button>
            </div>
          </div>
          <div className="workbench-grid mt-3 grid grid-cols-5 gap-1.5 rounded-2xl border border-white/[.07] p-2">
            {([
              { part: 'case' as PartKey, icon: '▱', label: 'Корпус', hint: 'Осмотр оболочки' },
              { part: 'coil' as PartKey, icon: '〰', label: 'Испаритель', hint: 'Проверка нагрева' },
              { part: 'battery' as PartKey, icon: '▥', label: 'Батарея', hint: 'Проверка питания' },
              { part: 'board' as PartKey, icon: '⌘', label: 'Плата', hint: 'Контакты и цепи' },
              { part: 'liquid' as PartKey, icon: '◉', label: 'Жидкость', hint: 'Канал подачи' },
            ]).map((station) => (
              <button
                key={station.part}
                type="button"
                aria-label={station.hint}
                onClick={() => {
                  setFocus((current) => current === station.part ? null : station.part);
                  sfx.play('multimeter');
                  haptic('light');
                }}
                className={clsx(
                  'workbench-tool flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center tap-pop',
                  focus === station.part ? 'border-ice/50 bg-ice/15 text-ice' : 'border-white/[.06] bg-slate-950/45 text-white/65',
                )}
              >
                <span className="text-[20px] leading-none">{station.icon}</span>
                <span className="w-full truncate text-[8px] font-bold">{station.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[.06] bg-black/20 px-2.5 py-2">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint/50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
            </span>
            <span className="min-w-0 flex-1 text-[10px] text-white/55">{focus ? 'Выбран узел: подсветка включена на модели' : 'Выбери узел стенда, чтобы подсветить его на устройстве'}</span>
            {focus && <button type="button" onClick={() => setFocus(null)} className="text-[9px] font-bold text-ice">Сбросить</button>}
          </div>
        </motion.section>
      )}

      {/* остатки на складе мастерской */}
      {activeSection === 'supplies' && (<>
      <section className="mt-3 rounded-[22px] border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/80 p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[9px] font-black uppercase tracking-[.2em] text-ice/55">Материалы и комплектующие</div>
            <div className="text-[13px] font-black">Склад мастерской</div>
          </div>
          <button type="button" onClick={() => useUi.getState().setTab('shop')} className="rounded-xl border border-ice/25 bg-ice/10 px-2.5 py-2 text-[10px] font-black text-ice tap-pop">Пополнить</button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {(['coils', 'cells', 'flux', 'wipes', 'shells'] as const).map((id) => {
            const item = SUPPLY_BY_ID[id];
            const count = supplies[id] ?? 0;
            return (
              <div key={id} className="rounded-xl border border-white/[.06] bg-black/25 px-2 py-2">
                <div className="flex items-center gap-1"><span className="text-sm">{item?.icon}</span><span className="truncate text-[9px] font-bold text-white/60">{item?.label.split(' ')[0]}</span></div>
                <div className={clsx('mt-1 font-mono text-[15px] font-black', count <= 1 ? 'text-amber' : 'text-mint')}>{count}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-3 rounded-[22px] border border-cyan-200/15 bg-slate-950/80 p-3"><div className="mb-2 text-[13px] font-black">🧴 Жидкость для следующей заправки</div><div className="grid gap-1.5">{LIQUIDS.map((item) => { const count = liquids[item.id] ?? 0; const active = selectedLiquidId === item.id; return <button key={item.id} type="button" disabled={count < (m?.liquidMl ?? 1)} onClick={() => selectLiquid(item.id)} className={clsx('flex items-center gap-2 rounded-xl border p-2 text-left disabled:opacity-35', active ? 'border-cyan-200/50 bg-cyan-200/10' : 'border-white/10 bg-black/20')}><span className="h-8 w-8 rounded-lg" style={{ background: item.color }} /><span className="min-w-0 flex-1"><b className="block text-[10px]">{item.brand} · {item.name}</b><span className="text-[9px] text-white/45">{item.volumeMl} мл / флакон · качество {item.quality}%</span></span><span className="text-right"><b className="block font-mono text-[12px]">{count} мл</b><span className="text-[8px] text-white/40">≈{(count / item.volumeMl).toFixed(1)} фл.</span></span>{active && <span>✓</span>}</button>; })}</div><div className="mt-2 text-[9px] text-white/45">Заправка списывает объём резервуара устройства ({m?.liquidMl ?? 0} мл), остаток флакона сохраняется.</div></section>

      </>)}

      {/* этапы */}
      {activeSection === 'repair' && (<div className="mt-3 grid grid-cols-2 gap-2">
        {STEPS.map((step) => {
          const cfg = STEP_COST[step];
          const have = step === 'fill' ? (liquids[selectedLiquidId] ?? 0) >= (m?.liquidMl ?? 1) : cfg.supply ? supplies[cfg.supply] ?? 0 : 1;
          const risk = device ? stepRisk(gstate, device, step) : 0;
          const curable = device ? device.faults.filter((f) => FAULT_BY_ID[f]?.fix === step).length : 0;
          const predicted = device ? stepQuality(gstate, step, 62) : 0;
          return (
            <motion.button
              key={step}
              whileTap={{ scale: 0.95 }}
              onClick={() => pickStep(step)}
              disabled={!have || ap < cfg.ap}
              className={clsx(
                'relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/80 p-3 text-left shadow-[0_10px_24px_-20px_rgba(0,0,0,.95)] tap-pop',
                !have && 'opacity-45',
              )}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-lg">{STEP_ICON[step]}</span>
                <span className="text-[12.5px] font-extrabold leading-tight">{STEP_LABEL[step]}</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-[10.5px] opacity-70">
                <span className="font-mono">{step === 'fill' ? `1× ${LIQUID_BY_ID[selectedLiquidId]?.name ?? 'жидкость'}` : cfg.supply ? `${cfg.qty}× ${SUPPLY_BY_ID[cfg.supply]?.label.split(' ')[0]}` : '—'}</span>
                <span>·</span>
                <span>⌛{cfg.ap}</span>
                {risk > 0.12 && (
                  <>
                    <span>·</span>
                    <span className="text-blood">риск {Math.round(risk * 100)}%</span>
                  </>
                )}
              </div>
              <div className="mt-2 flex items-center gap-1">
                {curable > 0 && <span className="chip text-amber">лечит {curable}</span>}
                {!have && <span className="chip text-blood">нет материалов</span>}
                {have && ap < cfg.ap && <span className="chip text-blood">нужно {cfg.ap} хода</span>}
                {have && ap >= cfg.ap && <span className="chip text-mint">готово</span>}
                <span className="chip text-mint">≈{predicted}%</span>
              </div>
              {step === 'battery' && risk > 0.2 && <span className="scan pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-amber/25 to-transparent" />}
            </motion.button>
          );
        })}
      </div>)}

      {/* франкенштейн */}
      {activeSection === 'donors' && donors.length >= 2 && (
        <div className="panel mt-3 p-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🧟</span>
            <div className="text-[13px] font-extrabold">Сборка из доноров</div>
            <span className="ml-auto text-[10.5px] opacity-60">2 донора → 1 живой гибрид</span>
          </div>
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
            {donors.map((d) => (
              <button
                key={d.uid}
                onClick={() => {
                  sfx.play('tick');
                  setPair((p) => (p.includes(d.uid) ? p.filter((x) => x !== d.uid) : [...p, d.uid].slice(-2)));
                }}
                className={clsx(
                  'flex w-[76px] shrink-0 flex-col items-center rounded-2xl border p-1.5 tap-pop',
                  pair.includes(d.uid) ? 'border-grape/70 bg-grape/15' : 'border-white/10 bg-white/5',
                )}
              >
                <div className="h-11 w-8">
                  <DeviceArt device={d} className="h-full w-full" />
                </div>
                <div className="mt-0.5 w-full truncate text-center text-[9.5px] opacity-70">{model(d.modelId).name}</div>
                <div className="font-mono text-[10px]">{conditionOf(d)}%</div>
              </button>
            ))}
          </div>
          <button
            disabled={pair.length !== 2}
            onClick={() => {
              frank(pair[0], pair[1]);
              setPair([]);
            }}
            className={clsx('mt-2 w-full rounded-2xl py-3 text-sm font-black tap-pop', pair.length === 2 ? 'bg-grape/90 text-ink glow-mint' : 'bg-white/8 opacity-50')}
          >
            Собрать ({pair.length}/2) · ⌛2
          </button>
        </div>
      )}

      {activeSection === 'donors' && donors.length < 2 && (
        <div className="panel mt-3 p-4 text-center"><div className="text-2xl">🧟</div><div className="mt-1 text-[12px] font-black">Недостаточно доноров</div><p className="mt-1 text-[10px] text-white/45">Для сборки гибрида нужны два устройства в донорском резерве.</p></div>
      )}

      {/* мини-игра */}
      <AnimatePresence>
        {game && device && (
          <Portal>
          <motion.div className="fixed inset-0 z-[67] flex items-end justify-center p-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setGame(null)} />
            <div className="relative w-full max-w-[520px] pb-safe">
              <MiniGame
                step={game}
                skill={skill[game === 'battery' || game === 'board' ? 'solder' : game === 'test' ? 'diag' : 'hands']}
                liquidInfo={game === 'fill' ? { brand: LIQUID_BY_ID[selectedLiquidId]?.brand ?? '', name: LIQUID_BY_ID[selectedLiquidId]?.name ?? '', color: LIQUID_BY_ID[selectedLiquidId]?.color ?? '#4cc2ff', flavor: LIQUID_BY_ID[selectedLiquidId]?.flavor ?? '', bottleMl: LIQUID_BY_ID[selectedLiquidId]?.volumeMl ?? 30, capacityMl: m?.liquidMl ?? 2, quality: LIQUID_BY_ID[selectedLiquidId]?.quality ?? 70 } : undefined}
                onCancel={() => setGame(null)}
                onDone={(quality) => {
                  const step = game;
                  setGame(null);
                  doStep(device.uid, step, quality);
                  setFocus(null);
                }}
              />
            </div>
          </motion.div>
          </Portal>
        )}
      </AnimatePresence>

      {device && device.faults.length === 0 && conditionOf(device) > 85 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="panel mt-3 flex items-center gap-2 border-mint/40 p-3 glow-mint">
          <span className="text-xl">✨</span>
          <span className="text-[12.5px]">
            <b className="text-mint">Готово.</b> Аппарат как с полки — неси на продажу, пока не остыл.
          </span>
          <button onClick={() => (useUi.getState().setSell(device.uid), useUi.getState().setTab('sales'))} className="ml-auto rounded-xl bg-mint/90 px-3 py-2 text-[12px] font-black text-ink tap-pop">
            Продать
          </button>
        </motion.div>
      )}

      <div className="mt-3 flex items-center gap-1 text-[10.5px] opacity-45">
        {partKeys().map((p) => (
          <span key={p} className="chip">
            {PART_ICON[p]}
          </span>
        ))}
        <span className="ml-auto">{STEP_ICON.battery} паяй на коврике — меньше КЗ</span>
      </div>
    </div>
  );
}
