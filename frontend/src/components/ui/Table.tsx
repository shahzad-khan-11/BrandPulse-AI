import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

export const TableContainer: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'w-full overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-card-light',
      className
    )}
    {...props}
  />
);

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({
  className,
  ...props
}) => (
  <table
    className={cn('w-full text-left border-collapse text-xs font-body', className)}
    {...props}
  />
);

export const TableHead: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  ...props
}) => (
  <thead
    className={cn(
      'bg-[#F7F8FC] border-b border-[#E2E8F0] text-2xs font-bold uppercase tracking-wider text-[#64748B]',
      className
    )}
    {...props}
  />
);

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  ...props
}) => (
  <tbody
    className={cn('divide-y divide-[#E2E8F0] text-[#111827]', className)}
    {...props}
  />
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  className,
  ...props
}) => (
  <tr
    className={cn('transition-colors duration-150 hover:bg-[#F7F8FC]', className)}
    {...props}
  />
);

export interface TableHeaderCellProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  sortable?: boolean;
  sortDirection?: 'asc' | 'desc' | null;
  onSort?: () => void;
}

export const TableHeaderCell: React.FC<TableHeaderCellProps> = ({
  className,
  sortable = false,
  sortDirection = null,
  onSort,
  children,
  ...props
}) => {
  const SortIcon =
    sortDirection === 'asc'
      ? ArrowUp
      : sortDirection === 'desc'
      ? ArrowDown
      : ArrowUpDown;

  return (
    <th className={cn('py-3.5 px-4 font-bold whitespace-nowrap', className)} {...props}>
      {sortable && onSort ? (
        <button
          type="button"
          onClick={onSort}
          className="inline-flex items-center gap-1.5 text-left hover:text-[#111827] transition-colors cursor-pointer"
        >
          <span>{children}</span>
          <SortIcon
            className={cn(
              'h-3 w-3 shrink-0',
              sortDirection ? 'text-[#635BFF]' : 'text-[#94A3B8]'
            )}
          />
        </button>
      ) : (
        children
      )}
    </th>
  );
};

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({
  className,
  ...props
}) => <td className={cn('py-3.5 px-4 align-middle tabular-nums', className)} {...props} />;

interface TableEmptyStateProps {
  colSpan: number;
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const TableEmptyState: React.FC<TableEmptyStateProps> = ({
  colSpan,
  title = 'No records available',
  description,
  icon,
  action,
}) => (
  <tr>
    <td colSpan={colSpan} className="py-12 px-6 text-center">
      <div className="flex flex-col items-center justify-center gap-2 text-[#64748B]">
        {icon}
        <p className="text-sm font-bold text-[#111827] font-display">{title}</p>
        {description && <p className="text-xs text-[#64748B] max-w-sm">{description}</p>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </td>
  </tr>
);

export interface TablePaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  onPageChange: (nextPage: number) => void;
  className?: string;
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  page,
  totalPages,
  totalItems,
  onPageChange,
  className,
}) => {
  if (totalPages <= 1) return null;

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-[#E2E8F0] bg-[#FAFBFD] text-xs text-[#64748B]',
        className
      )}
    >
      <span className="font-medium tabular-nums">
        Page <strong className="text-[#111827]">{page}</strong> of{' '}
        <strong className="text-[#111827]">{totalPages}</strong>
        {typeof totalItems === 'number' && (
          <span className="ml-1.5 text-[#94A3B8]">({totalItems} records)</span>
        )}
      </span>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#111827] font-semibold hover:bg-[#F7F8FC] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#111827] font-semibold hover:bg-[#F7F8FC] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
