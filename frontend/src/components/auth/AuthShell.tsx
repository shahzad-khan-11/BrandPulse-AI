import React, { createContext, useContext, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Activity, AlertCircle, CheckCircle2, Eye, EyeOff, Sparkles } from 'lucide-react';
import {
  EASE_OUT_EXPO,
  authCardVariants,
  authHeaderItemVariants,
  authHeaderStaggerVariants,
} from '../../lib/motion';
import { ThemeToggle } from '../../context/ThemeContext';

const AuthLayoutContext = createContext(false);

/**
 * Persistent light-theme lavender backdrop with subtle radial ambient washes
 * and low-amplitude floating decorative shapes (no heavy CSS blurs).
 */
export const AuthBackdrop: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFFFFF] via-[#F7F8FC] to-[#F7F8FC] dark:from-[#090D19] dark:via-[#0D1324] dark:to-[#090D19] text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center px-4 py-6 sm:p-6 relative overflow-hidden font-sans selection:bg-[#EDE9FE] selection:text-[#635BFF] dark:selection:bg-[#818CF8]/30 dark:selection:text-[#F8FAFC]">
      <div className="fixed top-4 right-4 z-30">
        <ThemeToggle compact />
      </div>
      {/* Subtle Decorative Lavender Ambient Washes & Geometric Shapes */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {/* Soft radial gradient washes (lightweight, crisp, no heavy blur) */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : { y: [0, -10, 0], x: [0, 8, 0] }
          }
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-36 -left-32 h-[420px] w-[420px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(139, 92, 246, 0.14) 0%, rgba(241, 237, 255, 0.5) 45%, rgba(255, 255, 255, 0) 72%)',
          }}
        />
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : { y: [0, 12, 0], x: [0, -10, 0] }
          }
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-36 -right-28 h-[460px] w-[460px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(71, 133, 245, 0.13) 0%, rgba(234, 242, 255, 0.55) 48%, rgba(255, 255, 255, 0) 74%)',
          }}
        />

        {/* Delicate dot matrix pattern masked softly around center */}
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: 'radial-gradient(rgba(99, 91, 255, 0.09) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            maskImage: 'radial-gradient(ellipse 75% 70% at 50% 50%, #000 35%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 70% at 50% 50%, #000 35%, transparent 100%)',
          }}
        />

        {/* Subtle geometric glass shapes */}
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, -8, 0], rotate: [12, 15, 12] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="hidden md:block absolute top-[15%] left-[11%] h-20 w-20 rounded-2xl border border-[#635BFF]/15 bg-white/55 shadow-[0_8px_24px_-12px_rgba(99,91,255,0.2)]"
        />
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, 10, 0] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="hidden md:block absolute bottom-[17%] right-[11%] h-16 w-16 rounded-full border border-[#8B5CF6]/20 bg-[#EDE9FE]/65"
        />
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, -7, 0], rotate: [-8, -4, -8] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          className="hidden lg:block absolute top-[22%] right-[15%] h-11 w-11 rounded-xl border border-[#2563EB]/20 bg-white/65"
        />
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, 6, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="hidden lg:block absolute bottom-[24%] left-[15%] h-6 w-6 rounded-full border border-[#635BFF]/20 bg-[#E9E2FF]/70"
        />
      </div>

      <div className="relative z-10 w-full flex items-center justify-center">{children}</div>
    </div>
  );
};

/**
 * Shared layout wrapper for Login <-> Signup transitions so the background
 * remains completely continuous while cards transition smoothly.
 */
export const AuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <AuthLayoutContext.Provider value={true}>
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={shouldReduceMotion ? undefined : { opacity: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
      >
        <AuthBackdrop>{children}</AuthBackdrop>
      </motion.div>
    </AuthLayoutContext.Provider>
  );
};

interface AuthShellProps {
  badgeText?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  direction?: number;
  isLoading?: boolean;
  activeMode?: 'login' | 'register';
  onModeSwitch?: (mode: 'login' | 'register') => void;
}

/**
 * Shared light-theme authentication card with subtle purple accents, staggered header,
 * optional mode switcher, and smooth directional entrance/exit transitions.
 */
