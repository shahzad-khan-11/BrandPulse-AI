import React, { createContext, useContext, useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { SPRING_SNAPPY } from '../../lib/motion';

export type TabsVariant = 'pill' | 'underline' | 'segmented';

interface TabsContextValue {
  value: string;
  onChange: (nextValue: string) => void;
  variant: TabsVariant;
  layoutGroupId: string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error('Tabs subcomponents must be rendered inside <Tabs>');
  }
  return ctx;
}

export interface TabsProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
  className?: string;
  children: React.ReactNode;
}

/**
 * Accessible animated Tabs container with Framer Motion shared layout indicator.
 */
export const Tabs: React.FC<TabsProps> = ({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  variant = 'pill',
  className,
  children,
}) => {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const layoutGroupId = useId();
  const isControlled = controlledValue !== undefined;
  const currentValue = isControlled ? controlledValue : internalValue;

  const handleChange = (nextValue: string) => {
    if (!isControlled) setInternalValue(nextValue);
    onValueChange?.(nextValue);
  };

  return (
    <TabsContext.Provider
      value={{ value: currentValue, onChange: handleChange, variant, layoutGroupId }}
    >
      <div className={cn('w-full', className)}>{children}</div>
    </TabsContext.Provider>
  );
};

export interface TabsListProps extends React.HTMLAttributes<HTMLDivElement> {
  fullWidth?: boolean;
}

export const TabsList: React.FC<TabsListProps> = ({
  fullWidth = false,
  className,
  children,
  ...props
}) => {
  const { variant } = useTabsContext();

  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex items-center gap-1',
        variant === 'segmented' &&
          'p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]',
        variant === 'pill' && 'flex-wrap gap-1.5',
        variant === 'underline' && 'border-b border-[#E2E8F0] gap-4 w-full',
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

export const TabsTrigger: React.FC<TabsTriggerProps> = ({
  value,
  icon,
  badge,
  className,
  children,
  onClick,
  ...props
}) => {
  const { value: activeValue, onChange, variant, layoutGroupId } = useTabsContext();
  const shouldReduceMotion = useReducedMotion();
  const isActive = activeValue === value;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={(e) => {
        onChange(value);
        onClick?.(e);
      }}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 font-semibold text-xs transition-colors duration-150 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40',
        variant === 'pill' && 'px-3.5 py-2 rounded-xl',
        variant === 'segmented' && 'flex-1 px-3.5 py-2 rounded-lg',
        variant === 'underline' && 'px-1 pb-3 pt-1',
        isActive
          ? variant === 'underline'
            ? 'text-[#635BFF]'
            : 'text-[#111827]'
          : 'text-[#64748B] hover:text-[#111827]',
        className
      )}
      {...props}
    >
      {isActive && variant === 'segmented' && (
        <motion.span
          layoutId={shouldReduceMotion ? undefined : `${layoutGroupId}-seg`}
          transition={shouldReduceMotion ? { duration: 0 } : SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute inset-0 rounded-lg bg-[#FFFFFF] shadow-xs border border-[#E2E8F0]/80"
        />
      )}

      {isActive && variant === 'pill' && (
        <motion.span
          layoutId={shouldReduceMotion ? undefined : `${layoutGroupId}-pill`}
          transition={shouldReduceMotion ? { duration: 0 } : SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute inset-0 rounded-xl bg-[#EDE9FE] border border-[#DDD6FE]"
        />
      )}

      {isActive && variant === 'underline' && (
        <motion.span
          layoutId={shouldReduceMotion ? undefined : `${layoutGroupId}-underline`}
          transition={shouldReduceMotion ? { duration: 0 } : SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#635BFF]"
        />
      )}

      <span
        className={cn(
          'relative z-10 inline-flex items-center gap-1.5',
          isActive && variant === 'pill' && 'text-[#4F46E5]'
        )}
      >
        {icon && <span className="shrink-0">{icon}</span>}
        <span>{children}</span>
        {badge}
      </span>
    </button>
  );
};

export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

export const TabsContent: React.FC<TabsContentProps> = ({
  value,
  className,
  children,
  ...props
}) => {
  const { value: activeValue } = useTabsContext();
  if (activeValue !== value) return null;

  return (
    <div role="tabpanel" className={cn('mt-4', className)} {...props}>
      {children}
    </div>
  );
};
