import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  backdropVariants,
  drawerLeftVariants,
  drawerRightVariants,
  resolveMotionVariants,
} from '../../lib/motion';

export type DrawerSide = 'right' | 'left';
export type DrawerSize = 'sm' | 'md' | 'lg' | 'xl';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  side?: DrawerSide;
  size?: DrawerSize;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

const sizeClasses: Record<DrawerSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
};

/**
 * Accessible sliding drawer panel with Framer Motion slide transitions, scroll lock, and sticky header/footer.
 */
export const Drawer: React.FC<DrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  side = 'right',
  size = 'lg',
  footer,
  children,
  className,
  bodyClassName,
}) => {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const panelVariants = side === 'left' ? drawerLeftVariants : drawerRightVariants;

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            'fixed inset-0 z-50 flex',
            side === 'right' ? 'justify-end' : 'justify-start'
          )}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            variants={resolveMotionVariants(backdropVariants, shouldReduceMotion)}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-[#111827]/42 backdrop-blur-[3px]"
          />

          <motion.div
            variants={resolveMotionVariants(panelVariants, shouldReduceMotion)}
            initial="initial"
            animate="animate"
            exit="exit"
            className={cn(
              'relative z-10 w-full h-full bg-[#FFFFFF] border-[#E2E8F0] shadow-[0_24px_60px_-14px_rgba(17,24,39,0.24)] flex flex-col overflow-hidden',
              side === 'right' ? 'border-l' : 'border-r',
              sizeClasses[size],
              className
            )}
          >
            {/* Header */}
            <div className="px-6 py-4.5 border-b border-[#E2E8F0] bg-gradient-to-r from-[#FFFFFF] to-[#F7F8FC] flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {icon && (
                  <div className="h-10 w-10 rounded-xl bg-[#EDE9FE] border border-[#DDD6FE] text-[#635BFF] flex items-center justify-center shrink-0">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#111827] font-display leading-snug truncate">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="text-xs text-[#64748B] mt-0.5 leading-snug">{subtitle}</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className={cn('px-6 py-5 overflow-y-auto overflow-x-hidden flex-1', bodyClassName)}>
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#FAFBFD] flex items-center justify-end gap-2.5 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