export const AuthShell: React.FC<AuthShellProps> = ({
  badgeText = 'Multi-Brand Intelligence Workspace',
  title,
  subtitle,
  children,
  footer,
  direction = 0,
  isLoading = false,
  activeMode,
  onModeSwitch,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const isInsideAuthLayout = useContext(AuthLayoutContext);

  const card = (
    <motion.div
      custom={direction}
      variants={authCardVariants}
      initial={shouldReduceMotion ? false : 'initial'}
      animate="animate"
      exit={shouldReduceMotion ? undefined : 'exit'}
      className="w-full max-w-md bg-[#FFFFFF] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_-20px_rgba(99,91,255,0.16),0_8px_24px_-12px_rgba(23,26,43,0.07)] dark:shadow-[0_24px_60px_-18px_rgba(0,0,0,0.65)] relative z-10 overflow-hidden"
    >
      {/* Top purple gradient accent strip + subtle loading sweep */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#635BFF] via-[#8B5CF6] to-[#2563EB] overflow-hidden"
      >
        {isLoading && !shouldReduceMotion && (
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '200%' }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            className="h-full w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
          />
        )}
      </div>

      {/* Brand Header with staggered entrance */}
      <motion.div
        variants={authHeaderStaggerVariants}
        initial={shouldReduceMotion ? false : 'hidden'}
        animate="visible"
        className="text-center mb-5"
      >
        <motion.div
          variants={authHeaderItemVariants}
          className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] flex items-center justify-center mx-auto shadow-[0_10px_22px_-6px_rgba(99,91,255,0.42)] ring-4 ring-[#EDE9FE]"
        >
          <Activity className="h-6 w-6 text-white" />
        </motion.div>

        <motion.div variants={authHeaderItemVariants} className="mt-3.5 flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] dark:bg-[#818CF8]/15 border border-[#DDD6FE] dark:border-[#818CF8]/30 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#635BFF] dark:text-[#A5B4FC]">
            <Sparkles className="h-3 w-3 shrink-0" />
            <span>{badgeText}</span>
          </span>
        </motion.div>

        <motion.div variants={authHeaderItemVariants}>
          <AnimatePresence mode="wait">
            <motion.h1
              key={title}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="text-2xl font-extrabold tracking-tight mt-3 text-[#111827] dark:text-[#F8FAFC] font-display"
            >
              {title}
            </motion.h1>
          </AnimatePresence>
        </motion.div>

        {subtitle && (
          <motion.div variants={authHeaderItemVariants}>
            <AnimatePresence mode="wait">
              <motion.p
                key={subtitle}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="text-xs text-[#64748B] dark:text-[#AAB4C8] mt-1.5 leading-relaxed"
              >
                {subtitle}
              </motion.p>
            </AnimatePresence>
          </motion.div>
        )}
      </motion.div>

      {/* Smooth segmented mode switcher between Sign In and Create Account */}
      {activeMode && onModeSwitch && (
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-xl bg-[#F7F8FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044]"
        >
          {(['login', 'register'] as const).map((mode) => {
            const isActive = activeMode === mode;
            return (
              <motion.button
                key={mode}
                type="button"
                role="tab"
                aria-selected={isActive}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                onClick={() => {
                  if (!isActive) onModeSwitch(mode);
                }}
                className={`h-9 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF] ${
                  isActive
                    ? 'bg-[#FFFFFF] dark:bg-[#090D19] text-[#635BFF] dark:text-[#A5B4FC] shadow-[0_2px_8px_-2px_rgba(99,91,255,0.2)]'
                    : 'text-[#64748B] dark:text-[#AAB4C8] hover:text-[#111827] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </motion.button>
            );
          })}
        </div>
      )}

      {children}

      {footer && (
        <div className="text-center text-xs text-[#64748B] dark:text-[#AAB4C8] mt-6 font-medium space-y-2.5 pt-5 border-t border-[#E2E8F0] dark:border-[#293044]">
          {footer}
        </div>
      )}
    </motion.div>
  );

  if (isInsideAuthLayout) {
    return card;
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={shouldReduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
    >
      <AuthBackdrop>{card}</AuthBackdrop>
    </motion.div>
  );
};

interface AuthFeedbackBannerProps {
  type: 'error' | 'info' | 'success';
  message: string;
}

/**
 * Animated error, info, and success banner that expands smoothly without jarring layout jumps.
 */
export const AuthFeedbackBanner: React.FC<AuthFeedbackBannerProps> = ({ type, message }) => {
  const shouldReduceMotion = useReducedMotion();

  const styles =
    type === 'error'
      ? 'bg-[#FFE4E6] border-[#FECDD3] text-[#E11D48]'
      : type === 'success'
      ? 'bg-[#CCFBF1] border-[#99F6E4] text-[#0F766E]'
      : 'bg-[#EDE9FE] border-[#C7D2FE] text-[#635BFF]';

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, height: 0, y: -4 }}
      animate={{ opacity: 1, height: 'auto', y: 0 }}
      exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0, y: -4 }}
      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
      className="overflow-hidden"
    >
      <div
        role={type === 'error' ? 'alert' : 'status'}
        aria-live={type === 'error' ? 'assertive' : 'polite'}
        className={`mb-4 p-3.5 rounded-xl border text-xs font-semibold flex items-start gap-2.5 ${styles}`}
      >
        {type === 'error' ? (
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        )}
        <span className="leading-relaxed">{message}</span>
      </div>
    </motion.div>
  );
};

interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
  icon: React.ReactNode;
  rightLabelSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  hasError?: boolean;
}

/**
 * Accessible input field with smooth focus border, soft lavender focus ring,
 * and icon micro-interaction that never interferes with typing.
 */
export const AuthInput: React.FC<AuthInputProps> = ({
  label,
  id,
  icon,
  rightLabelSlot,
  rightSlot,
  hasError = false,
  className = '',
  onFocus,
  onBlur,
  ...inputProps
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [isFocused, setIsFocused] = useState(false);

  const wrapperClasses = hasError
    ? isFocused
      ? 'border-[#E11D48] shadow-[0_0_0_4px_rgba(225,29,72,0.12)] bg-[#FFFFFF] dark:bg-[#151C2E]'
      : 'border-[#E11D48]/60 bg-[#FFFFFF] dark:bg-[#151C2E]'
    : isFocused
    ? 'border-[#635BFF] dark:border-[#818CF8] shadow-[0_0_0_4px_rgba(99,91,255,0.12),0_4px_14px_-4px_rgba(99,91,255,0.18)] bg-[#FFFFFF] dark:bg-[#151C2E]'
    : 'border-[#E2E8F0] dark:border-[#293044] hover:border-[#CFC7F8] dark:hover:border-[#818CF8]/60 bg-[#FFFFFF] dark:bg-[#151C2E]';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className={`block text-2xs font-bold uppercase tracking-wider transition-colors duration-200 ${
            hasError
              ? 'text-[#E11D48] dark:text-[#FDA4AF]'
              : isFocused
              ? 'text-[#4F46E5] dark:text-[#A5B4FC]'
              : 'text-[#64748B] dark:text-[#AAB4C8]'
          }`}
        >
          {label}
        </label>
        {rightLabelSlot}
      </div>

      <div
        className={`relative flex items-center h-11 rounded-xl border transition-all duration-200 ${wrapperClasses}`}
      >
        <motion.span
          animate={
            shouldReduceMotion
              ? undefined
              : { scale: isFocused ? 1.07 : 1 }
          }
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          className={`pl-3.5 pr-2.5 flex items-center justify-center shrink-0 pointer-events-none transition-colors duration-200 ${
            hasError
              ? 'text-[#E11D48]'
              : isFocused
              ? 'text-[#635BFF] dark:text-[#818CF8]'
              : 'text-[#94A3B8]'
          }`}
        >
          {icon}
        </motion.span>

        <input
          id={id}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          className={`w-full h-full !bg-transparent !border-0 focus:!border-0 focus:!shadow-none focus:!outline-none text-sm text-[#111827] dark:text-[#F8FAFC] placeholder-[#94A3B8] dark:placeholder-[#64748B] ${
            rightSlot ? 'pr-1' : 'pr-3.5'
          } ${className}`}
          {...inputProps}
        />

        {rightSlot && <div className="pr-2 flex items-center shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
};

interface AuthPasswordToggleProps {
  visible: boolean;
  onToggle: () => void;
  ariaLabel: string;
}

/**
 * Animated password visibility toggle button.
 */
export const AuthPasswordToggle: React.FC<AuthPasswordToggleProps> = ({
  visible,
  onToggle,
  ariaLabel,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      whileTap={shouldReduceMotion ? undefined : { scale: 0.88 }}
      onClick={onToggle}
      aria-label={ariaLabel}
      aria-pressed={visible}
      className="h-7 w-7 rounded-lg flex items-center justify-center text-[#64748B] dark:text-[#AAB4C8] hover:text-[#635BFF] dark:hover:text-[#A5B4FC] hover:bg-[#EDE9FE] dark:hover:bg-[#818CF8]/18 transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={visible ? 'visible' : 'hidden'}
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.78, rotate: -12 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.78, rotate: 12 }}
          transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
          className="flex items-center justify-center"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
};

interface AuthSubmitButtonProps {
  loading: boolean;
  disabled?: boolean;
  loadingText: string;
  idleContent: React.ReactNode;
}

/**
 * Primary purple gradient submit button with lift hover, click scale, and smooth loading state.
 */
export const AuthSubmitButton: React.FC<AuthSubmitButtonProps> = ({
  loading,
  disabled = false,
  loadingText,
  idleContent,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const isDisabled = disabled || loading;

  return (
    <motion.button
      type="submit"
      disabled={isDisabled}
      whileHover={
        shouldReduceMotion || isDisabled
          ? undefined
          : { y: -1.5, transition: { duration: 0.2, ease: EASE_OUT_EXPO } }
      }
      whileTap={shouldReduceMotion || isDisabled ? undefined : { scale: 0.98 }}
      className="relative w-full h-11 rounded-xl bg-gradient-to-r from-[#635BFF] via-[#7C3AED] to-[#8B5CF6] hover:from-[#4F46E5] hover:via-[#6C42F4] hover:to-[#7C4DF0] text-white font-semibold text-sm shadow-[0_6px_18px_-4px_rgba(99,91,255,0.4)] hover:shadow-[0_12px_26px_-4px_rgba(99,91,255,0.48)] transition-all duration-200 disabled:opacity-55 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer overflow-hidden"
    >
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.span
            key="loading"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className="inline-flex items-center gap-2.5"
          >
            <span className="relative flex h-4 w-4">
              <span className="animate-spin h-4 w-4 rounded-full border-2 border-white/35 border-t-white" />
            </span>
            <span>{loadingText}</span>
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className="inline-flex items-center gap-2"
          >
            {idleContent}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};
