/**
 * BrandPulse AI — Phase 01 Design System Tokens
 * Modern AI Intelligence + Classic Premium + Cinematic Motion
 */

export const COLORS = {
  // Core Surfaces
  bgMain: '#F8F9FC',
  bgSubtle: '#F1F5F9',
  surfaceWhite: '#FFFFFF',
  surfaceHover: '#FAFBFD',

  // Dark Core Surfaces
  darkBgMain: '#090D19',
  darkBgSecondary: '#101626',
  darkSurface: '#151C2E',
  darkTextPrimary: '#F8FAFC',
  darkTextSecondary: '#AAB4C8',
  darkAccent: '#818CF8',
  darkViolet: '#A78BFA',
  darkBorder: '#293044',

  // Brand & Intelligence Accents
  primaryIndigo: '#635BFF',
  primaryIndigoHover: '#5249F5',
  primaryIndigoActive: '#4338CA',
  secondaryViolet: '#8B5CF6',

  // Typography
  textPrimary: '#101321',
  textSecondary: '#64748B',
  textTertiary: '#94A3B8',
  textOnPrimary: '#FFFFFF',

  // Borders & Dividers
  border: '#E2E8F0',
  borderSubtle: '#EDF2F7',
  borderHover: '#CBD5E1',
  borderIndigo: '#C4B5FD',

  // Soft Semantic Tints
  lavender: '#EDE9FE',
  softBlue: '#DBEAFE',
  mint: '#CCFBF1',
  rose: '#FFE4E6',
  amberTint: '#FEF3C7',

  // Semantic Signals (plus accessible foreground text variants on soft tints)
  positive: '#0D9488',
  positiveText: '#0F766E',
  positiveBorder: '#99F6E4',

  negative: '#E11D48',
  negativeText: '#BE123C',
  negativeBorder: '#FECDD3',

  neutral: '#D97706',
  neutralText: '#B45309',
  neutralBorder: '#FDE68A',

  info: '#3B82F6',
  infoText: '#1D4ED8',
  infoBorder: '#BFDBFE',
} as const;

export const TYPOGRAPHY = {
  fontHeading: '"Plus Jakarta Sans", Inter, system-ui, -apple-system, sans-serif',
  fontBody: 'Inter, system-ui, -apple-system, sans-serif',
  scale: {
    '2xs': { size: '0.6875rem', lineHeight: '1rem' },
    xs: { size: '0.75rem', lineHeight: '1.125rem' },
    sm: { size: '0.875rem', lineHeight: '1.375rem' },
    base: { size: '1rem', lineHeight: '1.5rem' },
    lg: { size: '1.125rem', lineHeight: '1.75rem' },
    xl: { size: '1.25rem', lineHeight: '1.75rem' },
    '2xl': { size: '1.5rem', lineHeight: '2rem' },
    '3xl': { size: '1.875rem', lineHeight: '2.25rem' },
    '4xl': { size: '2.25rem', lineHeight: '2.625rem' },
  },
} as const;

export const SPACING = {
  0.5: '0.125rem',
  1: '0.25rem',
  1.5: '0.375rem',
  2: '0.5rem',
  2.5: '0.625rem',
  3: '0.75rem',
  4: '1rem',
  5: '1.25rem',
  6: '1.5rem',
  8: '2rem',
  10: '2.5rem',
  12: '3rem',
  16: '4rem',
} as const;

export const RADII = {
  xs: '0.375rem',
  sm: '0.5rem',
  md: '0.75rem',
  lg: '1rem',
  xl: '1.25rem',
  '2xl': '1.5rem',
  full: '9999px',
} as const;

export const SHADOWS = {
  xs: '0 1px 2px rgba(17, 24, 39, 0.04)',
  card: '0 1px 2px rgba(17, 24, 39, 0.04), 0 8px 24px -8px rgba(17, 24, 39, 0.06)',
  cardHover:
    '0 8px 20px -6px rgba(17, 24, 39, 0.08), 0 14px 30px -12px rgba(99, 91, 255, 0.16)',
  dropdown: '0 14px 34px -8px rgba(17, 24, 39, 0.14), 0 0 0 1px #E2E8F0',
  modal: '0 24px 60px -14px rgba(17, 24, 39, 0.22), 0 0 0 1px #E2E8F0',
  indigoButton: '0 2px 6px rgba(99, 91, 255, 0.24)',
  indigoButtonHover: '0 8px 20px -4px rgba(99, 91, 255, 0.36)',
  focusRing: '0 0 0 3px rgba(99, 91, 255, 0.22)',
} as const;

export const MOTION_TOKENS = {
  durations: {
    instant: 0.12,
    fast: 0.18,
    base: 0.26,
    slow: 0.42,
    cinematic: 0.6,
  },
  easings: {
    outExpo: [0.16, 1, 0.3, 1] as [number, number, number, number],
    inOutQuint: [0.83, 0, 0.17, 1] as [number, number, number, number],
    smooth: [0.22, 1, 0.36, 1] as [number, number, number, number],
  },
} as const;

export const Z_INDEX = {
  base: 0,
  sticky: 25,
  header: 40,
  dropdown: 45,
  drawer: 50,
  modal: 60,
  toast: 70,
} as const;

export const CHART_PALETTE = {
  indigo: COLORS.primaryIndigo,
  violet: COLORS.secondaryViolet,
  positive: COLORS.positive,
  negative: COLORS.negative,
  neutral: COLORS.neutral,
  blue: '#3B82F6',
  grid: COLORS.border,
  axis: COLORS.textSecondary,
  tooltip: {
    backgroundColor: COLORS.surfaceWhite,
    border: `1px solid ${COLORS.border}`,
    borderRadius: '12px',
    fontSize: '12px',
    boxShadow: SHADOWS.dropdown,
    color: COLORS.textPrimary,
  },
} as const;
