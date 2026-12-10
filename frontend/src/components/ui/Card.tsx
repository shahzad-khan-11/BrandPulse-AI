import React from 'react';
import { cn } from '../../lib/utils';

export type CardVariant =
  | 'default'
  | 'surface'
  | 'glow'
  | 'white'
  | 'elevated'
  | 'lavender'
  | 'blue'
  | 'mint'
  | 'rose';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  hoverable?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const cardVariants: Record<CardVariant, string> = {
  default: 'bg-[#FFFFFF] border border-[#E2E8F0] shadow-card-light text-[#111827]',
  white: 'bg-[#FFFFFF] border border-[#E2E8F0] shadow-card-light text-[#111827]',
  surface: 'bg-[#F7F8FC] border border-[#E2E8F0] text-[#111827]',
  elevated:
    'bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_12px_32px_-10px_rgba(17,24,39,0.1)] text-[#111827]',
  glow:
    'bg-[#FFFFFF] border border-[#C4B5FD] shadow-[0_6px_24px_-8px_rgba(99,91,255,0.16)] text-[#111827]',
  lavender: 'bg-[#EDE9FE]/65 border border-[#DDD6FE] text-[#111827]',
  blue: 'bg-[#DBEAFE]/60 border border-[#BFDBFE] text-[#111827]',
  mint: 'bg-[#CCFBF1]/60 border border-[#99F6E4] text-[#111827]',
  rose: 'bg-[#FFE4E6]/60 border border-[#FECDD3] text-[#111827]',
};

const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

/**
 * Standardized light card surface with crisp border and subtle hover elevation.
 */
export const Card: React.FC<CardProps> = ({
  variant = 'default',
  hoverable = false,
  padding = 'md',
  className,
  children,
  ...props
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl relative overflow-hidden transition-all duration-200',
        cardVariants[variant],
        hoverable &&
          'hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-[0_12px_28px_-8px_rgba(17,24,39,0.09),0_14px_30px_-14px_rgba(99,91,255,0.16)]',
        paddingClasses[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn('flex items-start justify-between gap-4 mb-4', className)}
    {...props}
  />
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  ...props
}) => (
  <h3
    className={cn('text-base font-bold tracking-tight text-[#111827] font-display', className)}
    {...props}
  />
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  ...props
}) => (
  <p
    className={cn('text-xs text-[#64748B] leading-relaxed mt-1', className)}
    {...props}
  />
);

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => <div className={cn('space-y-4', className)} {...props} />;

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3',
      className
    )}
    {...props}
  />
);
