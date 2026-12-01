import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SPRING_SNAPPY } from '../../lib/motion';

export type ButtonVariant = 'primary' | 'secondary' | 'outline-glow' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#6D4AFF] hover:bg-[#5B38F0] text-white border border-transparent shadow-[0_2px_6px_rgba(109,74,255,0.22)] hover:shadow-[0_6px_16px_-4px_rgba(109,74,255,0.34)]',
  secondary:
    'bg-[#FFFFFF] text-[#171A2B] border border-[#E8EAF2] hover:bg-[#F8F9FC] hover:border-[#D5CCF8] shadow-xs',
  'outline-glow':
    'bg-[#F1EDFF] text-[#6D4AFF] border border-[#D5CCF8] hover:bg-[#E7E0FF] hover:border-[#8B5CF6]',
  ghost:
    'bg-transparent text-[#687087] hover:text-[#171A2B] hover:bg-[#F1F3F9] border border-transparent',
  danger:
    'bg-[#FFF0F3] text-[#EF476F] border border-[#FCCCD8] hover:bg-[#FFE4EB]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-5 text-xs rounded-xl gap-2',
  lg: 'h-11 px-6 text-sm rounded-xl gap-2',
};

/**
 * BrandPulse AI Button with clean light SaaS surfaces, primary purple fill, and subtle spring feedback.
 */
export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();
  const isDisabled = disabled || loading;

  return (
    <motion.button
      whileHover={shouldReduceMotion || isDisabled ? undefined : { y: -1, transition: SPRING_SNAPPY }}
      whileTap={shouldReduceMotion || isDisabled ? undefined : { scale: 0.98 }}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center font-semibold tracking-tight transition-colors duration-200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF]/40 disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : leftIcon}
      {children && <span>{children}</span>}
      {!loading && rightIcon}
    </motion.button>
  );
};
