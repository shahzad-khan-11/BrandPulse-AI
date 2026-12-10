import React from 'react';
import { cn } from '../../lib/utils';

export type BadgeVariant =
  | 'positive'
  | 'negative'
  | 'neutral'
  | 'purple'
  | 'indigo'
  | 'warning'
  | 'muted'
  | 'blue';

export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  pulse?: boolean;
  icon?: React.ReactNode;
}

const badgeVariantClasses: Record<BadgeVariant, string> = {
  positive: 'bg-[#CCFBF1] text-[#0F766E] border-[#99F6E4]',
  negative: 'bg-[#FFE4E6] text-[#BE123C] border-[#FECDD3]',
  neutral: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  warning: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  purple: 'bg-[#EDE9FE] text-[#4F46E5] border-[#DDD6FE]',
  indigo: 'bg-[#EDE9FE] text-[#4F46E5] border-[#DDD6FE]',
  blue: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  muted: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
};

const dotColorClasses: Record<BadgeVariant, string> = {
  positive: 'bg-[#0D9488]',
  negative: 'bg-[#E11D48]',
  neutral: 'bg-[#D97706]',
  warning: 'bg-[#D97706]',
  purple: 'bg-[#635BFF]',
  indigo: 'bg-[#635BFF]',
  blue: 'bg-[#3B82F6]',
  muted: 'bg-[#64748B]',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-0.5 text-2xs',
};

/**
 * Accessible semantic pill badge aligned with the BrandPulse AI Phase 01 palette.
 */
export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  size = 'md',
  dot = false,
  pulse = false,
  icon,
  className,
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-wider border shrink-0',
        badgeVariantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full shrink-0',
            dotColorClasses[variant],
            pulse && 'animate-pulse'
          )}
        />
      )}
      {icon && <span className="shrink-0 flex items-center">{icon}</span>}
      {children}
    </span>
  );
};
