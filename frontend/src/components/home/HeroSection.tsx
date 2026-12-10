import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Building2,
  Compass,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Button, MaskTextReveal } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';
import { IntelligenceCore } from './IntelligenceCore';

export interface HeroSectionProps {
  onStartMonitoringClick: () => void;
  onExploreClick: () => void;
  revealed?: boolean;
}

const HERO_HIGHLIGHTS = [
  {
    label: 'AI-Powered Sentiment Analysis',
    icon: Activity,
  },
  {
    label: 'Multi-Brand Monitoring',
    icon: Building2,
  },
  {
    label: 'Reputation Intelligence',
    icon: ShieldAlert,
  },
] as const;

/**
 * Purpose-focused BrandPulse AI Hero section with responsive typography,
 * clear above-the-fold CTAs, compact capability highlights, and reduced-motion support.
 */
export const HeroSection: React.FC<HeroSectionProps> = ({
  onStartMonitoringClick,
  onExploreClick,
  revealed = true,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-[#F8F9FC] dark:bg-[#090D19] pt-24 pb-14 sm:pt-28 sm:pb-16 lg:pt-28 lg:pb-20 border-b border-[#E2E8F0] dark:border-[#293044]"
    >
      {/* Subtle Ambient Lighting (restrained for clean contrast and low paint cost) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-[320px] w-[640px] rounded-full bg-[#EDE9FE]/75 dark:bg-[#635BFF]/10 blur-[90px]"
      />

      {/* Subtle Architectural Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[480px] opacity-35 dark:opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(99,91,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,91,255,0.06) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 70% 60% at 50% 35%, #000 30%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 70% 60% at 50% 35%, #000 30%, transparent 100%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        {/* Hero Copy & Primary Actions */}
        <div className="max-w-4xl mx-auto text-center space-y-5">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.4, delay: 0.02, ease: EASE_OUT_EXPO }}
            className="flex justify-center"
          >
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] shadow-xs text-[11px] font-bold uppercase tracking-[0.18em] text-[#635BFF] dark:text-[#A5B4FC]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>AI-POWERED BRAND REPUTATION INTELLIGENCE</span>
            </span>
          </motion.div>

          <h1 className="font-display font-extrabold text-[1.95rem] sm:text-[2.75rem] md:text-[3.25rem] lg:text-[3.625rem] xl:text-[4rem] leading-[1.09] tracking-[-0.03em] text-[#101321] dark:text-[#F8FAFC]">
            <MaskTextReveal active={revealed} delay={0.05}>
              Monitor Your Brand.
            </MaskTextReveal>
            <MaskTextReveal active={revealed} delay={0.1}>
              Understand Customer Sentiment.
            </MaskTextReveal>
            <MaskTextReveal
              active={revealed}
              delay={0.15}
              innerClassName="mt-0.5 sm:mt-1 bg-gradient-to-r from-[#635BFF] via-[#7C3AED] to-[#8B5CF6] dark:from-[#818CF8] dark:via-[#A78BFA] dark:to-[#C4B5FD] bg-clip-text text-transparent pb-1"
            >
              Make Smarter Decisions.
            </MaskTextReveal>
          </h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.45, delay: 0.18, ease: EASE_OUT_EXPO }}
            className="text-sm sm:text-base lg:text-[1.125rem] text-[#64748B] dark:text-[#AAB4C8] max-w-2xl mx-auto leading-relaxed"
          >
            Track brand mentions, analyse customer sentiment, monitor competitors, and identify
            potential reputation risks — all in one AI-powered platform.
          </motion.p>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.45, delay: 0.22, ease: EASE_OUT_EXPO }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1"
          >
            <Button
              variant="primary"
              size="lg"
              onClick={onStartMonitoringClick}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="w-full sm:w-auto px-7 h-11 text-sm shadow-[0_8px_22px_-6px_rgba(99,91,255,0.45)]"
            >
              Start Monitoring
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={onExploreClick}
              leftIcon={<Compass className="h-4 w-4 text-[#635BFF] dark:text-[#818CF8]" />}
              className="w-full sm:w-auto px-6 h-11 text-sm dark:bg-[#151C2E] dark:text-[#F8FAFC] dark:border-[#293044] dark:hover:border-[#818CF8]"
            >
              Explore the Platform
            </Button>
          </motion.div>

          {/* Compact Feature Highlights */}
          <motion.ul
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.45, delay: 0.26, ease: EASE_OUT_EXPO }}
            className="pt-2 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3"
          >
            {HERO_HIGHLIGHTS.map(({ label, icon: Icon }) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] text-xs font-semibold text-[#101321] dark:text-[#E2E8F0]"
              >
                <Icon className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#818CF8] shrink-0" />
                <span>{label}</span>
              </li>
            ))}
          </motion.ul>
        </div>

        {/* Interactive Central BrandPulse Intelligence Core */}
        <IntelligenceCore revealed={revealed} />
      </div>
    </section>
  );
};
