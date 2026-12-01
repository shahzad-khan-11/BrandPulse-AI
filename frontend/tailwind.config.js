/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          canvas: '#F8F9FC',
          card: '#FFFFFF',
          border: '#E8EAF2',
          lavender: '#F1EDFF',
          'soft-blue': '#EAF2FF',
          'soft-green': '#E8F8F0',
          'soft-pink': '#FFF0F3',
          text: '#171A2B',
          muted: '#687087',
          purple: '#6D4AFF',
          violet: '#8B5CF6',
          blue: '#4785F5',
          teal: '#14B8A6',
          white: '#FFFFFF',
        },
        analytics: {
          positive: '#16A36A',
          negative: '#EF476F',
          neutral: '#F4A62A',
          blue: '#4785F5',
          purple: '#8B5CF6',
          teal: '#14B8A6',
        },
        primary: {
          50: '#F1EDFF',
          100: '#E4DBFF',
          200: '#CCBFFF',
          300: '#B099FF',
          400: '#8B5CF6',
          500: '#6D4AFF',
          600: '#5B38F0',
          700: '#4A28D4',
          800: '#3B1FA8',
          900: '#2D1882',
          950: '#171A2B',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        xxs: ['0.6875rem', { lineHeight: '1rem' }],
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
        '2.5xl': ['1.625rem', { lineHeight: '2rem' }],
        '3.5xl': ['2rem', { lineHeight: '2.375rem' }],
        '4.5xl': ['2.625rem', { lineHeight: '2.875rem' }],
      },
      spacing: {
        4.5: '1.125rem',
      },
      zIndex: {
        25: '25',
      },
      scale: {
        98: '0.98',
        102: '1.02',
      },
      boxShadow: {
        'glow-sm': '0 2px 8px rgba(109, 74, 255, 0.14)',
        'glow-md': '0 6px 18px -4px rgba(109, 74, 255, 0.25)',
        'glow-lg': '0 14px 32px -8px rgba(109, 74, 255, 0.28)',
        'card-dark': '0 1px 2px rgba(23, 26, 43, 0.04), 0 8px 24px -8px rgba(23, 26, 43, 0.06)',
        'card-light': '0 1px 2px rgba(23, 26, 43, 0.04), 0 8px 24px -8px rgba(23, 26, 43, 0.06)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-up': 'slideUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-up': 'scaleUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'float-slow': 'float 8s ease-in-out infinite',
        'float-medium': 'float 5s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2.5s ease-in-out infinite',
        shimmer: 'shimmer 2.5s linear infinite',
        shake: 'shake 0.4s ease-in-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(24px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleUp: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-15px) rotate(3deg)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.2', filter: 'blur(40px)' },
          '50%': { opacity: '0.45', filter: 'blur(55px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-6px)' },
          '75%': { transform: 'translateX(6px)' },
        },
      },
    },
  },
  plugins: [],
};
