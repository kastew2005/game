import { motion } from 'framer-motion';
import clsx from 'clsx';
import { model, CLASS_LABEL, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
import { FAULT_BY_ID, PART_ICON, STEP_LABEL } from '../game/data/faults';
import { conditionLabel, fairPrice, repairEstimate } from '../game/economy';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { Sheet } from './Sheet';
import { DeviceArt } from './DeviceArt';
import { RingStat, StatBar } from './StatBar';
import { partKeys } from '../game/data/faults';

/* ============================================================
   ОСМОТР. Shared-element: карточка «вырастает» в sheet.
   Скрытые поломки показаны как «??» до диагностики.
   ============================================================ */

export function InspectSheet() {
  const uid = useUi((s) => s.inspectUid);
  const setInspect = useUi((s) => s.setInspect);
  const setBench = useUi((s) => s.setBench);
  const setSell = useUi((s) => s.setSell);
  const setTab = useUi((s) => s.setTab);
  const device = useGame((s) => s.inventory.find((d) => d.uid === uid) ?? s.donors.find((d) => d.uid === uid));
  const listings = useGame((s) => s.listings);
  const diagnose = useGame((s) => s.diagnose);
  const toDonor = useGame((s) => s.toDonor);
  const scrap = useGame((s) => s.scrapDevice);
  const gstate = useGame.getState();

  if (!uid) return <Sheet open={false} onClose={() => {}} children={null} />;
  const m = device ? model(device.modelId) : null;
  const listed = listings.find((l) => l.uid === uid);

  return (
    <Sheet open={!!device} onClose={() => setInspect(null)} title={m ? `${m.brand} ${m.name}` : 'Осмотр'}>
      {device && m && (
        <>
          <motion.div
            layoutId={`dev-${device.uid}`}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            className="relative flex gap-3 rounded-[22px] border border-white/10 p-3"
            style={{ background: `radial-gradient(120% 90% at 20% 0%, ${m.color}22, rgba(16,23,40,.9))` }}
          >
            <span className="foil" style={{ opacity: m.rarity === 'epic' || m.rarity === 'legend' ? 0.7 : 0 }} />
            <div className="relative h-[150px] w-[90px] shrink-0">
              <DeviceArt device={device} className="h-full w-full" steam={device.condition > 88} />
            </div>
            <div className="relative min-w-0 flex-1">
              <div className="flex flex-wrap gap-1">
                <span className="chip" style={{ color: RARITY_COLOR[m.rarity], borderColor: `${RARITY_COLOR[m.rarity]}55` }}>
                  {CLASS_LABEL[m.class]} · {RARITY_LABEL[m.rarity]}
                </span>
                {device.frankenstein && <span className="chip">🧟 франкенштейн</span>}
                {!device.authentic && <span className="chip text-blood">{device.known.includes('fake') ? 'подделка' : 'что-то с клеймом'}</span>}
              </div>
              <div className="mt-1 text-[11.5px] opacity-60">
                {m.flavor !== '—' ? m.flavor + ' · ' : ''}
                {m.liquidMl} мл · {m.puffs ? `${m.puffs} тяг` : 'сменные картриджи'} · {device.serial}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {m.tags.map((t) => (
                  <span key={t} className="chip text-[10px]">
                    {t}
                  </span>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wide opacity-55">Оценка рынка</div>
                  <div className="font-mono text-[20px] font-black leading-none">{Math.round(fairPrice(device, gstate))} Br</div>
                  {device.acquiredPrice > 0 && (
                    <div className={clsx('mt-0.5 text-[11px] font-mono', fairPrice(device, gstate) > device.acquiredPrice ? 'text-mint' : 'text-blood')}>
                      вложено {Math.round(device.acquiredPrice)} Br · {Math.round(fairPrice(device, gstate) - device.acquiredPrice)} Br навар
                    </div>
                  )}
                </div>
                <RingStat value={device.condition} label="состояние" />
              </div>
            </div>
          </motion.div>

          <div className="mt-3 grid gap-1.5">
            {partKeys().map((p) => {
              const knownFault = device.faults.some((f) => FAULT_BY_ID[f]?.part === p && device.known.includes(f));
              const hiddenHere = device.faults.some((f) => FAULT_BY_ID[f]?.part === p && !device.known.includes(f));
              return (
                <div key={p} className={clsx('rounded-xl px-2 py-1', knownFault && 'bg-blood/10', hiddenHere && 'bg-amber/10')}>
                  <StatBar part={p} value={device.stats[p]} unknown={!device.diagnosed && (p === 'battery' || p === 'board')} />
                </div>
              );
            })}
          </div>

          <div className="mt-3">
            <div className="mb-1 text-[12px] font-black opacity-80">Что видно</div>
            {device.known.length === 0 && device.faults.length === 0 && <div className="panel-flat p-3 text-[12px] text-mint">Косяков не найдено. {conditionLabel(device.condition).label}.</div>}
            <div className="space-y-1.5">
              {device.faults.map((f) => {
                const fault = FAULT_BY_ID[f];
                if (!fault) return null;
                const known = device.known.includes(f);
                return (
                  <div key={f} className={clsx('flex items-center gap-2 rounded-xl px-3 py-2 text-[12px]', known ? 'bg-blood/12 text-blood' : 'bg-amber/12 text-amber')}>
                    <span>{PART_ICON[fault.part]}</span>
                    <span className="font-bold">{known ? fault.label : 'что-то не то, но не поймешь что'}</span>
                    <span className="ml-auto font-mono opacity-75">{known ? `→ ${STEP_LABEL[fault.fix]}` : '🔍'}</span>
                  </div>
                );
              })}
            </div>
            {device.faults.length > 0 && (
              <div className="mt-1 text-[11px] opacity-60">Запчасти на восстановление ≈ {repairEstimate(device)} Br</div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {!device.diagnosed && (
              <button onClick={() => diagnose(device.uid)} className="col-span-2 rounded-2xl bg-ice/90 py-3 text-sm font-black text-ink glow-mint tap-pop">
                🔍 Диагностика (1 действие)
              </button>
            )}
            <button
              onClick={() => {
                setBench(device.uid);
                setTab('bench');
                setInspect(null);
              }}
              className="rounded-2xl bg-mint/90 py-3 text-sm font-black text-ink tap-pop"
            >
              🔧 На стол
            </button>
            <button
              onClick={() => {
                setSell(device.uid);
                setTab('sales');
                setInspect(null);
              }}
              className="rounded-2xl bg-amber/90 py-3 text-sm font-black text-ink tap-pop"
            >
              💵 Продать
            </button>
            <button onClick={() => (toDonor(device.uid), setInspect(null))} className="rounded-2xl border border-white/15 py-2.5 text-[12.5px] font-bold tap-pop">
              🧩 В доноры
            </button>
            <button onClick={() => (scrap(device.uid), setInspect(null))} className="rounded-2xl border border-blood/40 py-2.5 text-[12.5px] font-bold text-blood tap-pop">
              ♻️ Разобрать
            </button>
            {listed && <div className="col-span-2 text-center text-[11px] opacity-60">Уже выставлено за {Math.round(listed.price)} Br · офертов: {listed.offers.length}</div>}
          </div>
        </>
      )}
    </Sheet>
  );
}
