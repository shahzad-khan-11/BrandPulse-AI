import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type HTMLMotionProps,
} from 'framer-motion';
import {
  cardEntranceVariants,
  EASE_OUT_EXPO,
  hoverLiftMotion,
  pageTransitionVariants,
  scrollRevealVariants,
  staggerContainerVariants,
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
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT_EXPO }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

interface StaggerGroupProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  animateImmediately?: boolean;
}

/**
 * Orchestrates staggered entrance animations for card grids and lists upon entering viewport.
 */
export const StaggerGroup: React.FC<StaggerGroupProps> = ({
  children,
  className,
  animateImmediately = false,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  if (animateImmediately) {
    return (
      <motion.div
        variants={staggerContainerVariants}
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
      variants={staggerContainerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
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
