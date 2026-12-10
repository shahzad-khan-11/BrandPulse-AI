import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  backdropVariants,
  resolveMotionVariants,
  scaleModalVariants,
} from '../../lib/motion';
import { Button } from './Button';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

const sizeClasses: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

/**
 * Animated accessible dialog modal with sticky header, scrollable body, and footer slot.
 */
export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = 'md',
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

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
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
            variants={resolveMotionVariants(scaleModalVariants, shouldReduceMotion)}
            initial="initial"
            animate="animate"
            exit="exit"
            className={cn(
              'relative z-10 w-full bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_24px_60px_-14px_rgba(17,24,39,0.22)] flex flex-col max-h-[90vh] overflow-hidden',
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
                  <h2 className="text-base sm:text-lg font-bold text-[#111827] font-display leading-snug">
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
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className={cn('px-6 py-5 overflow-y-auto flex-1', bodyClassName)}>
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

export const Dialog = Modal;

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

/**
 * Standardized confirmation dialog for destructive or high-impact user actions.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
}) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      icon={
        variant === 'danger' ? (
          <AlertTriangle className="h-5 w-5 text-[#E11D48]" />
        ) : undefined
      }
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            size="sm"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-[#64748B] leading-relaxed">{description}</p>
    </Modal>
  );
};
