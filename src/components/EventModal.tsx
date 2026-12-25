import { motion } from 'framer-motion';
import { useGame } from '../game/store';
import { Modal } from './Sheet';

/* ============================================================
   СОБЫТИЯ. Очередь дня: слухи, проверка, удача, рынок.
   ============================================================ */

export function EventModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const event = useGame((s) => s.eventQueue[0]);
  const resolve = useGame((s) => s.resolveEvent);
  if (!event) return null;

  const finish = (choice: number) => {
    resolve(event.id, choice);
    if (!event.choices?.length) onClose();
  };

  return (
    <Modal open={open && !!event} onClose={onClose} icon={event.icon}>
      <div className="mb-1 text-[11px] uppercase tracking-[0.18em] opacity-55">
        День {event.day} · {['утро', 'день', 'вечер', 'ночь'][event.slot]}
      </div>
      <h3 className="text-[17px] font-black leading-tight">{event.title}</h3>
      <p className="mt-1.5 text-[13px] leading-snug opacity-80">{event.text}</p>

      {(event.money || event.rep) && (
        <div className="mt-2 flex gap-2">
          {!!event.money && <span className={`chip ${event.money > 0 ? 'text-mint' : 'text-blood'}`}>{event.money > 0 ? '+' : '−'}{Math.abs(event.money)} Br</span>}
          {!!event.rep && <span className={`chip ${event.rep > 0 ? 'text-mint' : 'text-blood'}`}>{event.rep > 0 ? '+' : '−'}{Math.abs(event.rep)} ★</span>}
        </div>
      )}

      <div className="mt-3 space-y-2">
        {event.choices?.map((c, i) => (
          <motion.button
            key={c.label}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              finish(i);
              onClose();
            }}
            className="panel-flat flex w-full items-center justify-between p-3 text-left tap-pop"
          >
            <span>
              <span className="block text-[13px] font-bold">{c.label}</span>
              {c.hint && <span className="block text-[11px] opacity-60">{c.hint}</span>}
            </span>
            <span className="flex gap-1 text-[11px] font-mono">
              {!!c.money && <span className={c.money > 0 ? 'text-mint' : 'text-blood'}>{c.money} Br</span>}
              {!!c.rep && <span className={c.rep > 0 ? 'text-mint' : 'text-blood'}>{c.rep > 0 ? '+' : ''}{c.rep}★</span>}
            </span>
          </motion.button>
        ))}
        {!event.choices?.length && (
          <button onClick={() => (finish(0), onClose())} className="w-full rounded-2xl bg-ice/90 py-3 text-sm font-black text-ink tap-pop">
            Понятно
          </button>
        )}
      </div>
    </Modal>
  );
}
