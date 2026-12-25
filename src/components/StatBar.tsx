import { motion } from 'framer-motion';
import clsx from 'clsx';
import { PART_ICON, PART_LABEL } from '../game/data/faults';
import type { PartKey } from '../game/types';

export const statColor = (v: number) => (v >= 75 ? '#5fd0a8' : v >= 45 ? '#ffb347' : '#ff5d73');

export function StatBar({
  part,
  value,
  unknown = false,
  pulse = false,
  compact = false,
}: {
  part: PartKey;
  value: number;
  unknown?: boolean;
  pulse?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={clsx('flex items-center gap-2', compact ? 'text-[11px]' : 'text-xs')}>
      <span className="w-4 shrink-0 text-center opacity-80">{PART_ICON[part]}</span>
      <span className={clsx('shrink-0 font-semibold uppercase tracking-wide opacity-70', compact ? 'w-14' : 'w-20')}>
        {PART_LABEL[part]}
      </span>
      <div className={clsx('bar flex-1', pulse && 'pulse-bar', compact && 'h-[4px]')}>
        <motion.i
          initial={false}
          animate={{ width: unknown ? 6 : `${value}%`, opacity: unknown ? 0.3 : 1 }}
          transition={{ type: 'spring', stiffness: 210, damping: 24 }}
          style={{ background: `linear-gradient(90deg, ${statColor(value)}88, ${statColor(value)})` }}
        />
      </div>
      <span className={clsx('w-8 shrink-0 text-right font-mono tabular-nums', unknown ? 'opacity-40' : '')} style={{ color: unknown ? undefined : statColor(value) }}>
        {unknown ? '??' : value}
      </span>
    </div>
  );
}

export function RingStat({ value, size = 54, label }: { value: number; size?: number; label?: string }) {
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.1)" strokeWidth="5" fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={statColor(value)}
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
          initial={false}
          animate={{ strokeDashoffset: circ - (circ * value) / 100 }}
          transition={{ type: 'spring', stiffness: 180, damping: 22 }}
          strokeDasharray={circ}
        />
      </svg>
      <div className="absolute text-center leading-none">
        <div className="text-[15px] font-extrabold tabular-nums" style={{ color: statColor(value) }}>
          {Math.round(value)}
        </div>
        {label && <div className="text-[8px] uppercase tracking-wide opacity-60">{label}</div>}
      </div>
    </div>
  );
}
