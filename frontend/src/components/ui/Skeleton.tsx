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
 * Shimmering loading placeholder aligned with BrandPulse AI surface tokens.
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

export const SkeletonText: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className,
}) => (
  <div className={cn('space-y-2', className)} aria-hidden="true">
    {Array.from({ length: lines }).map((_, idx) => (
      <Skeleton
        key={idx}
        rounded="md"
        className={cn('h-3', idx === lines - 1 ? 'w-3/4' : 'w-full')}
      />
    ))}
  </div>
);

export const SkeletonCard: React.FC<{ className?: string }> = ({ className }) => (
  <div
    aria-hidden="true"
    className={cn(
      'rounded-2xl p-6 bg-[#FFFFFF] border border-[#E2E8F0] space-y-4 shadow-card-light',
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
    aria-hidden="true"
    className={cn(
      'rounded-2xl p-6 bg-[#FFFFFF] border border-[#E2E8F0] space-y-5 shadow-card-light',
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
    aria-hidden="true"
    className={cn(
      'rounded-2xl p-5 bg-[#FFFFFF] border border-[#E2E8F0] space-y-3 shadow-card-light',
      className
    )}
  >
    <Skeleton className="h-9 w-full" rounded="xl" />
    {Array.from({ length: rows }).map((_, idx) => (
      <Skeleton key={idx} className="h-11 w-full" rounded="lg" />
    ))}
  </div>
);

export const SkeletonStatRow: React.FC<{ count?: number; className?: string }> = ({
  count = 4,
  className,
}) => (
  <div
    aria-hidden="true"
    className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5', className)}
  >
    {Array.from({ length: count }).map((_, idx) => (
      <SkeletonCard key={idx} />
    ))}
  </div>
);
