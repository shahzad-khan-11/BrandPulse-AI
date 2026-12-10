import type { Transition, Variants } from 'framer-motion';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_CINEMATIC: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT_QUINT: [number, number, number, number] = [0.83, 0, 0.17, 1];

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
};

export const SPRING_SOFT: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 26,
};

export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 180,
  damping: 24,
};

export const reducedMotionVariants: Variants = {
  initial: { opacity: 0 },
  hidden: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.12 } },
  visible: { opacity: 1, transition: { duration: 0.12 } },
  exit: { opacity: 0, transition: { duration: 0.08 } },
};

/**
 * Resolves standard motion variants to instant opacity-only variants when reduced motion is active.
 */
export function resolveMotionVariants(
  variants: Variants,
  shouldReduceMotion: boolean | null
): Variants {
  return shouldReduceMotion ? reducedMotionVariants : variants;
}

export const pageTransitionVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: 'easeIn' },
  },
};

export const scrollRevealVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: EASE_OUT_EXPO },
  },
};

export const scrollRevealScaleVariants: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.45, ease: EASE_CINEMATIC },
  },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

export const staggerFastVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.34, ease: EASE_OUT_EXPO },
  },
};

export const cardEntranceVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.4, ease: EASE_OUT_EXPO },
  },
};

export const backdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.18, ease: 'easeOut' },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.14, ease: 'easeIn' },
  },
};

export const scaleModalVariants: Variants = {
  initial: { opacity: 0, scale: 0.965, y: 12 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.24, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

export const drawerRightVariants: Variants = {
  initial: { x: '100%', opacity: 0.9 },
  animate: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.3, ease: EASE_OUT_EXPO },
  },
  exit: {
    x: '100%',
    opacity: 0.9,
    transition: { duration: 0.2, ease: 'easeIn' },
  },
};

export const drawerLeftVariants: Variants = {
  initial: { x: '-100%', opacity: 0.9 },
  animate: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.3, ease: EASE_OUT_EXPO },
  },
  exit: {
    x: '-100%',
    opacity: 0.9,
    transition: { duration: 0.2, ease: 'easeIn' },
  },
};

export const popoverVariants: Variants = {
  initial: { opacity: 0, y: 6, scale: 0.97 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.16, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: 4,
    scale: 0.98,
    transition: { duration: 0.12, ease: 'easeIn' },
  },
};

export const toastVariants: Variants = {
  initial: { opacity: 0, y: 14, scale: 0.96 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.24, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    x: 24,
    scale: 0.96,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

export const hoverLiftMotion = {
  whileHover: { y: -3, transition: { duration: 0.2, ease: EASE_OUT_EXPO } },
  whileTap: { scale: 0.985 },
};

export const buttonMotion = {
  whileHover: { y: -1, transition: SPRING_SNAPPY },
  whileTap: { scale: 0.975 },
};

export const iconButtonMotion = {
  whileHover: { scale: 1.05, transition: SPRING_SNAPPY },
  whileTap: { scale: 0.93 },
};

export const authCardVariants: Variants = {
  initial: (direction: number = 0) => ({
    opacity: 0,
    y: direction === 0 ? 18 : 6,
    x: direction * 18,
    scale: 0.985,
  }),
  animate: {
    opacity: 1,
    y: 0,
    x: 0,
    scale: 1,
    transition: { duration: 0.36, ease: EASE_OUT_EXPO },
  },
  exit: (direction: number = 0) => ({
    opacity: 0,
    y: direction === 0 ? -10 : 0,
    x: direction * -16,
    scale: 0.99,
    transition: { duration: 0.2, ease: 'easeIn' },
  }),
};

export const authHeaderStaggerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

export const authHeaderItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_OUT_EXPO },
  },
};

export const authFieldItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_OUT_EXPO },
  },
};

export const authFieldStaggerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.08,
    },
  },
};

export const maskRevealLineVariants: Variants = {
  hidden: { y: '108%', opacity: 0 },
  visible: {
    y: '0%',
    opacity: 1,
    transition: { duration: 0.68, ease: EASE_OUT_EXPO },
  },
};

export const cinematicEntranceVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.65, ease: EASE_OUT_EXPO },
  },
};

export const authStepVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: 'easeIn' },
  },
};
