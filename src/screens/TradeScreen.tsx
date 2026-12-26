import { useState } from 'react';
import { motion } from 'framer-motion';
import { SalesScreen } from './SalesScreen';
import { ShopScreen } from './ShopScreen';

/** Единый торговый раздел: продажи и снабжение собраны под одной вкладкой. */
export function TradeScreen() {
  const [section, setSection] = useState<'sales' | 'shop'>('sales');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3 pt-2">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div>
            <div className="text-[9px] font-black uppercase tracking-[.2em] text-white/40">ЕДИНЫЙ ЦЕНТР</div>
            <h2 className="text-[18px] font-black tracking-tight">Торговля и снабжение</h2>
          </div>
          <span className="rounded-xl border border-white/10 bg-white/[.04] px-2.5 py-1.5 text-[10px] font-bold text-white/55">2 раздела</span>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-black/25 p-1">
          {([
            { id: 'sales', label: '🤝 Продажи', hint: 'Покупатели и сделки' },
            { id: 'shop', label: '🛒 Магазин', hint: 'Запчасти и улучшения' },
          ] as const).map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-pressed={active}
                title={item.hint}
                className={`relative min-h-10 rounded-xl px-3 py-2 text-[12px] font-extrabold transition-colors tap-pop ${active ? 'bg-white/[.12] text-white shadow-inner' : 'text-white/45 hover:text-white/75'}`}
              >
                {active && <motion.span layoutId="trade-tab-indicator" className="absolute inset-0 -z-0 rounded-xl border border-amber-200/20" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                <span className="relative">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="min-h-0 flex-1">
        {section === 'sales' ? <SalesScreen /> : <ShopScreen />}
      </div>
    </div>
  );
}
