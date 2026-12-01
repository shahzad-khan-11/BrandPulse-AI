import React, { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options?: SelectOption[];
}

/**
 * Standardized light select dropdown matching BrandPulse AI input tokens.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, hint, error, options, children, className, id, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-2xs font-bold uppercase tracking-wider text-[#687087]"
          >
            {label}
          </label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              'w-full h-11 appearance-none rounded-xl bg-[#FFFFFF] border border-[#E8EAF2] pl-4 pr-10 text-sm font-medium text-[#171A2B] transition-all duration-200 cursor-pointer',
              'hover:border-[#CBD1E1] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/20 focus:outline-none',
              error && 'border-[#EF476F] focus:border-[#EF476F] focus:ring-[#EF476F]/20',
              className
            )}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                    {opt.label}
                  </option>
                ))
              : children}
          </select>

          <ChevronDown className="h-4 w-4 text-[#687087] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {error ? (
          <p className="text-2xs font-semibold text-[#EF476F]">{error}</p>
        ) : hint ? (
          <p className="text-2xs text-[#687087]">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
