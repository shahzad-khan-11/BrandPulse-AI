import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type HTMLMotionProps,
} from 'framer-motion';
import {
  cardEntranceVariants,
  cinematicEntranceVariants,
  EASE_OUT_EXPO,
  hoverLiftMotion,
  maskRevealLineVariants,
  pageTransitionVariants,
  scrollRevealVariants,
  staggerContainerVariants,
  staggerFastVariants,
} from '../../lib/motion';
import { cn } from '../../lib/utils';

interface PageTransitionProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
}

/**
 * Smooth entrance/exit wrapper for route and tab view transitions.
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  className,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface FadeInProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
}

/**
 * Immediate subtle fade and upward glide for headers, banners, and panels.
 */
export const FadeIn: React.FC<FadeInProps> = ({
  children,
  delay = 0,
  duration = 0.3,
  y = 8,
  className,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration, delay, ease: EASE_OUT_EXPO }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface CinematicEntranceProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  delay?: number;
  active?: boolean;
}

/**
 * Controlled cinematic entrance synced with homepage reveal readiness.
 */
export const CinematicEntrance: React.FC<CinematicEntranceProps> = ({
  children,
  delay = 0,
  active = true,
  className,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={cinematicEntranceVariants}
      initial="hidden"
      animate={active ? 'visible' : 'hidden'}
      transition={{ duration: 0.65, delay, ease: EASE_OUT_EXPO }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface MaskTextRevealProps {
  children: React.ReactNode;
  delay?: number;
  active?: boolean;
  className?: string;
  innerClassName?: string;
}

/**
 * Editorial mask-based headline reveal (slides cleanly from behind an overflow mask).
 */
export const MaskTextReveal: React.FC<MaskTextRevealProps> = ({
  children,
  delay = 0,
  active = true,
  className,
  innerClassName,
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <span className={cn('block', className, innerClassName)}>{children}</span>;
  }

  return (
    <span className={cn('block overflow-hidden pb-2 -mb-2', className)}>
      <motion.span
        variants={maskRevealLineVariants}
        initial="hidden"
        animate={active ? 'visible' : 'hidden'}
        transition={{ duration: 0.68, delay, ease: EASE_OUT_EXPO }}
        className={cn('block will-change-transform', innerClassName)}
      >
        {children}
      </motion.span>
    </span>
  );
};

interface StaggerTypographyProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  active?: boolean;
  delay?: number;
}

/**
 * Orchestrates staggered typographic reveals for hero statements and editorial blocks.
 */
export const StaggerTypography: React.FC<StaggerTypographyProps> = ({
  children,
  active = true,
  delay = 0.04,
  className,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      animate={active ? 'visible' : 'hidden'}
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: { staggerChildren: 0.085, delayChildren: delay },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface ScrollRevealProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  delay?: number;
}

/**
 * Reveals content once as it enters the viewport.
 */
export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className,
  delay = 0,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={scrollRevealVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.02 }}
      transition={{ duration: 0.55, delay, ease: EASE_OUT_EXPO }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface PerspectiveRevealProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Scroll-linked 3D perspective & elevation reveal for product showcase frames.
 */
export const PerspectiveReveal: React.FC<PerspectiveRevealProps> = ({
  children,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.92', 'start 0.35'],
  });

  const rotateX = useTransform(scrollYProgress, [0, 1], [6, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.35, 1], [0.75, 0.95, 1]);

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={containerRef} style={{ perspective: '1400px' }} className={className}>
      <motion.div
        style={{ rotateX, scale, opacity, transformOrigin: 'center top' }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

interface MagneticWrapperProps {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}

/**
 * Subtle desktop-only magnetic pointer attraction for key interactive CTAs.
 */
export const MagneticWrapper: React.FC<MagneticWrapperProps> = ({
  children,
  strength = 0.22,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 24 });
  const springY = useSpring(y, { stiffness: 320, damping: 24 });

  if (shouldReduceMotion) {
    return <div className={cn('inline-block', className)}>{children}</div>;
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    if (window.matchMedia && !window.matchMedia('(pointer: fine)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: springX, y: springY }}
      className={cn('inline-block', className)}
    >
      {children}
    </motion.div>
  );
};

interface StaggerGroupProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  animateImmediately?: boolean;
  speed?: 'default' | 'fast';
}

/**
 * Orchestrates staggered entrance animations for card grids and lists upon entering viewport.
 */
export const StaggerGroup: React.FC<StaggerGroupProps> = ({
  children,
  className,
  animateImmediately = false,
  speed = 'default',
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();
  const variants = speed === 'fast' ? staggerFastVariants : staggerContainerVariants;

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  if (animateImmediately) {
    return (
      <motion.div
        variants={variants}
        initial="hidden"
        animate="visible"
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.02 }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface StaggerItemProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  hoverLift?: boolean;
}

/**
 * Individual card item inside a StaggerGroup with optional hover elevation.
 */
export const StaggerItem: React.FC<StaggerItemProps> = ({
  children,
  className,
  hoverLift = false,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={cardEntranceVariants}
      {...(hoverLift ? hoverLiftMotion : {})}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface AnimatedCounterProps {
  value: number;
  decimals?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

/**
 * Smoothly counts from 0 (or previous value) to target KPI number once visible in viewport.
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  decimals = 0,
  duration = 0.85,
  prefix = '',
  suffix = '',
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.25 });
  const [displayValue, setDisplayValue] = useState<number>(shouldReduceMotion ? value : 0);

  useEffect(() => {
    if (shouldReduceMotion || !Number.isFinite(value)) {
      setDisplayValue(value);
      return;
    }
    if (!isInView) return;

    const controls = animate(displayValue, value, {
      duration,
      ease: EASE_OUT_EXPO,
      onUpdate: (latest) => {
        setDisplayValue(latest);
      },
    });

    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration, shouldReduceMotion, isInView]);

  const formatted = Number.isFinite(displayValue)
    ? displayValue.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : '0';

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface ParallaxGlowProps {
  className?: string;
  offsetY?: number;
}

/**
 * Lightweight GPU-accelerated subtle parallax background glow using Framer Motion useScroll.
 */
export const ParallaxGlow: React.FC<ParallaxGlowProps> = ({
  className,
  offsetY = 36,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 900], [0, offsetY]);

  if (shouldReduceMotion) {
    return <div aria-hidden="true" className={className} />;
  }

  return <motion.div aria-hidden="true" style={{ y }} className={className} />;
};
