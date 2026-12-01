import React from 'react';
import { cn } from '../../lib/utils';

export type CardVariant = 'default' | 'surface' | 'glow' | 'white';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  hoverable?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const cardVariants: Record<CardVariant, string> = {
  default:
    'bg-[#FFFFFF] border border-[#E8EAF2] shadow-card-light text-[#171A2B]',
  surface:
    'bg-[#F8F9FC] border border-[#E8EAF2] text-[#171A2B]',
  glow:
    'bg-[#FFFFFF] border border-[#D5CCF8] shadow-[0_4px_20px_-6px_rgba(109,74,255,0.14)] text-[#171A2B]',
  white:
    'bg-[#FFFFFF] border border-[#E8EAF2] shadow-card-light text-[#171A2B]',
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
          'hover:-translate-y-0.5 hover:border-[#D5CCF8] hover:shadow-[0_12px_28px_-8px_rgba(23,26,43,0.08)]',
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
    className={cn('text-base font-bold tracking-tight text-[#171A2B] font-display', className)}
    {...props}
  />
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  ...props
}) => (
  <p
    className={cn('text-xs text-[#687087] leading-relaxed mt-1', className)}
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
    className={cn('mt-5 pt-4 border-t border-[#E8EAF2] flex items-center justify-between gap-3', className)}
    {...props}
  />
);
