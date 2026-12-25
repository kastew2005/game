import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { model, CLASS_SHORT, RARITY_COLOR } from '../game/data/devices';
import { fairPrice } from '../game/economy';
import { sellerFloor } from '../game/trade';
import { useGame } from '../game/store';
import { useUi } from '../ui/uiStore';
import { sfx } from '../fx/audio';
import { haptic } from '../fx/haptics';
import { Sheet } from './Sheet';
import { DeviceArt } from './DeviceArt';
import type { Lot } from '../game/types';

/* ============================================================
   ТОРГ. Ползунок предложения, реакция продавца, 3 раунда.
   Навык «Торг» и репутация двигают «дно» продавца вниз.
   ============================================================ */

export function HaggleSheet({ lot, onClose }: { lot: Lot | null; onClose: () => void }) {
  const [round, setRound] = useState(0);
  const [line, setLine] = useState<string | null>(null);
  const [mood, setMood] = useState(0);
  const [offer, setOffer] = useState(() => (lot ? Math.round(lot.ask * 0.7) : 0));
  const haggleLot = useGame((s) => s.haggleLot);
  const buyLot = useGame((s) => s.buyLot);
  const money = useGame((s) => s.money);
  const reduced = useUi((s) => s.reducedMotion);
  if (!lot) return null;

  const m = model(lot.device.modelId);
  const gstate = useGame.getState();
  const floor = sellerFloor(lot, gstate);
  const fair = fairPrice(lot.device, gstate);
  const tooRich = offer > money;

  const act = (kind: 'offer' | 'ask' | 'take') => {
    if (kind === 'take') {
      buyLot(lot.id, lot.ask);
      onClose();
      return;
    }
    if (tooRich) {
      sfx.play('error');
      setLine('Хм… с деньгами не густо.');
      return;
    }
    const res = haggleLot(lot.id, offer);
    setLine(res.text);
    setMood(res.mood);
    sfx.play(res.accepted ? 'deal' : 'tick');
    haptic(res.accepted ? 'success' : 'light');
    if (res.accepted) {
      onClose();
      return;
    }
    if (res.walkAway) {
      onClose();
      return;
    }
    setOffer(Math.min(Math.round(lot.ask), Math.round((offer + res.counter) / 2)));
    setRound((r) => r + 1);
    if (round >= 2) {
      sfx.play('error');
      onClose();
    }
  };

  return (
    <Sheet open onClose={onClose} title={`Торг с ${lot.seller.name}`}>
      <div className="flex gap-3">
        <div className="h-[120px] w-[70px] shrink-0">
          <DeviceArt device={lot.device} className="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-extrabold">
            {m.brand} {m.name}
          </div>
          <div className="mt-0.5 flex flex-wrap gap-1">
            <span className="chip" style={{ color: RARITY_COLOR[m.rarity] }}>
              {CLASS_SHORT[m.class]} · {m.rarity}
            </span>
            <span className="chip">просит {Math.round(lot.ask)} Br</span>
            <span className="chip text-amber">говорит: {lot.claimedCondition}%</span>
          </div>
          <div className="mt-1.5 text-[12px] italic opacity-70">{lot.blurb}</div>
          <div className="mt-1 text-[11px] opacity-55">
            Честность: {'★'.repeat(Math.round(lot.honesty * 5))}{'·'.repeat(5 - Math.round(lot.honesty * 5))}
          </div>
        </div>
      </div>

      <div className="panel-flat mt-3 p-3">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] uppercase tracking-wide opacity-60">Твоё предложение</span>
          <span className="font-mono text-2xl font-black" style={{ color: offer >= floor ? '#5fd0a8' : '#ffb347' }}>
            {offer} Br
          </span>
        </div>
        <input
          type="range"
          min={Math.max(2, Math.round(lot.ask * 0.35))}
          max={Math.round(lot.ask)}
          value={offer}
          onChange={(e) => setOffer(Number(e.target.value))}
          className="mt-2 w-full accent-[#4cc2ff]"
          style={{ touchAction: 'none' }}
        />
        <div className="mt-1 flex justify-between text-[10px] font-mono opacity-55">
          <span>мало</span>
          <span>реально ≈ {Math.round(fair)} Br</span>
          <span>{Math.round(lot.ask)}</span>
        </div>
        <div className="mt-2 h-1.5 w-full rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-blood via-amber to-mint" animate={{ width: `${Math.min(100, (offer / lot.ask) * 100)}%` }} transition={{ type: 'spring', stiffness: 260, damping: 24 }} />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {line && (
          <motion.div
            key={line + round}
            initial={reduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className={`mt-3 rounded-2xl border p-3 text-[13px] ${mood < 0 ? 'border-blood/40 bg-blood/10 text-blood' : 'border-mint/40 bg-mint/10 text-mint'}`}
          >
            {lot.seller.avatar} {line}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-3 flex gap-2">
        <button onClick={onClose} className="chip py-3 pl-4 pr-4 text-[13px] tap-pop">
          Уйти
        </button>
        <button onClick={() => act('offer')} className="flex-1 rounded-2xl bg-ice/90 py-3 text-sm font-black text-ink tap-pop">
          Предложить ({round + 1}/3)
        </button>
        <button onClick={() => act('take')} className="flex-1 rounded-2xl bg-mint/90 py-3 text-sm font-black text-ink tap-pop">
          Взять за {Math.round(lot.ask)}
        </button>
      </div>
    </Sheet>
  );
}
