import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button, ScrollReveal } from '../ui';

export interface FinalCtaSectionProps {
  onStartMonitoringClick: () => void;
  onSignInClick: () => void;
}

/**
 * Full-width cinematic closing CTA section with animated SVG pulse waves
 * and atmospheric indigo/violet lighting.
 */
export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({
  onStartMonitoringClick,
  onSignInClick,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="relative py-24 sm:py-32 bg-[#101626] dark:bg-[#090D19] text-[#F8FAFC] overflow-hidden border-b border-[#293044]">
      {/* Atmospheric Indigo & Violet Radial Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 65% at 50% 50%, rgba(99, 91, 255, 0.24) 0%, rgba(167, 139, 250, 0.12) 38%, rgba(9, 13, 25, 0) 76%)',
        }}
      />

      {/* Animated SVG Pulse Waves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 260"
        fill="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-44 sm:h-56 opacity-45"
        preserveAspectRatio="none"
      >
        <motion.path
          d="M0 160 Q 300 90 600 160 T 1200 160"
          stroke="#818CF8"
          strokeWidth="1.5"
          strokeOpacity="0.45"
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  d: [
                    'M0 160 Q 300 90 600 160 T 1200 160',
                    'M0 150 Q 300 210 600 150 T 1200 150',
                    'M0 160 Q 300 90 600 160 T 1200 160',
                  ],
                }
          }
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M0 190 Q 300 240 600 185 T 1200 190"
          stroke="#A78BFA"
          strokeWidth="1.2"
          strokeOpacity="0.35"
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  d: [
                    'M0 190 Q 300 240 600 185 T 1200 190',
                    'M0 185 Q 300 130 600 195 T 1200 185',
                    'M0 190 Q 300 240 600 185 T 1200 190',
                  ],
                }
          }
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <ScrollReveal className="space-y-6">
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#151C2E]/90 border border-[#293044] text-[11px] font-bold uppercase tracking-[0.2em] text-[#A5B4FC]">
              <Sparkles className="h-3.5 w-3.5 text-[#818CF8]" />
              Ready When You Are
            </span>
          </div>

          <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[3rem] leading-[1.1] tracking-tight text-white">
            Monitor brand reputation with clarity.
            <span className="block mt-1.5 bg-gradient-to-r from-[#818CF8] via-[#C4B5FD] to-[#A78BFA] bg-clip-text text-transparent">
              Turn customer sentiment into action.
            </span>
          </h2>

          <p className="text-sm sm:text-base lg:text-lg text-[#AAB4C8] max-w-2xl mx-auto leading-relaxed">
            Create your BrandPulse AI workspace to track brand mentions, evaluate news and review
            sentiment, and generate evidence-backed reports.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-3">
            <Button
              variant="primary"
              size="lg"
              onClick={onStartMonitoringClick}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="w-full sm:w-auto px-8 h-12 text-sm bg-gradient-to-r from-[#635BFF] to-[#8B5CF6] hover:from-[#5249F5] hover:to-[#7C3AED] shadow-[0_12px_32px_-6px_rgba(99,91,255,0.55)]"
            >
              Start Monitoring
            </Button>

            <Button
              variant="ghost"
              size="lg"
              onClick={onSignInClick}
              className="w-full sm:w-auto px-7 h-12 text-sm text-[#F8FAFC] border border-[#293044] bg-[#151C2E]/65 hover:bg-[#151C2E] hover:border-[#818CF8]"
            >
              Sign In
            </Button>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};
