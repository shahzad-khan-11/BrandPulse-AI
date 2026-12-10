/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveMotionVariants, toastVariants } from '../../lib/motion';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  title?: string;
  message: string;
  type?: ToastType;
  durationMs?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastRecord extends Required<Pick<ToastOptions, 'message' | 'type' | 'durationMs'>> {
  id: string;
  title?: string;
  action?: ToastOptions['action'];
}

interface ToastContextValue {
  toast: (options: ToastOptions) => string;
  success: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  warning: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const toneStyles: Record<
  ToastType,
  { container: string; iconWrap: string; icon: React.ReactNode; titleColor: string }
> = {
  success: {
    container: 'bg-[#FFFFFF] border-[#99F6E4]',
    iconWrap: 'bg-[#CCFBF1] text-[#0D9488]',
    icon: <CheckCircle2 className="h-4 w-4" />,
    titleColor: 'text-[#0F766E]',
  },
  error: {
    container: 'bg-[#FFFFFF] border-[#FECDD3]',
    iconWrap: 'bg-[#FFE4E6] text-[#E11D48]',
    icon: <AlertCircle className="h-4 w-4" />,
    titleColor: 'text-[#BE123C]',
  },
  warning: {
    container: 'bg-[#FFFFFF] border-[#FDE68A]',
    iconWrap: 'bg-[#FEF3C7] text-[#D97706]',
    icon: <AlertTriangle className="h-4 w-4" />,
    titleColor: 'text-[#B45309]',
  },
  info: {
    container: 'bg-[#FFFFFF] border-[#DDD6FE]',
    iconWrap: 'bg-[#EDE9FE] text-[#635BFF]',
    icon: <Info className="h-4 w-4" />,
    titleColor: 'text-[#4F46E5]',
  },
};

/**
 * Standalone inline/banner toast component for contexts outside or alongside the global ToastProvider.
 */
export const ToastBanner: React.FC<{
  type?: ToastType;
  title?: string;
  message: string;
  onDismiss?: () => void;
  action?: ToastOptions['action'];
  className?: string;
}> = ({ type = 'info', title, message, onDismiss, action, className }) => {
  const tone = toneStyles[type];

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={cn(
        'pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-[0_14px_34px_-8px_rgba(17,24,39,0.14)]',
        tone.container,
        className
      )}
    >
      <div
        className={cn(
          'h-8 w-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
          tone.iconWrap
        )}
      >
        {tone.icon}
      </div>

      <div className="flex-1 min-w-0 pt-0.5">
        {title && (
          <p className={cn('text-xs font-bold leading-snug', tone.titleColor)}>{title}</p>
        )}
        <p className="text-xs text-[#111827] font-medium leading-relaxed">{message}</p>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="mt-1.5 text-2xs font-bold text-[#635BFF] hover:text-[#5249F5] cursor-pointer"
          >
            {action.label}
          </button>
        )}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

/**
 * Global toast notification provider with stacked animated delivery and auto-dismiss.
 */
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const shouldReduceMotion = useReducedMotion();

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({ title, message, type = 'info', durationMs = 4200, action }: ToastOptions) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, type, durationMs, action }]);

      if (durationMs > 0) {
        setTimeout(() => {
          dismiss(id);
        }, durationMs);
      }

      return id;
    },
    [dismiss]
  );

  const success = useCallback(
    (message: string, title?: string) => toast({ message, title, type: 'success' }),
    [toast]
  );
  const error = useCallback(
    (message: string, title?: string) => toast({ message, title, type: 'error' }),
    [toast]
  );
  const warning = useCallback(
    (message: string, title?: string) => toast({ message, title, type: 'warning' }),
    [toast]
  );
  const info = useCallback(
    (message: string, title?: string) => toast({ message, title, type: 'info' }),
    [toast]
  );

  return (
    <ToastContext.Provider value={{ toast, success, error, warning, info, dismiss }}>
      {children}

      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[70] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              layout={!shouldReduceMotion}
              variants={resolveMotionVariants(toastVariants, shouldReduceMotion)}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <ToastBanner
                type={item.type}
                title={item.title}
                message={item.message}
                action={item.action}
                onDismiss={() => dismiss(item.id)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a <ToastProvider>');
  }
  return ctx;
}
