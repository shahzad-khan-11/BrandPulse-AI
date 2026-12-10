import React from 'react';
import { cn } from '../../lib/utils';

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  variant?: 'default' | 'compact';
  className?: string;
}

/**
 * Clean centered empty state with lavender icon container and optional primary/secondary actions.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  secondaryAction,
  variant = 'default',
  className,
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl border border-dashed border-[#C4B5FD] bg-gradient-to-b from-[#FFFFFF] to-[#F7F8FC] text-center flex flex-col items-center justify-center',
        variant === 'compact' ? 'px-5 py-8' : 'px-6 py-12',
        className
      )}
    >
      <div
        className={cn(
          'rounded-2xl bg-[#EDE9FE] border border-[#DDD6FE] text-[#635BFF] flex items-center justify-center shadow-xs',
          variant === 'compact' ? 'h-10 w-10 mb-3' : 'h-12 w-12 mb-4'
        )}
      >
        {icon}
      </div>
      <h3 className="text-base font-bold text-[#111827] font-display">{title}</h3>
      <p className="text-xs sm:text-sm text-[#64748B] mt-1.5 max-w-md leading-relaxed">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
};
