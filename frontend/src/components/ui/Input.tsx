import React, { forwardRef, useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';

export type InputSize = 'sm' | 'md' | 'lg';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  inputSize?: InputSize;
  requiredMark?: boolean;
}

const inputSizeClasses: Record<InputSize, string> = {
  sm: 'h-9 text-xs',
  md: 'h-10 text-sm',
  lg: 'h-11 text-sm',
};

/**
 * Accessible form input aligned with BrandPulse AI surface tokens (#FFFFFF / #E2E8F0 / #635BFF).
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      leftIcon,
      rightSlot,
      inputSize = 'lg',
      requiredMark = false,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const shouldReduceMotion = useReducedMotion();
    const generatedId = useId();
    const inputId = id || generatedId;
    const describedById = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-[#111827] tracking-tight"
          >
            {label}
            {requiredMark && <span className="text-[#E11D48] ml-1">*</span>}
          </label>
        )}

        <div className="relative group">
          {leftIcon && (
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] group-focus-within:text-[#635BFF] transition-colors pointer-events-none">
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={describedById}
            className={cn(
              'w-full rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-[#111827] placeholder:text-[#94A3B8] transition-all duration-200',
              'hover:border-[#CBD5E1] focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/20 focus:outline-none',
              inputSizeClasses[inputSize],
              leftIcon ? 'pl-10' : 'pl-3.5',
              rightSlot ? 'pr-11' : 'pr-3.5',
              error && 'border-[#E11D48] focus:border-[#E11D48] focus:ring-[#E11D48]/20',
              className
            )}
            {...props}
          />

          {rightSlot && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
              {rightSlot}
            </span>
          )}
        </div>

        <AnimatePresence mode="wait">
          {error ? (
            <motion.p
              key="error"
              id={`${inputId}-error`}
              role="alert"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="text-2xs font-semibold text-[#BE123C]"
            >
              {error}
            </motion.p>
          ) : hint ? (
            <motion.p
              key="hint"
              id={`${inputId}-hint`}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="text-2xs text-[#64748B]"
            >
              {hint}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  requiredMark?: boolean;
}

/**
 * Accessible multi-line textarea styled consistently with Input.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, requiredMark = false, className, id, rows = 4, ...props }, ref) => {
    const shouldReduceMotion = useReducedMotion();
    const generatedId = useId();
    const textareaId = id || generatedId;
    const describedById = error
      ? `${textareaId}-error`
      : hint
      ? `${textareaId}-hint`
      : undefined;

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold text-[#111827] tracking-tight"
          >
            {label}
            {requiredMark && <span className="text-[#E11D48] ml-1">*</span>}
          </label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={Boolean(error)}
          aria-describedby={describedById}
          className={cn(
            'w-full rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#94A3B8] transition-all duration-200 resize-y',
            'hover:border-[#CBD5E1] focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/20 focus:outline-none',
            error && 'border-[#E11D48] focus:border-[#E11D48] focus:ring-[#E11D48]/20',
            className
          )}
          {...props}
        />

        <AnimatePresence mode="wait">
          {error ? (
            <motion.p
              key="ta-error"
              id={`${textareaId}-error`}
              role="alert"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="text-2xs font-semibold text-[#BE123C]"
            >
              {error}
            </motion.p>
          ) : hint ? (
            <motion.p
              key="ta-hint"
              id={`${textareaId}-hint`}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="text-2xs text-[#64748B]"
            >
              {hint}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
