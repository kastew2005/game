import { useEffect } from 'react';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import clsx from 'clsx';
import { sfx } from '../fx/audio';
import { useUi } from '../ui/uiStore';
import { Portal } from './Portal';
import { haptic } from '../fx/haptics';

/* ============================================================
   SHEET. Нижная модалка с пружинным входом и свайпом вниз
   для закрытия (жест поддерживает и мышь, и палец).
   ============================================================ */

export function Sheet({
  open,
  onClose,
  title,
  children,
  tone = 'default',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  tone?: 'default' | 'bad' | 'gold';
}) {
  const controls = useDragControls();
  const reduced = useUi((s) => s.reducedMotion);
  useEffect(() => { if (open) { sfx.play('menu'); haptic('light'); } }, [open]);
  return (
    <Portal>
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[68] flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="sheet-backdrop absolute inset-0 bg-black/75 backdrop-blur-md"
            onClick={() => { sfx.play('close'); onClose(); }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            initial={{ y: '102%' }}
            animate={{ y: 0 }}
            exit={{ y: reduced ? 0 : '102%', opacity: reduced ? 0 : 1 }}
            transition={{ type: 'spring', stiffness: 340, damping: 34, mass: 0.9 }}
            drag={reduced ? false : 'y'}
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 700) {
                sfx.play('close');
                onClose();
              }
            }}
            className={clsx(
              'sheet-panel pb-safe relative w-full max-w-[540px] rounded-t-[28px] border-t p-4 pt-2 shadow-[0_-28px_70px_-20px_rgba(0,0,0,.98)] backdrop-blur-2xl',
              tone === 'bad' ? 'border-blood/40' : tone === 'gold' ? 'border-amber/40' : 'border-white/10',
            )}
          >
            <div
              className="mx-auto mb-3 h-1.5 w-11 cursor-grab rounded-full bg-white/25 active:cursor-grabbing"
              onPointerDown={(e) => controls.start(e)}
            />
            {title && <div className="sheet-heading mb-3 flex items-center gap-2.5 border-b border-white/[.08] pb-3"><span className="grid h-8 w-8 place-items-center rounded-xl border border-amber-200/15 bg-amber-200/[.08] text-amber-100">✦</span><div className="min-w-0 flex-1 text-[15px] font-black tracking-tight">{title}</div><button type="button" aria-label="Закрыть окно" onClick={() => { sfx.play('close'); haptic('light'); onClose(); }} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-lg text-white/65 active:scale-95">×</button></div>}
            <div className="scroll-y max-h-[min(74vh,720px)]" style={{ paddingBottom: 'calc(8px + env(safe-area-inset-bottom))' }}>
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </Portal>
  );
}

/** центральное модальное окно (события, выбор) */
export function Modal({ open, onClose, children, icon }: { open: boolean; onClose: () => void; children: React.ReactNode; icon?: string }) {
  return (
    <Portal>
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[69] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/75 backdrop-blur-md" onClick={() => { sfx.play('close'); onClose(); }} />
          <motion.div
            initial={{ scale: 0.82, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 10, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="modal-panel relative w-full max-w-[430px] p-4"
          >
            {icon && <div className="mb-1 text-3xl">{icon}</div>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </Portal>
  );
}
