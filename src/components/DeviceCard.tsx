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
  good: 'text-mint',
  ok: 'text-ice',
  bad: 'text-amber',
  dead: 'text-blood',
} as const;

export function DeviceCard({ device, price, cost, onClick, footer, className, small = false, dim = false }: Props) {
  const m = model(device.modelId);
  const cl = conditionLabel(device.condition);
  const rarity = RARITY_COLOR[m.rarity];
  const rare = m.rarity === 'epic' || m.rarity === 'legend';
  const { ref, style, handlers } = useTilt(small ? 4 : 8);
  const setInspect = useUi((s) => s.setInspect);
  const hidden = device.faults.filter((f) => !device.known.includes(f)).length;
  const wear = device.condition < 35 ? 'КРИТИЧНО' : device.condition < 65 ? 'ИЗНОС' : 'СОХРАНЁН';
  const margin = price !== undefined && cost !== undefined && cost > 0 ? Math.round(price - cost) : null;

  return (
    <motion.div
      ref={ref as React.Ref<HTMLDivElement>}
      layoutId={`dev-${device.uid}`}
      layout
      style={style}
      {...handlers}
      onClick={onClick ?? (() => setInspect(device.uid))}
      className={clsx('card-device group relative overflow-hidden p-2.5 text-left tap-pop', dim && 'opacity-55 grayscale-[0.35]', className)}
      whileHover={{ y: -3, scale: 1.012 }}
      whileTap={{ scale: 0.985 }}
      transition={{ layout: { type: 'spring', stiffness: 380, damping: 32 } }}
    >
      <span className="pointer-events-none absolute inset-0 opacity-80" style={{ background: `radial-gradient(100% 70% at 50% 0%, ${rarity}22, transparent 75%)` }} />
      <span className="holo-line" />
      {rare && <span className="foil" />}
      <div className="relative">
        <div className="mb-1.5 flex items-center justify-between gap-1">
          <span className="chip truncate" style={{ color: rarity, borderColor: `${rarity}66`, background: `${rarity}12` }}>
            {CLASS_SHORT[m.class]} · {small ? RARITY_LABEL[m.rarity].slice(0, 6) : RARITY_LABEL[m.rarity]}
          </span>
          {m.discontinued && <span className="shrink-0 text-[9px] font-black tracking-wide text-amber">ВИНТАЖ</span>}
          {device.frankenstein && <span className="chip">🧟</span>}
        </div>

        <div className={clsx('relative mx-auto flex items-center justify-center overflow-hidden rounded-2xl border border-white/8', small ? 'h-[86px] w-full' : 'h-[112px] w-full')}
          style={{ background: `radial-gradient(ellipse at 50% 45%, ${m.color}25, rgba(3,8,18,.18) 68%)` }}>
          <div className="pointer-events-none absolute bottom-2 h-3 w-16 rounded-full bg-black/55 blur-md" />
          <div className={clsx('relative z-10', small ? 'h-[78px] w-[48px]' : 'h-[104px] w-[64px]')}>
            <DeviceArt device={device} className="h-full w-full" steam={device.condition > 85 && rare} />
          </div>
          {device.condition < 35 && <span className="absolute right-1 top-1 rounded-md bg-blood/80 px-1.5 py-0.5 text-[8px] font-black tracking-wider">БРАК</span>}
          {!device.authentic && device.known.includes('fake') && <span className="absolute bottom-1 right-1 rounded-md bg-blood/80 px-1.5 py-0.5 text-[8px] font-black">FAKE</span>}
        </div>

        <div className="mt-2 min-w-0">
          <div className="truncate text-[10px] font-bold uppercase tracking-[.13em] opacity-45">{m.brand}</div>
          <div className="truncate text-[13px] font-black leading-tight">{m.name}</div>
          <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
            <span className={clsx('font-bold', toneClass[cl.tone])}>{cl.label}</span>
            <span className="font-mono font-bold tabular-nums">{device.condition}%</span>
            {hidden > 0 && <span className="text-amber">🔍 {hidden}</span>}
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
            <i className="block h-full rounded-full transition-all" style={{ width: `${device.condition}%`, background: `linear-gradient(90deg, ${device.condition < 35 ? '#ff5d73' : '#4cc2ff'}, ${device.condition < 35 ? '#ff9a6b' : '#5fd0a8'})` }} />
          </div>
        </div>

        {(price !== undefined || footer) && (
          <div className="mt-2 flex min-h-7 items-end justify-between gap-1 border-t border-white/8 pt-2">
            {price !== undefined && <div className="min-w-0">
              <div className="font-mono text-[15px] font-black leading-none">{Math.round(price)} <span className="text-[10px] opacity-55">Br</span></div>
              {margin !== null && <div className={clsx('mt-0.5 truncate font-mono text-[9px]', margin >= 0 ? 'text-mint' : 'text-blood')}>{margin >= 0 ? '+' : '−'}{Math.abs(margin)} Br маржа</div>}
            </div>}
            <div className="ml-auto">{footer}</div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
