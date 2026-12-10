import React from 'react';
import { BarChart3 } from 'lucide-react';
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
  footer?: React.ReactNode;
  loading?: boolean;
  empty?: boolean;
  emptyMessage?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Standardized clean white ChartContainer card (#FFFFFF, #E2E8F0 border) for Recharts modules.
 */
export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  action,
  legend,
  footer,
  loading = false,
  empty = false,
  emptyMessage = 'No chart data available for this period.',
  className,
  children,
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl p-6 bg-[#FFFFFF] border border-[#E2E8F0] shadow-card-light flex flex-col justify-between gap-4',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-[#111827] font-display tracking-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {legend && legend.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              {legend.map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-2xs font-semibold text-[#64748B]">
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
        <Skeleton className="min-h-[220px] w-full" rounded="2xl" />
      ) : empty ? (
        <div className="min-h-[220px] py-10 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F7F8FC] px-6 text-center">
          <div className="h-9 w-9 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
            <BarChart3 className="h-4 w-4" />
          </div>
          <p className="text-xs font-medium text-[#64748B] max-w-xs">{emptyMessage}</p>
        </div>
      ) : (
        <div className="w-full">{children}</div>
      )}

      {footer && (
        <div className="pt-3 border-t border-[#EDF2F7] text-xs text-[#64748B]">{footer}</div>
      )}
    </div>
  );
};
