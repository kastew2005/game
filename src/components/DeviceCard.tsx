import { motion } from 'framer-motion';
import clsx from 'clsx';
import { model, CLASS_LABEL, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
import { conditionLabel } from '../game/economy';
import { useTilt } from '../hooks/useTilt';
import { useUi } from '../ui/uiStore';
import { DeviceArt } from './DeviceArt';
import type { Device } from '../game/types';

interface Props {
  device: Device;
  price?: number;
  cost?: number;
  onClick?: () => void;
  footer?: React.ReactNode;
  className?: string;
  small?: boolean;
  dim?: boolean;
}

const toneClass = {
  good: 'text-emerald-300',
  ok: 'text-sky-200',
  bad: 'text-amber-200',
  dead: 'text-rose-300',
} as const;

export function DeviceCard({ device, price, cost, onClick, footer, className, small = false, dim = false }: Props) {
  const m = model(device.modelId);
  const condition = Math.max(0, Math.min(100, device.condition));
  const conditionInfo = conditionLabel(condition);
  const rarity = RARITY_COLOR[m.rarity];
  const rare = m.rarity === 'epic' || m.rarity === 'legend';
  const { ref, style, handlers } = useTilt(small ? 2 : 4);
  const setInspect = useUi((s) => s.setInspect);
  const hidden = device.faults.filter((f) => !device.known.includes(f)).length;
  const margin = price !== undefined && cost !== undefined && cost > 0 ? Math.round(price - cost) : null;
  const specs = m.class === 'disposable'
    ? [m.puffs.toLocaleString('ru-RU') + ' затяжек', m.liquidMl + ' мл']
    : [m.liquidMl + ' мл', m.tags.includes('экран') ? 'дисплей' : m.tags[0] ?? 'устройство'];

  const activate = onClick ?? (() => setInspect(device.uid));

  return (
    <motion.div
      ref={ref as React.Ref<HTMLDivElement>}
      layoutId={`dev-${device.uid}`}
      layout
      style={style}
      {...handlers}
      role="button"
      tabIndex={0}
      aria-label={`Осмотреть ${m.brand} ${m.name}, состояние ${condition}%`}
      onClick={activate}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          activate();
        }
      }}
      className={clsx(
        'device-card group relative isolate overflow-hidden rounded-[23px] border p-2.5 text-left tap-pop',
        small && 'device-card-small',
        dim && 'opacity-55 grayscale-[.35]',
        className,
      )}
      whileHover={{ y: -3, scale: 1.012 }}
      whileTap={{ scale: .975 }}
      transition={{ layout: { type: 'spring', stiffness: 360, damping: 30 } }}
    >
      <span className="pointer-events-none absolute inset-x-5 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${rarity},transparent)` }} />
      <span className="device-card-glow pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full" style={{ background: `${rarity}28` }} />
      {rare && <span className="foil" />}

      <div className="relative z-10">
        <div className="mb-2 flex items-center justify-between gap-1.5">
          <span className="device-rarity min-w-0 truncate rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-[.13em]" style={{ color: rarity, borderColor: `${rarity}55`, background: `${rarity}12` }}>
            {RARITY_LABEL[m.rarity]}
          </span>
          {m.discontinued
            ? <span className="shrink-0 rounded-md border border-amber-200/20 bg-amber-200/[.08] px-1.5 py-1 text-[7px] font-black tracking-wider text-amber-100">ВИНТАЖ</span>
            : device.frankenstein
              ? <span className="shrink-0 rounded-md border border-violet-200/20 bg-violet-300/10 px-1.5 py-1 text-[8px] font-black text-violet-100">СБОРКА</span>
              : <span className="text-[8px] font-bold uppercase tracking-wider text-white/35">{CLASS_LABEL[m.class]}</span>}
        </div>

        <div className={clsx('device-art-stage relative mx-auto flex w-full items-center justify-center overflow-hidden rounded-[18px] border border-white/[.07]', small ? 'h-[88px]' : 'h-[118px]')} style={{ '--device-glow': `${m.color}30` } as React.CSSProperties}>
          <div className="pointer-events-none absolute bottom-2 h-3 w-16 rounded-full bg-black/70 blur-md" />
          <div className={clsx('relative z-10 drop-shadow-[0_12px_12px_rgba(0,0,0,.58)]', small ? 'h-[80px] w-[50px]' : 'h-[110px] w-[70px]')}>
            <DeviceArt device={device} className="h-full w-full" steam={condition > 85 && rare} />
          </div>
          <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full border border-white/10 bg-black/45 px-1.5 py-1 backdrop-blur-md">
            <span className={clsx('h-1.5 w-1.5 rounded-full', condition >= 70 ? 'bg-emerald-300' : condition >= 35 ? 'bg-amber-300' : 'bg-rose-400')} />
            <span className="text-[7px] font-black uppercase tracking-wider text-white/75">{condition >= 70 ? 'Проверен' : condition >= 35 ? 'Износ' : 'Риск'}</span>
          </div>
          {hidden > 0 && <span className="absolute bottom-2 right-2 rounded-lg border border-amber-200/20 bg-black/65 px-1.5 py-1 text-[8px] font-black text-amber-100">? {hidden} скрыт.</span>}
          {!device.authentic && device.known.includes('fake') && <span className="absolute bottom-2 left-2 rounded-lg bg-rose-950/90 px-1.5 py-1 text-[7px] font-black text-rose-100">ПОДДЕЛКА</span>}
          {condition < 25 && <span className="absolute right-2 top-2 rounded-lg border border-rose-200/25 bg-rose-950/85 px-1.5 py-1 text-[7px] font-black tracking-wider text-rose-100">КРИТИЧНО</span>}
        </div>

        <div className="mt-2.5 min-w-0">
          <div className="truncate text-[8px] font-black uppercase tracking-[.2em] text-white/40">{m.brand}</div>
          <div className="mt-0.5 truncate text-[13px] font-black leading-tight text-white">{m.name}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {specs.map((spec) => <span key={spec} className="device-spec-chip">{spec}</span>)}
          </div>
        </div>

        <div className="mt-2.5 rounded-xl border border-white/[.07] bg-black/20 p-2">
          <div className="mb-1.5 flex items-center justify-between gap-1.5">
            <span className={clsx('truncate text-[9px] font-extrabold', toneClass[conditionInfo.tone])}>{conditionInfo.label}</span>
            <span className="font-mono text-[10px] font-black tabular-nums text-white/80">{condition}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.i
              initial={false}
              animate={{ width: `${condition}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 22 }}
              className="block h-full rounded-full"
              style={{ background: condition < 35 ? 'linear-gradient(90deg,#fb7185,#fbbf24)' : condition < 70 ? 'linear-gradient(90deg,#fbbf24,#facc15)' : 'linear-gradient(90deg,#34d399,#67e8f9)' }}
            />
          </div>
        </div>

        {(price !== undefined || footer) && (
          <div className="mt-2.5 flex min-h-9 items-center justify-between gap-1.5 border-t border-white/[.08] pt-2">
            {price !== undefined && <div className="min-w-0">
              <div className="font-mono text-[16px] font-black leading-none text-white">{Math.round(price)} <span className="text-[9px] font-bold text-white/40">Br</span></div>
              {margin !== null && <div className={clsx('mt-1 truncate font-mono text-[8px] font-bold', margin >= 0 ? 'text-emerald-300' : 'text-rose-300')}>{margin >= 0 ? 'Прибыль' : 'Убыток'} {margin >= 0 ? '+' : '−'}{Math.abs(margin)} Br</div>}
            </div>}
            {footer && <div className="ml-auto flex shrink-0 items-center gap-1">{footer}</div>}
          </div>
        )}
      </div>
    </motion.div>
  );
}
