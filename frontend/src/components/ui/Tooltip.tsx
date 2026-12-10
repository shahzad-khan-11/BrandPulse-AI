import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { EASE_OUT_EXPO } from '../../lib/motion';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';
export type TooltipTone = 'dark' | 'light';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  placement?: TooltipPlacement;
  tone?: TooltipTone;
  delayMs?: number;
  disabled?: boolean;
  className?: string;
}

const placementClasses: Record<TooltipPlacement, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

const originOffset: Record<TooltipPlacement, { x?: number; y?: number }> = {
  top: { y: 4 },
  bottom: { y: -4 },
  left: { x: 4 },
  right: { x: -4 },
};

/**
 * Accessible hover & focus tooltip with keyboard Escape dismissal and reduced-motion support.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  placement = 'top',
  tone = 'dark',
  delayMs = 120,
  disabled = false,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = useId();
  const shouldReduceMotion = useReducedMotion();

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handleOpen = useCallback(() => {
    if (disabled) return;
    clearTimer();
    timerRef.current = setTimeout(() => setOpen(true), delayMs);
  }, [clearTimer, delayMs, disabled]);

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  useEffect(() => clearTimer, [clearTimer]);

  if (!content) return <>{children}</>;

  return (
    <span
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={handleOpen}
      onMouseLeave={handleClose}
      onFocus={handleOpen}
      onBlur={handleClose}
      aria-describedby={open ? tooltipId : undefined}
    >
      {children}

      <AnimatePresence>
        {open && !disabled && (
          <motion.span
            id={tooltipId}
            role="tooltip"
            initial={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, ...originOffset[placement], scale: 0.96 }
            }
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, ...originOffset[placement], scale: 0.96 }
            }
            transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
            className={cn(
              'pointer-events-none absolute z-50 w-max max-w-xs px-2.5 py-1.5 rounded-lg text-[11px] font-medium leading-snug shadow-lg whitespace-normal',
              tone === 'dark'
                ? 'bg-[#111827] text-white border border-[#1E293B]'
                : 'bg-[#FFFFFF] text-[#111827] border border-[#E2E8F0]',
              placementClasses[placement]
            )}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};
