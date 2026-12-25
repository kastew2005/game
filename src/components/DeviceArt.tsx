import { memo } from 'react';
import { model } from '../game/data/devices';
import type { Device, PartKey } from '../game/types';

/* ============================================================
   РЕНДЕР УСТРОЙСТВА. Процедурный SVG по классу/цвету/состоянию:
   слоями (корпус → батарея → плата → испаритель → жидкость),
   с «разбором» на столе ремонта и грязью/трещинами по статам.
   ============================================================ */

interface Props {
  device: Device;
  explode?: number; // 0..1 — слои расходятся
  highlight?: PartKey | null;
  className?: string;
  steam?: boolean;
}

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};

function DeviceArtBase({ device, explode = 0, highlight = null, className, steam = false }: Props) {
  const m = model(device.modelId);
  const c = m.color;
  const body = device.frankenstein ? shade(c, -30) : c;
  const dark = shade(body, -70);
  const light = shade(body, 60);
  const id = m.id + device.uid.slice(-3);
  const dx = explode * 26;
  const dy = explode * 14;
  const glow = (part: PartKey) => (highlight === part ? 1 : 0);
  const crack = device.stats.case < 55;
  const dirt = device.stats.clean < 55;
  const swollen = device.faults.includes('swollen');

  return (
    <svg viewBox="0 0 120 210" className={className} style={{ overflow: 'visible' }} aria-hidden>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.5" stopColor={body} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`metal-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#eef4ff" />
          <stop offset="0.45" stopColor="#8d9bb5" />
          <stop offset="1" stopColor="#dfe7f5" />
        </linearGradient>
        <linearGradient id={`liq-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
        <filter id={`soft-${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      {/* ------- СЛОЙ 1: корпус ------- */}
      <g style={{ transform: `translate(${-dx * 0.4}px, ${-dy * 0.2}px)`, transition: 'transform .5s cubic-bezier(.22,1.4,.36,1)' }}>
        <rect x="24" y="26" width="72" height="168" rx="24" fill={`url(#g-${id})`} stroke="#05080f" strokeWidth="3" />
        <rect
          x="24"
          y="26"
          width="72"
          height="168"
          rx="24"
          fill="none"
          stroke={glow('case') ? '#22d3ee' : 'transparent'}
          strokeWidth="3"
        />
        {/* блик */}
        <path d="M34 40 q6 -8 14 -8 l-4 150 q-9 0 -12 -10z" fill="#fff" opacity="0.16" />
        {crack && (
          <path
            d={`M${46 + (device.stats.case % 7)} 42 l6 26 l-8 18 l10 30 l-6 22`}
            stroke="#05080f"
            strokeWidth="2"
            fill="none"
            opacity="0.75"
          />
        )}
        {dirt &&
          [...Array(4)].map((_, i) => (
            <ellipse
              key={i}
              cx={40 + ((i * 37 + device.stats.clean * 3) % 46)}
              cy={60 + ((i * 53 + device.stats.case) % 110)}
              rx={6 + (i % 3) * 3}
              ry={4 + (i % 2) * 3}
              fill="#0b1220"
              opacity={0.28}
            />
          ))}
      </g>

      {/* ------- СЛОЙ 2: мундштук / бак ------- */}
      <g style={{ transform: `translate(${dx * 0.2}px, ${-dy * 1.6}px)`, transition: 'transform .5s cubic-bezier(.22,1.4,.36,1)' }}>
        <rect x="42" y="8" width="36" height="26" rx="10" fill={dark} stroke="#05080f" strokeWidth="3" />
        <rect x="50" y="2" width="20" height="12" rx="6" fill={m.class === 'mod' ? `url(#metal-${id})` : shade(dark, 20)} />
        {m.class === 'mod' && (
          <>
            <rect x="34" y="34" width="52" height="30" rx="10" fill="#0d1526" stroke="#05080f" strokeWidth="2" />
            <rect x="40" y="40" width="40" height="18" rx="5" fill={device.stats.board > 40 ? '#123' : '#0a0f18'} />
            {device.stats.board > 40 && (
              <text x="60" y="54" textAnchor="middle" fontSize="10" fill="#4cc2ff" fontFamily="monospace">
                {Math.round(device.stats.coil * 0.6 + 8)}W
              </text>
            )}
          </>
        )}
      </g>

      {/* ------- СЛОЙ 3: жидкость ------- */}
      <g style={{ transform: `translate(${dx * 0.9}px, ${dy * 0.4}px)`, transition: 'transform .5s cubic-bezier(.22,1.4,.36,1)' }}>
        <rect x="36" y="96" width="48" height="66" rx="16" fill="#0b1224" opacity="0.85" stroke={`url(#metal-${id})`} strokeWidth="1.5" />
        <path
          d={`M40 ${160 - (device.stats.liquid * 0.56)} h40 v${Math.max(4, device.stats.liquid * 0.56)} a12 12 0 0 1 -12 0 h-16 a12 12 0 0 1 -12 0 z`}
          fill={`url(#liq-${id})`}
          opacity="0.9"
        />
        <rect x="40" y="96" width="6" height="66" rx="3" fill="#fff" opacity="0.18" />
        <rect x="36" y="96" width="48" height="66" rx="16" fill="none" stroke={glow('liquid') ? '#22d3ee' : 'transparent'} strokeWidth="2.5" />
      </g>

      {/* ------- СЛОЙ 4: батарея ------- */}
      <g style={{ transform: `translate(${dx * 1.5}px, ${dy * 1.4}px)`, transition: 'transform .5s cubic-bezier(.22,1.4,.36,1)' }}>
        <rect
          x="42"
          y={swollen ? 122 : 128}
          width="36"
          height={swollen ? 52 : 46}
          rx="8"
          fill={swollen ? '#7a2b3a' : '#1b2b45'}
          stroke={glow('battery') ? '#22d3ee' : '#05080f'}
          strokeWidth="2.5"
        />
        <rect x="48" y={swollen ? 116 : 122} width="24" height="6" rx="3" fill={`url(#metal-${id})`} />
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x="48"
            y={134 + i * 10}
            width={Math.max(4, (device.stats.battery / 100) * 24)}
            height="4"
            rx="2"
            fill={device.stats.battery > 60 ? '#5fd0a8' : device.stats.battery > 30 ? '#ffb347' : '#ff5d73'}
            opacity="0.9"
          />
        ))}
      </g>

      {/* ------- СЛОЙ 5: плата + испаритель ------- */}
      <g style={{ transform: `translate(${-dx * 1.2}px, ${dy * 2.2}px)`, transition: 'transform .5s cubic-bezier(.22,1.4,.36,1)' }}>
        <rect x="30" y="74" width="26" height="20" rx="5" fill="#123a2c" stroke={glow('board') ? '#22d3ee' : '#05080f'} strokeWidth="2" />
        <circle cx="38" cy="82" r="2.4" fill="#ffd166" />
        <circle cx="48" cy="88" r="2" fill="#4cc2ff" />
        <g opacity={device.stats.coil > 45 ? 1 : 0.6}>
          <path
            d="M70 104 q6 -6 0 -12 q-6 -6 0 -12"
            stroke={device.stats.coil > 35 ? '#cfd8e8' : '#6b5a4a'}
            strokeWidth="3"
            fill="none"
          />
          <rect x="64" y="104" width="14" height="12" rx="3" fill="#232f4a" stroke={glow('coil') ? '#22d3ee' : '#05080f'} strokeWidth="2" />
        </g>
      </g>

      {/* диод состояния */}
      <circle
        cx="60"
        cy="176"
        r="4.5"
        fill={device.condition > 60 ? '#5fd0a8' : device.condition > 25 ? '#ffb347' : '#ff5d73'}
        className={device.condition > 60 ? '' : 'breathe'}
      />
      <circle
        cx="60"
        cy="176"
        r="9"
        fill={device.condition > 60 ? '#5fd0a8' : '#ffb347'}
        opacity="0.25"
        filter={`url(#soft-${id})`}
      />

      {/* пар из мундштука */}
      {steam && (
        <g opacity="0.5">
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={52 + i * 8} cy={4} r={5 + i * 2} fill="#cfe8ff" className="steam" style={{ animationDelay: `${i * 0.5}s` }} />
          ))}
        </g>
      )}
    </svg>
  );
}

export const DeviceArt = memo(DeviceArtBase);
