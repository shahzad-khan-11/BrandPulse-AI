import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { ScrollReveal } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';

type SentimentKey = 'positive' | 'neutral' | 'negative';

interface SentimentGuide {
  key: SentimentKey;
  label: string;
  color: string;
  softBg: string;
  border: string;
  headline: string;
  explanation: string;
  exampleText: string;
  sourceFact: string;
  aiInterpretation: string;
  signals: string[];
}

const SENTIMENT_GUIDES: Record<SentimentKey, SentimentGuide> = {
  positive: {
    key: 'positive',
    label: 'Positive Sentiment',
    color: '#0D9488',
    softBg: 'bg-[#CCFBF1]/45 dark:bg-[#0D9488]/12',
    border: 'border-[#99F6E4] dark:border-[#0D9488]/35',
    headline: 'Advocacy, trust, and smooth customer experiences.',
    explanation:
      'Captures praise, successful onboarding stories, favorable reviews, and constructive recognition across news or customer feedback.',
    exampleText:
      '“Migration wrapped up ahead of schedule and your support team walked us through every dashboard report clearly.”',
    sourceFact: 'Observed Fact: Mention received via Imported Reviews • Timestamped record',
    aiInterpretation:
      'AI Interpretation: High-confidence Positive polarity • Emotion: Trust • Theme: Onboarding & Support',
    signals: ['Customer Praise', 'Feature Adoption', 'Trust & Advocacy'],
  },
  neutral: {
    key: 'neutral',
    label: 'Neutral Sentiment',
    color: '#D97706',
    softBg: 'bg-[#FEF3C7]/50 dark:bg-[#D97706]/12',
    border: 'border-[#FDE68A] dark:border-[#D97706]/35',
    headline: 'Informational coverage, comparisons, and open questions.',
    explanation:
      'Identifies factual press mentions, product evaluation threads, and routine inquiries where neither praise nor frustration dominates.',
    exampleText:
      '“Comparing multi-brand monitoring tools for our regional CX team—checking RSS coverage and export formats.”',
    sourceFact: 'Observed Fact: Public feed / discussion excerpt • Source URL & author logged',
    aiInterpretation:
      'AI Interpretation: Neutral polarity • Intent: Evaluation / Inquiry • Action: Informational tracking',
    signals: ['Press Announcements', 'Product Comparisons', 'General Questions'],
  },
  negative: {
    key: 'negative',
    label: 'Negative Sentiment',
    color: '#E11D48',
    softBg: 'bg-[#FFE4E6]/50 dark:bg-[#E11D48]/12',
    border: 'border-[#FECDD3] dark:border-[#E11D48]/35',
    headline: 'Friction points, complaints, and emerging reputation risks.',
    explanation:
      'Surfaces service disruptions, billing or delivery frustration, and urgent negative clusters so teams can investigate early.',
    exampleText:
      '“Alert notifications arrived twenty minutes late during evening peak traffic; hoping the next update fixes queue delay.”',
    sourceFact: 'Observed Fact: Webhook / review excerpt • Priority flagged in workspace',
    aiInterpretation:
      'AI Interpretation: Negative polarity • Urgency: Elevated • Theme: Notification Latency',
    signals: ['Service Friction', 'Urgency Signals', 'Escalation Risk'],
  },
};

/**
 * Interactive Sentiment Intelligence section explaining positive, neutral, and negative
 * classification while clearly distinguishing AI interpretation from verified facts.
 */
export const SentimentIntelligenceSection: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const [selected, setSelected] = useState<SentimentKey>('positive');
  const active = SENTIMENT_GUIDES[selected];

  return (
    <section
      className="py-20 sm:py-28 bg-[#FFFFFF] dark:bg-[#101626] border-b border-[#E2E8F0] dark:border-[#293044]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-3.5">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#635BFF] dark:text-[#A5B4FC]">
              <Sparkles className="h-3.5 w-3.5" />
              Sentiment Intelligence
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.625rem] leading-[1.1] tracking-tight text-[#101321] dark:text-[#F8FAFC]">
              How AI reads tone—and keeps facts distinct.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
              BrandPulse AI evaluates available text data across three core sentiment polarities to
              help teams prioritize attention. Because natural language includes sarcasm, nuance,
              and regional context, AI scoring is an analytical guide—never presented as infallible
              truth.
            </p>
          </div>

          <div className="lg:col-span-5 flex lg:justify-end">
            <div
              role="tablist"
              aria-label="Sentiment polarity explorer"
              className="inline-flex p-1.5 rounded-2xl bg-[#F8F9FC] dark:bg-[#090D19] border border-[#E2E8F0] dark:border-[#293044] gap-1 w-full sm:w-auto"
            >
              {(['positive', 'neutral', 'negative'] as SentimentKey[]).map((key) => {
                const item = SENTIMENT_GUIDES[key];
                const isSelected = selected === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelected(key)}
                    className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                      isSelected
                        ? 'text-white shadow-sm'
                        : 'text-[#64748B] dark:text-[#AAB4C8] hover:text-[#101321] dark:hover:text-[#F8FAFC]'
                    }`}
                    style={isSelected ? { backgroundColor: item.color } : undefined}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Interactive Sentiment Explorer Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={active.key}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className={`rounded-3xl border p-6 sm:p-8 lg:p-10 transition-colors ${active.softBg} ${active.border}`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left Explanation */}
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: active.color }}
                  />
                  <span className="font-display text-sm font-extrabold uppercase tracking-wider text-[#101321] dark:text-[#F8FAFC]">
                    {active.label}
                  </span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#101321] dark:text-[#F8FAFC] leading-tight">
                  {active.headline}
                </h3>
                <p className="text-sm text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  {active.explanation}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {active.signals.map((sig) => (
                    <span
                      key={sig}
                      className="px-3 py-1 rounded-full bg-[#FFFFFF]/90 dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] text-xs font-semibold text-[#101321] dark:text-[#F8FAFC]"
                    >
                      {sig}
                    </span>
                  ))}
                </div>
              </div>

              {/* Right Side: Verified Fact vs AI Interpretation */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-5 space-y-4 shadow-sm">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C8]">
                      Illustrative Mention Text
                    </span>
                    <p className="text-sm sm:text-base font-medium text-[#101321] dark:text-[#F8FAFC] leading-relaxed">
                      {active.exampleText}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#E2E8F0] dark:border-[#293044]">
                    <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Verified Source Fact</span>
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                        {active.sourceFact}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#635BFF] dark:text-[#A5B4FC]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>AI Interpretation</span>
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                        {active.aiInterpretation}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Spectrum Visual + Transparency Note */}
                <div className="rounded-2xl bg-[#FFFFFF]/80 dark:bg-[#151C2E]/85 border border-[#E2E8F0] dark:border-[#293044] px-4 py-3 flex items-start gap-2.5 text-xs text-[#64748B] dark:text-[#AAB4C8]">
                  {selected === 'negative' ? (
                    <AlertCircle className="h-4 w-4 text-[#E11D48] shrink-0 mt-0.5" />
                  ) : (
                    <Info className="h-4 w-4 text-[#635BFF] dark:text-[#818CF8] shrink-0 mt-0.5" />
                  )}
                  <span>
                    <strong className="text-[#101321] dark:text-[#F8FAFC]">
                      AI Transparency:
                    </strong>{' '}
                    Sentiment classifications assist human review and do not guarantee 100%
                    accuracy on sarcasm or ambiguous phrasing. Every score links back to the raw
                    source text for verification.
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
};
