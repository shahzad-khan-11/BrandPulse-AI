import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';

interface ToggleSwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}

/**
 * Accessible switch control styled with BrandPulse AI primary indigo tokens.
 */
export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  id,
  checked,
  onChange,
  disabled = false,
  label,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40 cursor-pointer',
        checked
          ? 'bg-[#635BFF] border-[#635BFF]'
          : 'bg-[#E2E8F0] border-[#CBD5E1]',
        disabled && 'opacity-50 cursor-not-allowed'
      )}
    >
      <motion.span
        layout
        transition={
          shouldReduceMotion
            ? { duration: 0.05 }
            : { type: 'spring', stiffness: 500, damping: 32 }
        }
        className={cn(
          'pointer-events-none inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs',
          checked ? 'translate-x-5' : 'translate-x-0.5'
        )}
      />
    </button>
  );
};

interface SettingToggleRowProps {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  badge?: React.ReactNode;
}

/**
 * Aligned settings preference row with clear label, explanation, optional status badge, and switch.
 */
export const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  id,
  title,
  description,
  checked,
  onChange,
  disabled = false,
  badge,
}) => {
  return (
    <div className="flex items-start sm:items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={id}
            className="text-sm font-semibold text-[#111827] cursor-pointer select-none"
          >
            {title}
          </label>
          {badge}
        </div>
        <p className="text-xs text-[#64748B] leading-relaxed">{description}</p>
      </div>
      <div className="pt-0.5 sm:pt-0 shrink-0">
        <ToggleSwitch
          id={id}
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          label={title}
        />
      </div>
    </div>
  );
};
