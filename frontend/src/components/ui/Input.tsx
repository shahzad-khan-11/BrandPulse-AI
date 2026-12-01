import React, { forwardRef } from 'react';
import { cn } from '../../lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

/**
 * Accessible form input styled for BrandPulse AI light surfaces (#FFFFFF / #E8EAF2 / #6D4AFF).
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, leftIcon, rightSlot, className, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-2xs font-bold uppercase tracking-wider text-[#687087]"
          >
            {label}
          </label>
        )}

        <div className="relative group">
          {leftIcon && (
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#687087] group-focus-within:text-[#6D4AFF] transition-colors pointer-events-none">
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full h-11 rounded-xl bg-[#FFFFFF] border border-[#E8EAF2] text-sm text-[#171A2B] placeholder:text-[#8E95AA] transition-all duration-200',
              'hover:border-[#CBD1E1] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/20 focus:outline-none',
              leftIcon ? 'pl-10' : 'pl-4',
              rightSlot ? 'pr-11' : 'pr-4',
              error && 'border-[#EF476F] focus:border-[#EF476F] focus:ring-[#EF476F]/20',
              className
            )}
            {...props}
          />

          {rightSlot && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
              {rightSlot}
            </span>
          )}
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

Input.displayName = 'Input';
