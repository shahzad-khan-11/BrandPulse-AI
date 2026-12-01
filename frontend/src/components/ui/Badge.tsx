import React from 'react';
import { cn } from '../../lib/utils';

export type BadgeVariant = 'positive' | 'negative' | 'neutral' | 'purple' | 'warning' | 'muted' | 'blue';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
  pulse?: boolean;
}

const badgeVariantClasses: Record<BadgeVariant, string> = {
  positive: 'bg-[#E8F8F0] text-[#16A36A] border-[#BBEBD3]',
  negative: 'bg-[#FFF0F3] text-[#EF476F] border-[#FCCCD8]',
  neutral: 'bg-[#FFF8EB] text-[#C87D0A] border-[#FBE3B4]',
  purple: 'bg-[#F1EDFF] text-[#6D4AFF] border-[#DCD2FF]',
  blue: 'bg-[#EAF2FF] text-[#4785F5] border-[#C9DFFE]',
  warning: 'bg-[#FFF8EB] text-[#C87D0A] border-[#FBE3B4]',
  muted: 'bg-[#F1F3F9] text-[#687087] border-[#E8EAF2]',
};

const dotColorClasses: Record<BadgeVariant, string> = {
  positive: 'bg-[#16A36A]',
  negative: 'bg-[#EF476F]',
  neutral: 'bg-[#F4A62A]',
  purple: 'bg-[#6D4AFF]',
  blue: 'bg-[#4785F5]',
  warning: 'bg-[#F4A62A]',
  muted: 'bg-[#687087]',
};

/**
 * Semantic light pill badge aligned with BrandPulse AI analytics colors.
 */
export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  dot = false,
  pulse = false,
  className,
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-2xs font-bold uppercase tracking-wider border shrink-0',
        badgeVariantClasses[variant],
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
      {children}
    </span>
  );
};
