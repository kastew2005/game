import { motion } from 'framer-motion';
import clsx from 'clsx';
import { model, CLASS_SHORT, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
import { conditionLabel } from '../game/economy';
import { useTilt } from '../hooks/useTilt';
import { useUi } from '../ui/uiStore';
import { DeviceArt } from './DeviceArt';
import type { Device } from '../game/types';

/* ============================================================
   КАРТОЧКА УСТРОЙСТВА. Tilt + фольга на редких + shared-element
   (layoutId) при открытии осмотра.
   ============================================================ */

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
  const rare = m.rarity === 'epic' || m.rarity === 'legend';
  const { ref, style, handlers } = useTilt(small ? 6 : 12);
  const setInspect = useUi((s) => s.setInspect);
  const hidden = device.faults.filter((f) => !device.known.includes(f)).length;

  return (
    <motion.div
      ref={ref as React.Ref<HTMLDivElement>}
      layoutId={`dev-${device.uid}`}
      layout
      style={style}
      {...handlers}
      onClick={onClick ?? (() => setInspect(device.uid))}
      className={clsx(
        'card-device p-3 text-left tap-pop',
        small ? 'w-full' : 'w-full',
        dim && 'opacity-55 grayscale-[0.35]',
        className,
      )}
      whileHover={{ y: -2 }}
      transition={{ layout: { type: 'spring', stiffness: 380, damping: 32 } }}
    >
      {rare && <span className="foil" />}
      <span className="holo-line" />
      <div className="relative flex items-start gap-3" style={{ transform: 'translateZ(24px)' }}>
        <div className={clsx('relative shrink-0', small ? 'h-16 w-10' : 'h-[86px] w-[52px]')}>
          <DeviceArt device={device} className="h-full w-full" steam={device.condition > 85 && rare} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="chip" style={{ color: RARITY_COLOR[m.rarity], borderColor: `${RARITY_COLOR[m.rarity]}55` }}>
              {CLASS_SHORT[m.class]} · {small ? RARITY_LABEL[m.rarity].slice(0, 6) : RARITY_LABEL[m.rarity]}
            </span>
            {device.frankenstein && <span className="chip">🧟</span>}
            {!device.authentic && device.known.includes('fake') && <span className="chip text-blood">подделка</span>}
          </div>
          <div className={clsx('mt-1 truncate font-extrabold leading-tight', small ? 'text-[13px]' : 'text-[15px]')}>
            {m.brand} <span className="opacity-70">{m.name}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] opacity-70">
            <span className={clsx('font-bold', toneClass[cl.tone])}>{cl.label}</span>
            <span className="font-mono tabular-nums">{device.condition}%</span>
            {hidden > 0 && <span className="text-amber">🔍 {hidden}</span>}
          </div>
          <div className="bar mt-1.5">
            <i style={{ width: `${device.condition}%`, background: `linear-gradient(90deg, #4cc2ff, ${cl.tone === 'dead' ? '#ff5d73' : '#5fd0a8'})` }} />
          </div>
        </div>
      </div>

      {(price !== undefined || footer) && (
        <div className="relative mt-2.5 flex items-end justify-between gap-2 text-[12px]">
          {price !== undefined && (
            <div>
              <div className="font-mono text-[16px] font-extrabold leading-none">{Math.round(price)} Br</div>
              {cost !== undefined && cost > 0 && (
                <div className={clsx('mt-0.5 font-mono text-[11px]', price >= cost ? 'text-mint' : 'text-blood')}>
                  {price >= cost ? '+' : '−'}
                  {Math.abs(Math.round(price - cost))} Br маржа
                </div>
              )}
            </div>
          )}
          <div className="opacity-80">{footer}</div>
        </div>
      )}
    </motion.div>
  );
}
