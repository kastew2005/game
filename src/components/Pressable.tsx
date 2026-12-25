import { motion, type HTMLMotionProps } from 'framer-motion';
import { sfx, type SfxName } from '../fx/audio';
import { haptic, type HapticKind } from '../fx/haptics';
import { useUi } from '../ui/uiStore';

/* ============================================================
   PRESSABLE. Единая «тактильность» нажатия: пружинное сжатие,
   клик, вибрация (или визуальный пульс, если вибрации нет).
   ============================================================ */

interface Props extends HTMLMotionProps<'button'> {
  sound?: SfxName | null;
  haptics?: HapticKind | null;
  squash?: number;
}

export function Pressable({ sound = 'tap', haptics = 'light', squash = 0.94, onPointerDown, ...rest }: Props) {
  const reduced = useUi((s) => s.reducedMotion);
  return (
    <motion.button
      whileTap={reduced ? undefined : { scale: squash }}
      transition={{ type: 'spring', stiffness: 520, damping: 26 }}
      onPointerDown={(e) => {
        if (sound) sfx.play(sound);
        if (haptics) haptic(haptics);
        onPointerDown?.(e);
      }}
      {...rest}
    />
  );
}
