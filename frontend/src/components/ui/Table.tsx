import React from 'react';
import { cn } from '../../lib/utils';

export const TableContainer: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'w-full overflow-x-auto rounded-2xl border border-[#E8EAF2] bg-[#FFFFFF] shadow-card-light',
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
    className={cn('w-full text-left border-collapse text-xs', className)}
    {...props}
  />
);

export const TableHead: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  ...props
}) => (
  <thead
    className={cn(
      'bg-[#F8F9FC] border-b border-[#E8EAF2] text-2xs font-bold uppercase tracking-wider text-[#687087]',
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
    className={cn('divide-y divide-[#E8EAF2] text-[#171A2B]', className)}
    {...props}
  />
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  className,
  ...props
}) => (
  <tr
    className={cn('transition-colors duration-150 hover:bg-[#F8F9FC]', className)}
    {...props}
  />
);

export const TableHeaderCell: React.FC<React.ThHTMLAttributes<HTMLTableCellElement>> = ({
  className,
  ...props
}) => <th className={cn('py-3.5 px-4 font-bold', className)} {...props} />;

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({
  className,
  ...props
}) => <td className={cn('py-3.5 px-4 align-middle', className)} {...props} />;

interface TableEmptyStateProps {
  colSpan: number;
  title?: string;
  description?: string;
  icon?: React.ReactNode;
}

export const TableEmptyState: React.FC<TableEmptyStateProps> = ({
  colSpan,
  title = 'No records available',
  description,
  icon,
}) => (
  <tr>
    <td colSpan={colSpan} className="py-12 px-6 text-center">
      <div className="flex flex-col items-center justify-center gap-2 text-[#687087]">
        {icon}
        <p className="text-sm font-bold text-[#171A2B]">{title}</p>
        {description && <p className="text-xs text-[#687087] max-w-sm">{description}</p>}
      </div>
    </td>
  </tr>
);
