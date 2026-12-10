import React, { useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT_EXPO } from '../../lib/motion';
import { clearIntroBootMask } from '../../lib/introLifecycle';

export interface CinematicIntroProps {
  onRevealStart?: () => void;
  onComplete: () => void;
}

interface ParticleSpec {
  id: number;
  x: string;
  y: string;
  size: number;
  delay: number;
  duration: number;
  driftY: number;
}

/**
 * Original ~2.75s BrandPulse AI cinematic startup sequence.
 * Timeline:
 *   0-400ms    : Deep midnight canvas, indigo/violet ambient blooms & subtle pulse particles
 *   400-1000ms : Heartbeat SVG stroke draw + refined logo container scale & glow
 *   1000-1600ms: Concentric pulse rings + blur-to-sharp BrandPulse AI wordmark reveal
 *   1600-2200ms: Tagline "Every conversation matters." + refined cinematic visual hold
 *   2200-2800ms: Controlled zoom, opacity & radial light-veil transition into the homepage
 */
export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  onRevealStart,
  onComplete,
}) => {
  const particles = useMemo<ParticleSpec[]>(
    () => [
      { id: 1, x: '18%', y: '28%', size: 3, delay: 0.08, duration: 2.1, driftY: -18 },
      { id: 2, x: '29%', y: '68%', size: 2.5, delay: 0.14, duration: 2.2, driftY: -14 },
      { id: 3, x: '42%', y: '22%', size: 2, delay: 0.05, duration: 2.0, driftY: -16 },
      { id: 4, x: '62%', y: '24%', size: 3, delay: 0.12, duration: 2.1, driftY: -20 },
      { id: 5, x: '76%', y: '64%', size: 2.5, delay: 0.18, duration: 2.2, driftY: -15 },
      { id: 6, x: '84%', y: '34%', size: 2, delay: 0.1, duration: 2.0, driftY: -18 },
      { id: 7, x: '24%', y: '48%', size: 2, delay: 0.22, duration: 1.9, driftY: -12 },
      { id: 8, x: '72%', y: '46%', size: 2, delay: 0.2, duration: 1.9, driftY: -14 },
      { id: 9, x: '50%', y: '78%', size: 3, delay: 0.16, duration: 2.1, driftY: -16 },
      { id: 10, x: '54%', y: '16%', size: 2, delay: 0.24, duration: 2.0, driftY: -12 },
    ],
    []
  );

  useEffect(() => {
    clearIntroBootMask();
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const revealTimer = window.setTimeout(() => {
      onRevealStart?.();
    }, 2200);

    const exitTimer = window.setTimeout(() => {
      onComplete();
    }, 2240);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onRevealStart?.();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.clearTimeout(revealTimer);
      window.clearTimeout(exitTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onComplete, onRevealStart]);

  const handleSkip = () => {
    onRevealStart?.();
    onComplete();
  };

  return (
    <motion.div
      key="brandpulse-cinematic-intro"
      data-testid="cinematic-intro"
      role="dialog"
      aria-modal="true"
      aria-label="BrandPulse AI opening animation"
      initial={{ opacity: 1, scale: 1 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{
        opacity: 0,
        scale: 1.045,
        filter: 'blur(6px)',
        transition: { duration: 0.54, ease: EASE_OUT_EXPO },
      }}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#090D19] text-[#F8FAFC] overflow-hidden select-none"
    >
      {/* 0–400ms: Deep midnight radial depth & soft indigo/violet ambient lighting */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.82 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(99, 91, 255, 0.28) 0%, rgba(167, 139, 250, 0.14) 28%, rgba(16, 22, 38, 0.45) 54%, rgba(9, 13, 25, 1) 78%)',
        }}
      />

      {/* Secondary indigo & violet ambient light orbs */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.85, 0.7] }}
        transition={{ duration: 1.4, times: [0, 0.35, 1], ease: 'easeOut' }}
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[340px] w-[520px] sm:h-[440px] sm:w-[680px] rounded-full blur-[90px]"
        style={{
          background:
            'radial-gradient(circle, rgba(129, 140, 248, 0.28) 0%, rgba(167, 139, 250, 0.18) 45%, transparent 75%)',
        }}
      />

      {/* Subtle horizontal pulse energy line */}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: [0, 1, 0.85], opacity: [0, 0.55, 0.2] }}
        transition={{ duration: 1.8, delay: 0.08, ease: EASE_OUT_EXPO }}
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-px w-[82vw] max-w-2xl bg-gradient-to-r from-transparent via-[#818CF8]/70 to-transparent"
      />

      {/* 0–400ms: Subtle drifting intelligence particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {particles.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 0, scale: 0.4, y: 0 }}
            animate={{
              opacity: [0, 0.75, 0.25],
              scale: [0.4, 1.15, 0.8],
              y: p.driftY,
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              ease: 'easeOut',
            }}
            style={{
              left: p.x,
              top: p.y,
              width: `${p.size}px`,
              height: `${p.size}px`,
            }}
            className="absolute rounded-full bg-[#A78BFA] shadow-[0_0_10px_rgba(129,140,248,0.8)]"
          />
        ))}
      </div>

      {/* Central BrandPulse AI Identity Stage */}
      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <div className="relative flex items-center justify-center h-36 w-36 mb-7">
          {/* 1000–1600ms: Concentric pulse rings */}
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: [0.65, 1.55], opacity: [0, 0.6, 0] }}
            transition={{ duration: 0.9, delay: 0.98, ease: 'easeOut' }}
            className="absolute inset-4 rounded-full border border-[#818CF8]/65"
          />
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: [0.65, 1.95], opacity: [0, 0.45, 0] }}
            transition={{ duration: 0.95, delay: 1.12, ease: 'easeOut' }}
            className="absolute inset-4 rounded-full border border-[#A78BFA]/50"
          />
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: [0.65, 2.3], opacity: [0, 0.3, 0] }}
            transition={{ duration: 0.95, delay: 1.26, ease: 'easeOut' }}
            className="absolute inset-4 rounded-full border border-[#635BFF]/40"
          />

          {/* Subtle halo glow behind logo */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: [0, 0.95, 0.75], scale: [0.7, 1.15, 1] }}
            transition={{ duration: 0.85, delay: 0.38, ease: EASE_OUT_EXPO }}
            className="absolute inset-5 rounded-full bg-gradient-to-br from-[#635BFF]/45 to-[#A78BFA]/35 blur-xl"
          />

          {/* 400–1000ms: Logo container refined scale reveal + Heartbeat SVG stroke draw */}
          <motion.div
            initial={{ scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.56, delay: 0.38, ease: EASE_OUT_EXPO }}
            className="relative h-20 w-20 rounded-[1.35rem] bg-gradient-to-br from-[#635BFF] via-[#7C3AED] to-[#A78BFA] p-[1px] shadow-[0_20px_50px_-10px_rgba(99,91,255,0.7)]"
          >
            <div className="h-full w-full rounded-[calc(1.35rem-1px)] bg-gradient-to-br from-[#151C2E]/95 to-[#090D19]/95 flex items-center justify-center backdrop-blur-sm">
              <svg
                viewBox="0 0 44 44"
                fill="none"
                className="h-11 w-11"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="bpIntroStroke" x1="4" y1="22" x2="40" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#818CF8" />
                    <stop offset="55%" stopColor="#F8FAFC" />
                    <stop offset="100%" stopColor="#A78BFA" />
                  </linearGradient>
                </defs>
                <motion.path
                  d="M4 23H11.5L15.5 11.5L21 32.5L26.5 16.5L30.2 23H40"
                  stroke="url(#bpIntroStroke)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0.3 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.42, ease: EASE_OUT_EXPO }}
                />
              </svg>
            </div>
          </motion.div>
        </div>

        {/* 1000–1600ms: Wordmark blur-to-sharp typography reveal */}
        <motion.div
          initial={{ opacity: 0, filter: 'blur(12px)', y: 10, scale: 0.98 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0, scale: 1 }}
          transition={{ duration: 0.56, delay: 1.02, ease: EASE_OUT_EXPO }}
          className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F8FAFC]"
        >
          BrandPulse{' '}
          <span className="bg-gradient-to-r from-[#818CF8] via-[#C4B5FD] to-[#A78BFA] bg-clip-text text-transparent">
            AI
          </span>
        </motion.div>

        {/* 1600–2200ms: Tagline + refined visual hold */}
        <motion.p
          initial={{ opacity: 0, y: 8, letterSpacing: '0.14em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: '0.06em' }}
          transition={{ duration: 0.48, delay: 1.58, ease: EASE_OUT_EXPO }}
          className="mt-3 text-sm sm:text-base font-medium text-[#AAB4C8]"
        >
          Every conversation matters.
        </motion.p>
      </div>

      {/* Skip control (accessible, non-intrusive) */}
      <motion.button
        type="button"
        onClick={handleSkip}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.25 }}
        aria-label="Skip opening animation"
        className="absolute bottom-7 right-7 z-20 px-4 py-1.5 rounded-full bg-[#151C2E]/80 hover:bg-[#1E2740] text-xs font-semibold text-[#CBD5E1] hover:text-white border border-[#293044] hover:border-[#818CF8]/60 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8]"
      >
        Skip Intro
      </motion.button>
    </motion.div>
  );
};

export default CinematicIntro;
