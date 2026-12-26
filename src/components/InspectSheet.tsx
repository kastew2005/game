import { motion } from 'framer-motion';
import clsx from 'clsx';
import { model, CLASS_LABEL, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
import { FAULT_BY_ID, PART_ICON, PART_LABEL, STEP_LABEL, partKeys } from '../game/data/faults';
import { conditionLabel, fairPrice, repairEstimate } from '../game/economy';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { Sheet } from './Sheet';
import { DeviceArt } from './DeviceArt';
import { RingStat, StatBar } from './StatBar';

/* Полный паспорт экземпляра + последовательная диагностика скрытых дефектов. */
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
  const ap = useGame((s) => s.ap);
  const skills = useGame((s) => s.skills);
  const gstate = useGame.getState();

  if (!uid) return <Sheet open={false} onClose={() => {}} children={null} />;
  const m = device ? model(device.modelId) : null;
  const listed = listings.find((l) => l.uid === uid);

  if (!device || !m) {
    return <Sheet open={false} onClose={() => setInspect(null)} children={null} />;
  }

  const market = fairPrice(device, gstate);
  const repairCost = repairEstimate(device);
  const hiddenFaults = device.faults.filter((f) => !device.known.includes(f));
  const knownFaults = device.faults.filter((f) => device.known.includes(f));
  const health = conditionLabel(device.condition);
  const netValue = Math.max(0, market - repairCost);
  const hasSwollenCell = device.faults.includes('swollen');
  const diagnosticDepth = 1 + Math.round(skills.diag * 0.6) + (gstate.bench.includes('multi') ? 2 : 0);

  return (
    <Sheet open={!!device} onClose={() => setInspect(null)} title={`${m.brand} ${m.name}`}>
      <motion.div
        layoutId={`dev-${device.uid}`}
        transition={{ type: 'spring', stiffness: 340, damping: 30 }}
        className="relative overflow-hidden rounded-[22px] border border-white/10 p-3"
        style={{ background: `radial-gradient(120% 90% at 20% 0%, ${m.color}2b, rgba(16,23,40,.96))` }}
      >
        <span className="foil" style={{ opacity: m.rarity === 'epic' || m.rarity === 'legend' ? 0.7 : 0 }} />
        <div className="relative flex gap-3">
          <div className="relative h-[176px] w-[106px] shrink-0">
            <DeviceArt device={device} className="h-full w-full" steam={device.condition > 88} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1">
              <span className="chip" style={{ color: RARITY_COLOR[m.rarity], borderColor: `${RARITY_COLOR[m.rarity]}66` }}>
                {CLASS_LABEL[m.class]} · {RARITY_LABEL[m.rarity]}
              </span>
              {m.discontinued && <span className="chip text-amber">ВИНТАЖ</span>}
              {device.frankenstein && <span className="chip">🧟 Сборный</span>}
              {!device.authentic && <span className="chip text-blood">{device.known.includes('fake') ? 'Подделка' : 'Проверить клеймо'}</span>}
            </div>
            <div className="mt-2 text-[11px] opacity-65">
              {m.flavor !== '—' ? m.flavor + ' · ' : ''}{m.liquidMl} мл · {m.puffs ? `${m.puffs} тяг` : 'сменный картридж'}
            </div>
            <div className="mt-1 break-all font-mono text-[10px] opacity-40">S/N {device.serial}</div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-wider opacity-50">Рыночная оценка</div>
                <div className="font-mono text-[23px] font-black leading-tight">{Math.round(market)} Br</div>
                <div className="mt-1 text-[10px] opacity-65">Покупка: {Math.round(device.acquiredPrice)} Br · день {device.acquiredDay}</div>
              </div>
              <RingStat value={device.condition} label="состояние" />
            </div>
          </div>
        </div>
        <div className="relative mt-3 flex flex-wrap gap-1">
          {m.tags.map((tag) => <span key={tag} className="chip text-[9px]">{tag}</span>)}
        </div>
      </motion.div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="panel-flat p-2 text-center">
          <div className="text-[9px] uppercase opacity-50">Состояние</div>
          <div className="text-[12px] font-black" style={{ color: device.condition >= 68 ? '#5fd0a8' : device.condition >= 42 ? '#ffb347' : '#ff5d73' }}>{health.label}</div>
        </div>
        <div className="panel-flat p-2 text-center">
          <div className="text-[9px] uppercase opacity-50">Ремонт</div>
          <div className="font-mono text-[12px] font-black">{repairCost} Br</div>
        </div>
        <div className="panel-flat p-2 text-center">
          <div className="text-[9px] uppercase opacity-50">После ремонта*</div>
          <div className="font-mono text-[12px] font-black text-mint">{Math.round(netValue)} Br</div>
        </div>
      </div>
      <div className="mt-1 text-right text-[9px] opacity-40">* Оценка до учёта времени и риска ремонта.</div>

      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-[13px] font-black">Техническое состояние</div>
          <span className="text-[10px] opacity-50">{device.diagnosed ? 'Проверка проведена' : 'Есть непроверенные узлы'}</span>
        </div>
        <div className="grid gap-2">
          {partKeys().map((part) => {
            const faultsHere = device.faults.filter((id) => FAULT_BY_ID[id]?.part === part);
            const hasKnown = faultsHere.some((id) => device.known.includes(id));
            const hasHidden = faultsHere.some((id) => !device.known.includes(id));
            const unknown = !device.diagnosed && (part === 'battery' || part === 'board');
            return (
              <div key={part} className={clsx('rounded-xl border px-2 py-2', hasKnown ? 'border-blood/30 bg-blood/8' : hasHidden ? 'border-amber/25 bg-amber/6' : 'border-white/6 bg-white/[.025]')}>
                <StatBar part={part} value={device.stats[part]} unknown={unknown} />
                <div className="mt-1 flex items-center justify-end gap-1 text-[9px]">
                  {hasKnown && <span className="text-blood">● Дефект подтверждён</span>}
                  {!hasKnown && hasHidden && <span className="text-amber">● Есть подозрение</span>}
                  {!hasKnown && !hasHidden && !unknown && <span className="text-mint">● Без замечаний</span>}
                  {unknown && <span className="opacity-45">● Нужна проверка</span>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-[13px] font-black">Отчёт диагностики</div>
          <span className="chip">{device.known.length} обнаружено</span>
        </div>
        {knownFaults.length === 0 && hiddenFaults.length === 0 ? (
          <div className="panel-flat p-3 text-[12px] text-mint">✓ Известных неисправностей нет. По текущей проверке устройство чистое.</div>
        ) : (
          <div className="space-y-1.5">
            {knownFaults.map((id) => {
              const fault = FAULT_BY_ID[id];
              if (!fault) return null;
              return (
                <div key={id} className="flex items-center gap-2 rounded-xl border border-blood/20 bg-blood/10 px-3 py-2 text-[11px]">
                  <span>{PART_ICON[fault.part]}</span>
                  <span className="min-w-0 flex-1 font-bold">{fault.label}</span>
                  <span className="text-right text-[9px] opacity-65">{STEP_LABEL[fault.fix]}</span>
                </div>
              );
            })}
            {hiddenFaults.length > 0 && (
              <div className="rounded-xl border border-amber/25 bg-amber/8 p-3">
                <div className="text-[11px] font-bold text-amber">Неустановленные неисправности: {hiddenFaults.length}</div>
                <div className="mt-1 text-[10px] opacity-65">Узлы с подозрениями: {[...new Set(hiddenFaults.map((id) => FAULT_BY_ID[id]?.part).filter(Boolean))].map((part) => PART_LABEL[part!]).join(', ')}.</div>
                <div className="mt-1 text-[10px] opacity-50">Повторная проверка может раскрыть дополнительные дефекты.</div>
              </div>
            )}
          </div>
        )}
        {hasSwollenCell && (
          <div className="mt-2 rounded-xl border border-blood/40 bg-blood/12 p-3 text-[11px] font-bold text-blood">
            ⚠ Критический дефект аккумулятора. В игре устройство помечено как опасное — не отправляй его на обычный тест, сначала устрани неисправность.
          </div>
        )}
        {device.faults.length > 0 && <div className="mt-2 text-[10px] opacity-55">Ориентировочная стоимость деталей: {repairCost} Br.</div>}
      </section>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {hiddenFaults.length > 0 && (
          <button onClick={() => diagnose(device.uid)} disabled={ap < 1} className="col-span-2 rounded-2xl bg-ice/90 py-3 text-sm font-black text-ink glow-mint tap-pop disabled:opacity-40">
            🔍 {device.diagnosed ? 'Углублённая диагностика' : 'Провести диагностику'} · 1 действие
            <span className="mt-0.5 block text-[9px] font-semibold opacity-65">Глубина проверки: до {diagnosticDepth} дефектов · осталось {ap} AP</span>
          </button>
        )}
        {hiddenFaults.length === 0 && device.diagnosed && (
          <div className="col-span-2 rounded-2xl border border-mint/20 bg-mint/8 p-3 text-center text-[11px] text-mint">Диагностика завершена. Все скрытые неисправности раскрыты.</div>
        )}
        <button onClick={() => { setBench(device.uid); setTab('bench'); setInspect(null); }} className="rounded-2xl bg-mint/90 py-3 text-sm font-black text-ink tap-pop">
          🔧 На стол
        </button>
        <button onClick={() => { setSell(device.uid); setTab('sales'); setInspect(null); }} className="rounded-2xl bg-amber/90 py-3 text-sm font-black text-ink tap-pop">
          💵 Продать
        </button>
        <button onClick={() => { toDonor(device.uid); setInspect(null); }} className="rounded-2xl border border-white/15 py-2.5 text-[12px] font-bold tap-pop">
          🧩 В доноры
        </button>
        <button onClick={() => { scrap(device.uid); setInspect(null); }} className="rounded-2xl border border-blood/40 py-2.5 text-[12px] font-bold text-blood tap-pop">
          ♻️ Разобрать
        </button>
        {listed && <div className="col-span-2 text-center text-[10px] opacity-60">В объявлении за {Math.round(listed.price)} Br · предложений: {listed.offers.length}</div>}
      </div>
    </Sheet>
  );
}
