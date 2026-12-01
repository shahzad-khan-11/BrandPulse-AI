import React from 'react';
import { cn } from '../../lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
}

const roundedClasses = {
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  full: 'rounded-full',
};

/**
 * Shimmering loading placeholder matched to BrandPulse AI light surfaces.
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  rounded = 'xl',
  className,
  ...props
}) => (
  <div
    aria-hidden="true"
    className={cn('bp-skeleton', roundedClasses[rounded], className)}
    {...props}
  />
);

export const SkeletonCard: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      'rounded-2xl p-6 bg-[#FFFFFF] border border-[#E8EAF2] space-y-4 shadow-card-light',
      className
    )}
  >
    <div className="flex items-center justify-between">
      <Skeleton className="h-3.5 w-24" rounded="md" />
      <Skeleton className="h-9 w-9" rounded="xl" />
    </div>
    <Skeleton className="h-8 w-28" rounded="lg" />
    <Skeleton className="h-3 w-36" rounded="md" />
  </div>
);

export const SkeletonChart: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      'rounded-2xl p-6 bg-[#FFFFFF] border border-[#E8EAF2] space-y-5 shadow-card-light',
      className
    )}
  >
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <Skeleton className="h-4 w-44" rounded="md" />
        <Skeleton className="h-3 w-64" rounded="md" />
      </div>
      <Skeleton className="h-8 w-28" rounded="xl" />
    </div>
    <Skeleton className="h-64 w-full" rounded="2xl" />
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number; className?: string }> = ({
  rows = 5,
  className,
}) => (
  <div
    className={cn(
      'rounded-2xl p-5 bg-[#FFFFFF] border border-[#E8EAF2] space-y-3 shadow-card-light',
      className
    )}
  >
    <Skeleton className="h-9 w-full" rounded="xl" />
    {Array.from({ length: rows }).map((_, idx) => (
      <Skeleton key={idx} className="h-11 w-full" rounded="lg" />
    ))}
  </div>
);
