import { motion } from 'framer-motion';
import clsx from 'clsx';
import { model, CLASS_SHORT, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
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
  const cl = conditionLabel(device.condition);
  const rarity = RARITY_COLOR[m.rarity];
  const rare = m.rarity === 'epic' || m.rarity === 'legend';
  const { ref, style, handlers } = useTilt(small ? 3 : 6);
  const setInspect = useUi((s) => s.setInspect);
  const hidden = device.faults.filter((f) => !device.known.includes(f)).length;
  const margin = price !== undefined && cost !== undefined && cost > 0 ? Math.round(price - cost) : null;

  return (
    <motion.div
      ref={ref as React.Ref<HTMLDivElement>}
      layoutId={`dev-${device.uid}`}
      layout
      style={style}
      {...handlers}
      onClick={onClick ?? (() => setInspect(device.uid))}
      className={clsx('group relative overflow-hidden rounded-[22px] border border-white/10 bg-slate-950/75 p-2.5 text-left shadow-[0_12px_30px_-20px_rgba(0,0,0,.95)] backdrop-blur-sm tap-pop', dim && 'opacity-55 grayscale-[.35]', className)}
      whileHover={{ y: -3, scale: 1.012, borderColor: 'rgba(125,211,252,.38)' }}
      whileTap={{ scale: .975 }}
      transition={{ layout: { type: 'spring', stiffness: 380, damping: 32 } }}
    >
      <span className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${rarity},transparent)` }} />
      <span className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full blur-3xl" style={{ background: `${rarity}22` }} />
      {rare && <span className="foil" />}
      <div className="relative">
        <div className="mb-2 flex items-center justify-between gap-1">
          <span className="max-w-[78%] truncate rounded-full border px-2 py-1 text-[8px] font-black uppercase tracking-[.12em]" style={{ color: rarity, borderColor: `${rarity}55`, background: `${rarity}12` }}>
            {CLASS_SHORT[m.class]} · {small ? RARITY_LABEL[m.rarity].slice(0, 6) : RARITY_LABEL[m.rarity]}
          </span>
          {m.discontinued ? <span className="shrink-0 text-[8px] font-black tracking-wide text-amber-200">ВИНТАЖ</span> : device.frankenstein ? <span className="text-[11px]">🧩</span> : null}
        </div>

        <div className={clsx('relative mx-auto flex w-full items-center justify-center overflow-hidden rounded-[17px] border border-white/[.07]', small ? 'h-[88px]' : 'h-[122px]')} style={{ background: `radial-gradient(ellipse at 50% 48%, ${m.color}32, rgba(2,7,17,.88) 72%)` }}>
          <div className="pointer-events-none absolute bottom-2 h-3 w-16 rounded-full bg-black/70 blur-md" />
          <div className={clsx('relative z-10 drop-shadow-[0_12px_12px_rgba(0,0,0,.55)]', small ? 'h-[80px] w-[50px]' : 'h-[112px] w-[70px]')}>
            <DeviceArt device={device} className="h-full w-full" steam={device.condition > 85 && rare} />
          </div>
          {device.condition < 35 && <span className="absolute right-1.5 top-1.5 rounded-md border border-rose-200/20 bg-rose-950/80 px-1.5 py-1 text-[7px] font-black tracking-wider text-rose-100">КРИТИЧНО</span>}
          {!device.authentic && device.known.includes('fake') && <span className="absolute bottom-1.5 right-1.5 rounded-md bg-rose-950/85 px-1.5 py-1 text-[7px] font-black text-rose-100">ПОДДЕЛКА</span>}
        </div>

        <div className="mt-2.5 min-w-0">
          <div className="truncate text-[9px] font-bold uppercase tracking-[.18em] text-white/40">{m.brand}</div>
          <div className="mt-0.5 truncate text-[13px] font-black leading-tight text-white">{m.name}</div>
          <div className="mt-2 flex items-center justify-between gap-1 text-[9px]">
            <span className={clsx('font-bold', toneClass[cl.tone])}>{cl.label}</span>
            <span className="font-mono font-bold tabular-nums text-white/75">{device.condition}%</span>
            {hidden > 0 && <span className="text-amber-200">⌕ {hidden}</span>}
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
            <motion.i initial={false} animate={{ width: `${Math.max(0, Math.min(100, device.condition))}%` }} className="block h-full rounded-full" style={{ background: `linear-gradient(90deg,${device.condition < 35 ? '#fb7185' : '#7dd3fc'},${device.condition < 35 ? '#fbbf24' : '#6ee7b7'})` }} />
          </div>
        </div>

        {(price !== undefined || footer) && (
          <div className="mt-2.5 flex min-h-8 items-end justify-between gap-1 border-t border-white/[.08] pt-2">
            {price !== undefined && <div className="min-w-0">
              <div className="font-mono text-[15px] font-black leading-none text-white">{Math.round(price)} <span className="text-[9px] font-semibold text-white/40">Br</span></div>
              {margin !== null && <div className={clsx('mt-1 truncate font-mono text-[8px] font-bold', margin >= 0 ? 'text-emerald-300' : 'text-rose-300')}>{margin >= 0 ? '+' : '−'}{Math.abs(margin)} Br маржа</div>}
            </div>}
            <div className="ml-auto">{footer}</div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
