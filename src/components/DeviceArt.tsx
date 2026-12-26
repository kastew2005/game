import { memo } from 'react';
import { model } from '../game/data/devices';
import type { Device, PartKey } from '../game/types';

interface Props {
  device: Device;
  explode?: number;
  highlight?: PartKey | null;
  className?: string;
  steam?: boolean;
}

const shade = (hex: string, amount: number) => {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.max(0, Math.min(255, ((value >> shift) & 255) + amount));
  return '#' + [channel(16), channel(8), channel(0)].map((v) => v.toString(16).padStart(2, '0')).join('');
};

function DeviceArtBase({ device, explode = 0, highlight = null, className, steam = false }: Props) {
  const m = model(device.modelId);
  const accent = m.color;
  const body = device.frankenstein ? shade(accent, -28) : accent;
  const dark = shade(body, -82);
  const light = shade(body, 72);
  const id = 'device-' + m.id + '-' + device.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(-8);
  const glow = (part: PartKey) => highlight === part;
  const crack = device.stats.case < 48;
  const dirt = device.stats.clean < 48;
  const swollen = device.faults.includes('swollen');
  const dx = explode * 18;
  const dy = explode * 12;
  const shellStroke = glow('case') ? '#67e8f9' : '#080d18';
  const led = device.condition > 65 ? '#66e6b5' : device.condition > 28 ? '#ffbd62' : '#ff647c';
  const shell = 'url(#' + id + '-shell)';
  const metal = 'url(#' + id + '-metal)';
  const glass = 'url(#' + id + '-glass)';
  const liquid = 'url(#' + id + '-liquid)';
  const screen = 'url(#' + id + '-screen)';
  const glowFilter = 'url(#' + id + '-glow)';
  const shadowFilter = 'url(#' + id + '-shadow)';
  const transition = 'transform .45s cubic-bezier(.2,1.3,.3,1)';

  return (
    <svg viewBox="0 0 120 210" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id + '-shell'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} /><stop offset=".34" stopColor={body} /><stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={id + '-metal'} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#526078" /><stop offset=".22" stopColor="#edf4ff" /><stop offset=".52" stopColor="#8998b2" /><stop offset=".78" stopColor="#f5f8ff" /><stop offset="1" stopColor="#46536b" />
        </linearGradient>
        <linearGradient id={id + '-glass'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dff7ff" stopOpacity=".46" /><stop offset=".5" stopColor="#7cc9ed" stopOpacity=".12" /><stop offset="1" stopColor="#081526" stopOpacity=".72" />
        </linearGradient>
        <linearGradient id={id + '-liquid'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe7a0" /><stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id={id + '-screen'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1c4560" /><stop offset="1" stopColor="#07111f" />
        </linearGradient>
        <filter id={id + '-shadow'} x="-60%" y="-40%" width="220%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
        <filter id={id + '-glow'} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.5" /></filter>
      </defs>

      <ellipse cx="60" cy="198" rx="34" ry="5" fill="#000" opacity=".42" filter={shadowFilter} />

      {m.class === 'disposable' && (
        <g>
          <g style={{ transform: 'translate(' + (-dx * .25) + 'px,' + (-dy * .2) + 'px)', transition }}>
            <path d="M43 32 Q43 23 52 21 H68 Q77 23 77 32 V181 Q77 193 65 195 H55 Q43 193 43 181Z" fill={shell} stroke={shellStroke} strokeWidth="3" />
            <path d="M48 42 Q49 34 56 33 H62 V181 Q55 186 49 179Z" fill="#fff" opacity=".13" />
            <path d="M44 164 Q60 170 76 164 V183 Q76 193 65 195 H55 Q44 193 44 183Z" fill={dark} opacity=".68" />
            <path d="M48 183 H72" stroke={metal} strokeWidth="2" opacity=".75" />
            <rect x="48" y="12" width="24" height="17" rx="7" fill={dark} stroke="#080d18" strokeWidth="2.5" />
            <rect x="52" y="5" width="16" height="12" rx="5" fill={metal} />
            <rect x="51" y="78" width="18" height="36" rx="7" fill="#081322" opacity=".7" stroke="#fff" strokeOpacity=".2" />
            {m.tags.includes('экран') && <g><rect x="51" y="82" width="18" height="25" rx="4" fill={screen} stroke="#bceaff" strokeOpacity=".45" /><text x="60" y="97" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#9cecff">{m.puffs >= 1000 ? Math.round(m.puffs / 1000) + 'K' : m.puffs}</text></g>}
            {m.tags.includes('rgb') && <path d="M48 124 Q60 132 72 124" fill="none" stroke={accent} strokeWidth="3" filter={glowFilter} />}
            <path d="M47 145 Q60 150 73 145" stroke="#fff" strokeOpacity=".18" strokeWidth="1.5" />
          </g>
          <g style={{ transform: 'translate(' + (dx * .2) + 'px,' + (-dy) + 'px)', transition }}>
            <rect x="48" y="25" width="24" height="9" rx="4" fill={metal} opacity=".9" />
          </g>
        </g>
      )}

      {m.class === 'pod' && (
        <g>
          <g style={{ transform: 'translate(' + (-dx * .3) + 'px,' + (dy * .15) + 'px)', transition }}>
            <path d="M39 69 Q39 59 49 57 H71 Q81 59 81 69 V180 Q81 193 68 194 H52 Q39 193 39 180Z" fill={shell} stroke={shellStroke} strokeWidth="3" />
            <path d="M44 78 Q45 69 52 68 H57 V182 Q49 184 44 177Z" fill="#fff" opacity=".14" />
            <path d="M41 164 Q60 170 79 164 V182 Q79 193 67 194 H53 Q41 193 41 182Z" fill={dark} opacity=".65" />
            <rect x="48" y="119" width="24" height="27" rx="8" fill="#0a1422" stroke="#fff" strokeOpacity=".16" />
            <circle cx="60" cy="132" r="4" fill={accent} opacity=".9" />
            <rect x="53" y="151" width="14" height="3" rx="1.5" fill="#fff" opacity=".24" />
            <circle cx="60" cy="177" r="3" fill={led} />
          </g>
          <g style={{ transform: 'translate(' + (dx * .45) + 'px,' + (-dy * 1.15) + 'px)', transition }}>
            <path d="M45 18 Q45 10 53 8 H67 Q75 10 75 18 L72 66 Q71 73 64 75 H56 Q49 73 48 66Z" fill={glass} stroke={metal} strokeWidth="2.5" />
            <path d="M49 49 Q60 53 71 49 L70 65 Q69 71 63 72 H57 Q51 71 50 65Z" fill={liquid} opacity=".82" />
            <path d="M51 18 Q53 13 57 13 L55 60" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".3" />
            <path d="M51 8 Q60 3 69 8 L67 16 H53Z" fill={dark} stroke="#080d18" strokeWidth="2" />
            <rect x="55" y="2" width="10" height="8" rx="4" fill={metal} />
          </g>
          {m.tags.includes('подсветка') && <ellipse cx="60" cy="91" rx="25" ry="5" fill={accent} opacity=".3" filter={glowFilter} />}
        </g>
      )}

      {m.class === 'mod' && (
        <g>
          <g style={{ transform: 'translate(' + (-dx * .45) + 'px,' + (dy * .45) + 'px)', transition }}>
            <path d="M28 75 Q28 65 39 63 H81 Q92 65 92 77 V177 Q92 190 79 192 H41 Q28 190 28 177Z" fill={shell} stroke={shellStroke} strokeWidth="3" />
            <path d="M34 83 Q35 70 45 70 H51 V181 Q39 184 34 174Z" fill="#fff" opacity=".14" />
            <path d="M31 158 Q60 166 89 158 V179 Q89 190 78 191 H42 Q31 190 31 179Z" fill={dark} opacity=".6" />
            <rect x="42" y="91" width="36" height="25" rx="5" fill={screen} stroke="#d8efff" strokeOpacity=".55" strokeWidth="1.5" />
            <text x="60" y="107" textAnchor="middle" fontSize="10" fontFamily="monospace" fontWeight="bold" fill="#8de5ff">{Math.round(device.stats.coil * 1.8 + 8)}W</text>
            <circle cx="60" cy="130" r="5" fill={metal} stroke="#111827" strokeWidth="2" />
            <circle cx="60" cy="151" r="3" fill={led} />
            <rect x="36" y="174" width="48" height="5" rx="2.5" fill="#fff" opacity=".12" />
            <path d="M31 80 L89 80" stroke="#fff" strokeOpacity=".22" />
          </g>
          <g style={{ transform: 'translate(' + (dx * .35) + 'px,' + (-dy * 1.1) + 'px)', transition }}>
            <rect x="48" y="34" width="24" height="34" rx="8" fill={glass} stroke={metal} strokeWidth="2.5" />
            <path d="M50 54 H70 V62 Q70 66 66 66 H54 Q50 66 50 62Z" fill={liquid} opacity=".82" />
            <path d="M52 39 V59" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".3" />
            <rect x="45" y="27" width="30" height="9" rx="4" fill={metal} stroke="#263246" strokeWidth="1" />
            <rect x="53" y="17" width="14" height="12" rx="5" fill={dark} stroke="#080d18" strokeWidth="2" />
            <rect x="56" y="12" width="8" height="8" rx="3" fill={metal} />
          </g>
          {m.tags.includes('два аккумулятора') && <path d="M34 184 H86" stroke={accent} strokeWidth="2" opacity=".8" />}
        </g>
      )}

      {/* Индивидуальные заводские элементы: модель узнаётся не только по цвету. */}
      {m.id === 'blin-bar-900' && <g><path d="M45 55 H75 M45 61 H75 M45 67 H75" stroke="#fff" strokeOpacity=".22" strokeWidth="1.5" /><rect x="53" y="119" width="14" height="24" rx="6" fill="#fff" opacity=".1" /></g>}
      {m.id === 'hvost-mellon' && <g><path d="M45 48 Q60 57 75 48" fill="none" stroke="#fff" strokeWidth="2" opacity=".5" /><path d="M48 157 L72 157" stroke="#fff" strokeWidth="2" opacity=".35" /></g>}
      {m.id === 'hurricane-5k' && <g><path d="M43 73 L77 73 M43 78 L77 78" stroke="#fff" strokeOpacity=".22" /><rect x="47" y="121" width="26" height="13" rx="4" fill="#07111f" opacity=".45" /><text x="60" y="130" textAnchor="middle" fontSize="6" fill="#dff7ff">5000</text></g>}
      {m.id === 'snezhok-12k' && <g><path d="M44 38 L76 38" stroke="#fff" strokeWidth="2" opacity=".6" /><circle cx="49" cy="139" r="3" fill="#fff" opacity=".65" /><circle cx="71" cy="139" r="3" fill="#fff" opacity=".65" /><path d="M47 151 Q60 158 73 151" fill="none" stroke={accent} strokeWidth="3" /></g>}
      {m.id === 'edinyachka-cccp' && <g><path d="M44 44 H76 V160 H44Z" fill="none" stroke={metal} strokeWidth="2" /><circle cx="60" cy="99" r="13" fill="none" stroke={metal} strokeWidth="2" /><path d="M60 88 L63 98 L60 110 L57 98Z" fill={metal} /><circle cx="60" cy="99" r="3" fill="#ffb347" /><path d="M48 169 H72" stroke={metal} strokeWidth="3" /></g>}
      {m.id === 'podik-mini' && <g><path d="M43 93 Q60 99 77 93" fill="none" stroke="#fff" strokeWidth="2" opacity=".35" /><rect x="47" y="158" width="26" height="7" rx="3" fill="#fff" opacity=".12" /></g>}
      {m.id === 'oblaiko-2' && <g><path d="M43 105 Q60 111 77 105" fill="none" stroke="#fff" strokeWidth="2" opacity=".45" /><circle cx="60" cy="160" r="8" fill="none" stroke={accent} strokeWidth="2" opacity=".8" /></g>}
      {m.id === 'druzi-aaa' && <g><rect x="46" y="88" width="28" height="62" rx="7" fill="#111827" opacity=".32" stroke={metal} strokeWidth="1.5" /><path d="M51 94 V143 M69 94 V143" stroke="#fff" strokeOpacity=".3" strokeWidth="2" /><text x="60" y="124" textAnchor="middle" fontSize="7" fill="#fff">AA</text></g>}
      {m.id === 'meshline-pro' && <g><path d="M45 84 H75 V91 H45Z" fill={metal} opacity=".7" /><path d="M48 158 H72" stroke={metal} strokeWidth="3" /><circle cx="60" cy="165" r="4" fill={accent} /></g>}
      {m.id === 'blink-pod-x' && <g><rect x="45" y="91" width="30" height="16" rx="4" fill={screen} stroke={accent} strokeWidth="1.5" /><path d="M49 99 H71" stroke="#baf4ff" strokeWidth="2" /><path d="M45 159 Q60 169 75 159" fill="none" stroke={accent} strokeWidth="3" filter={glowFilter} /></g>}
      {m.id === 'zeus-pod-2019' && <g><path d="M45 82 L75 82 L72 89 H48Z" fill={metal} /><circle cx="60" cy="160" r="10" fill="none" stroke={metal} strokeWidth="2" /><path d="M60 152 V168 M52 160 H68" stroke={metal} strokeWidth="1.5" /></g>}
      {m.id === 'garazh-60w' && <g><path d="M34 76 L86 76" stroke={metal} strokeWidth="3" /><path d="M36 162 H84" stroke="#fff" strokeOpacity=".18" strokeWidth="3" /><rect x="35" y="119" width="7" height="26" rx="3" fill={dark} /></g>}
      {m.id === 'torpedo-80' && <g><path d="M45 73 Q60 65 75 73 V181 Q60 189 45 181Z" fill="none" stroke={metal} strokeWidth="2.5" /><path d="M48 82 H72 M48 171 H72" stroke={metal} strokeWidth="3" /><circle cx="60" cy="135" r="8" fill="none" stroke={accent} strokeWidth="2" /></g>}
      {m.id === 'voltmax-220' && <g><path d="M34 84 H86" stroke={metal} strokeWidth="3" /><rect x="35" y="120" width="50" height="9" rx="3" fill="#050b13" opacity=".7" /><path d="M40 124 H80" stroke={accent} strokeWidth="2" /><circle cx="39" cy="148" r="3" fill={metal} /><circle cx="81" cy="148" r="3" fill={metal} /></g>}
      {m.id === 'kubtanka-150' && <g><path d="M32 79 L88 79 L84 88 H36Z" fill={metal} opacity=".85" /><path d="M34 166 L86 166" stroke={accent} strokeWidth="3" /><rect x="36" y="137" width="48" height="8" rx="3" fill="#fff" opacity=".1" /></g>}
      {m.id === 'monolith-300' && <g><path d="M30 74 L90 74 L90 180 Q90 194 76 194 H44 Q30 194 30 180Z" fill="none" stroke={metal} strokeWidth="2" /><rect x="38" y="83" width="44" height="5" rx="2" fill={accent} /><path d="M39 162 H81" stroke={metal} strokeWidth="3" /><circle cx="60" cy="143" r="8" fill="none" stroke={metal} strokeWidth="2" /><path d="M60 136 V150 M53 143 H67" stroke={accent} strokeWidth="2" /></g>}

      {dirt && <g opacity=".18" fill="#080d18"><circle cx="39" cy="105" r="4" /><circle cx="78" cy="145" r="5" /><circle cx="48" cy="173" r="3" /></g>}
      {crack && <path d="M37 84 l8 17 -5 12 10 15 -4 13" fill="none" stroke="#080d18" strokeWidth="2.2" strokeLinecap="round" opacity=".82" />}
      {swollen && <path d="M35 145 Q60 137 85 145" fill="none" stroke="#ff647c" strokeWidth="3" opacity=".85" />}
      {glow('battery') && <rect x="34" y="124" width="52" height="44" rx="10" fill="none" stroke="#67e8f9" strokeWidth="2.5" />}
      {glow('board') && <rect x="36" y="86" width="48" height="48" rx="8" fill="none" stroke="#67e8f9" strokeWidth="2.5" />}
      {glow('coil') && <circle cx="60" cy="44" r="19" fill="none" stroke="#67e8f9" strokeWidth="2.5" />}
      {glow('liquid') && <rect x="43" y="35" width="34" height="38" rx="9" fill="none" stroke="#67e8f9" strokeWidth="2.5" />}
      <circle cx="60" cy="198" r="2.5" fill={led} />
      <circle cx="60" cy="198" r="7" fill={led} opacity=".25" filter={glowFilter} />

      {steam && <g fill="none" stroke="#d8f1ff" strokeWidth="3" strokeLinecap="round" opacity=".55">
        <path d="M51 4 C42 -4 57 -7 50 -15" className="steam" />
        <path d="M65 3 C57 -5 72 -9 65 -17" className="steam" style={{ animationDelay: '.45s' }} />
      </g>}
    </svg>
  );
}

export const DeviceArt = memo(DeviceArtBase);
