import React, { forwardRef } from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SPRING_SNAPPY } from '../../lib/motion';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline-glow'
  | 'ghost'
  | 'danger'
  | 'subtle';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#635BFF] hover:bg-[#5249F5] active:bg-[#4338CA] text-white border border-transparent shadow-[0_2px_6px_rgba(99,91,255,0.24)] hover:shadow-[0_8px_20px_-4px_rgba(99,91,255,0.36)]',
  secondary:
    'bg-[#FFFFFF] text-[#111827] border border-[#E2E8F0] hover:bg-[#F7F8FC] hover:border-[#C4B5FD] shadow-xs',
  'outline-glow':
    'bg-[#EDE9FE] text-[#4F46E5] border border-[#C4B5FD] hover:bg-[#DDD6FE] hover:border-[#8B5CF6]',
  ghost:
    'bg-transparent text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] border border-transparent',
  danger:
    'bg-[#FFE4E6] text-[#BE123C] border border-[#FECDD3] hover:bg-[#FECDD3]/80 hover:border-[#FDA4AF]',
  subtle:
    'bg-[#F1F5F9] text-[#111827] border border-[#E2E8F0] hover:bg-[#E2E8F0]/70',
};

const sizeClasses: Record<ButtonSize, string> = {
  xs: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  sm: 'h-9 px-3.5 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4.5 text-xs sm:text-sm rounded-xl gap-2',
  lg: 'h-11 px-6 text-sm rounded-xl gap-2',
};

/**
 * BrandPulse AI Button with accessible contrast, crisp SaaS surfaces, and spring micro-feedback.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      disabled,
      className,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const shouldReduceMotion = useReducedMotion();
    const isDisabled = disabled || loading;

    return (
      <motion.button
        ref={ref}
        type={type}
        whileHover={
          shouldReduceMotion || isDisabled ? undefined : { y: -1, transition: SPRING_SNAPPY }
        }
        whileTap={shouldReduceMotion || isDisabled ? undefined : { scale: 0.975 }}
        disabled={isDisabled}
        className={cn(
          'inline-flex items-center justify-center font-semibold tracking-tight transition-colors duration-200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF] disabled:opacity-50 disabled:cursor-not-allowed',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : leftIcon}
        {children && <span>{children}</span>}
        {!loading && rightIcon}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';
