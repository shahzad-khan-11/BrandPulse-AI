import React from 'react';
import { cn } from '../../lib/utils';
import { Skeleton } from './Skeleton';

export interface ChartLegendItem {
  label: string;
  color: string;
}

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  legend?: ChartLegendItem[];
  loading?: boolean;
  empty?: boolean;
  emptyMessage?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Standardized clean white ChartContainer card (#FFFFFF, #E8EAF2 border) for Recharts modules.
 */
export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  action,
  legend,
  loading = false,
  empty = false,
  emptyMessage = 'No chart data available for this period.',
  className,
  children,
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl p-6 bg-[#FFFFFF] border border-[#E8EAF2] shadow-card-light flex flex-col justify-between gap-4',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#171A2B] font-display tracking-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-[#687087] mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {legend && legend.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              {legend.map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-2xs font-semibold text-[#687087]">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          )}
          {action}
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full" rounded="2xl" />
      ) : empty ? (
        <div className="h-72 flex items-center justify-center rounded-xl border border-dashed border-[#E8EAF2] bg-[#F8F9FC] px-6 text-center">
          <p className="text-xs font-medium text-[#687087]">{emptyMessage}</p>
        </div>
      ) : (
        <div className="w-full">{children}</div>
      )}
    </div>
  );
};
