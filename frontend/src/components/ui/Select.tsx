import React, { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { popoverVariants, resolveMotionVariants } from '../../lib/motion';

export interface SelectOption {
  label: string;
  value: string;
  description?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options?: SelectOption[];
}

/**
 * Standardized native select dropdown matching BrandPulse AI design tokens.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, hint, error, options, children, className, id, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id || generatedId;

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-[#111827] tracking-tight"
          >
            {label}
          </label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={Boolean(error)}
            className={cn(
              'w-full h-11 appearance-none rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] pl-3.5 pr-10 text-sm font-medium text-[#111827] transition-all duration-200 cursor-pointer',
              'hover:border-[#CBD5E1] focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/20 focus:outline-none',
              error && 'border-[#E11D48] focus:border-[#E11D48] focus:ring-[#E11D48]/20',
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

          <ChevronDown className="h-4 w-4 text-[#64748B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {error ? (
          <p className="text-2xs font-semibold text-[#BE123C]">{error}</p>
        ) : hint ? (
          <p className="text-2xs text-[#64748B]">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';

export interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label?: string;
  hint?: string;
  error?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  clearable?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  className?: string;
  id?: string;
}

/**
 * Accessible searchable combobox select with keyboard navigation, optional clear control,
 * and Framer Motion popover transitions.
 */
export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  onChange,
  options,
  label,
  hint,
  error,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search options...',
  emptyMessage = 'No matching options found.',
  clearable = false,
  disabled = false,
  leftIcon,
  className,
  id,
}) => {
  const generatedId = useId();
  const controlId = id || generatedId;
  const shouldReduceMotion = useReducedMotion();

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectValue = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target && !target.disabled) {
        selectValue(target);
      }
    }
  };

  return (
    <div ref={containerRef} className={cn('space-y-1.5 w-full relative', className)}>
      {label && (
        <label
          htmlFor={controlId}
          className="block text-xs font-semibold text-[#111827] tracking-tight"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <button
          id={controlId}
          type="button"
          role="combobox"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-invalid={Boolean(error)}
          disabled={disabled}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          onKeyDown={handleKeyDown}
          className={cn(
            'w-full h-11 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 text-sm text-left flex items-center justify-between gap-2 transition-all duration-200 cursor-pointer',
            'hover:border-[#CBD5E1] focus:outline-none focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/20',
            isOpen && 'border-[#635BFF] ring-2 ring-[#635BFF]/20',
            error && 'border-[#E11D48] focus:border-[#E11D48] focus:ring-[#E11D48]/20',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          <span className="flex items-center gap-2.5 min-w-0 flex-1">
            {leftIcon && <span className="text-[#64748B] shrink-0">{leftIcon}</span>}
            {selectedOption ? (
              <span className="flex items-center gap-2 min-w-0">
                {selectedOption.icon && (
                  <span className="shrink-0">{selectedOption.icon}</span>
                )}
                <span className="font-medium text-[#111827] truncate">
                  {selectedOption.label}
                </span>
              </span>
            ) : (
              <span className="text-[#94A3B8] truncate">{placeholder}</span>
            )}
          </span>

          <span className="flex items-center gap-1 shrink-0">
            {clearable && selectedOption && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Clear selection"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                className="p-1 rounded-md text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown
              className={cn(
                'h-4 w-4 text-[#64748B] transition-transform duration-200',
                isOpen && 'rotate-180 text-[#635BFF]'
              )}
            />
          </span>
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              variants={resolveMotionVariants(popoverVariants, shouldReduceMotion)}
              initial="initial"
              animate="animate"
              exit="exit"
              onKeyDown={handleKeyDown}
              className="absolute z-45 left-0 right-0 mt-1.5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_14px_34px_-8px_rgba(17,24,39,0.14)] overflow-hidden"
            >
              <div className="p-2 border-b border-[#EDF2F7] bg-[#FAFBFD]">
                <div className="relative flex items-center">
                  <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-3 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full h-9 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] pl-8.5 pr-3 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/15 focus:outline-none"
                  />
                </div>
              </div>

              <ul
                role="listbox"
                aria-labelledby={controlId}
                className="max-h-60 overflow-y-auto p-1.5 space-y-0.5"
              >
                {filteredOptions.length === 0 ? (
                  <li className="py-6 px-3 text-center text-xs text-[#64748B]">
                    {emptyMessage}
                  </li>
                ) : (
                  filteredOptions.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = idx === activeIndex;

                    return (
                      <li
                        key={opt.value}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={opt.disabled}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => selectValue(opt)}
                        className={cn(
                          'flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer select-none',
                          opt.disabled && 'opacity-45 cursor-not-allowed',
                          isSelected
                            ? 'bg-[#EDE9FE] text-[#4F46E5] font-semibold'
                            : isHighlighted
                            ? 'bg-[#F7F8FC] text-[#111827]'
                            : 'text-[#111827] hover:bg-[#F7F8FC]'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                          <div className="min-w-0">
                            <p className="truncate font-medium">{opt.label}</p>
                            {opt.description && (
                              <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                                {opt.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {isSelected && <Check className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />}
                      </li>
                    );
                  })
                )}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {error ? (
        <p className="text-2xs font-semibold text-[#BE123C]">{error}</p>
      ) : hint ? (
        <p className="text-2xs text-[#64748B]">{hint}</p>
      ) : null}
    </div>
  );
};
