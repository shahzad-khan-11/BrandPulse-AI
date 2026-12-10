/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Monitor, Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'brandpulse-theme';
const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const resolveThemeValue = (mode: ThemeMode): ResolvedTheme => {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
};

const applyThemeToDom = (resolved: ResolvedTheme) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);
  root.style.colorScheme = resolved;
  if (!root.classList.contains('bp-intro-boot')) {
    root.style.backgroundColor = resolved === 'dark' ? '#090D19' : '#F8F9FC';
  }
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveThemeValue(themeMode)
  );

  const syncDom = useCallback((mode: ThemeMode) => {
    const resolved = resolveThemeValue(mode);
    setResolvedTheme(resolved);
    applyThemeToDom(resolved);
  }, []);

  useEffect(() => {
    syncDom(themeMode);
    if (themeMode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => syncDom('system');
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, [themeMode, syncDom]);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setThemeModeState(mode);
      try {
        localStorage.setItem(STORAGE_KEY, mode);
      } catch {
        // ignore storage errors
      }
      syncDom(mode);
    },
    [syncDom]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  }, [resolvedTheme, setThemeMode]);

  return (
    <ThemeContext.Provider value={{ themeMode, resolvedTheme, setThemeMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      themeMode: 'light',
      resolvedTheme: 'light',
      setThemeMode: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
};

/**
 * Animated Sun/Moon/System theme switcher compatible with Light and Dark headers.
 */
export const ThemeToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { themeMode, resolvedTheme, toggleTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();

  const label =
    themeMode === 'system'
      ? `Theme: System (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`
      : themeMode === 'dark'
        ? 'Theme: Dark'
        : 'Theme: Light';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={`${label} — click to switch`}
      aria-label={label}
      className={`h-9 ${
        compact ? 'w-9' : 'px-3 gap-1.5'
      } inline-flex items-center justify-center rounded-xl bg-[#FFFFFF]/80 dark:bg-[#151C2E]/90 border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 text-[#64748B] dark:text-[#AAB4C8] hover:text-[#101321] dark:hover:text-[#F8FAFC] transition-all duration-200 cursor-pointer shrink-0`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={themeMode}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -35, scale: 0.8 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 35, scale: 0.8 }}
          transition={{ duration: 0.2 }}
          className="inline-flex items-center justify-center"
        >
          {themeMode === 'dark' ? (
            <Moon className="h-4 w-4 text-[#818CF8]" />
          ) : themeMode === 'system' ? (
            <Monitor className="h-4 w-4 text-[#A78BFA]" />
          ) : (
            <Sun className="h-4 w-4 text-[#D97706]" />
          )}
        </motion.span>
      </AnimatePresence>
      {!compact && (
        <span className="hidden xl:inline text-xs font-semibold capitalize">
          {themeMode}
        </span>
      )}
    </button>
  );
};
