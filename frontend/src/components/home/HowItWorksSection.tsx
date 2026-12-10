import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BrainCircuit,
  CheckCircle2,
  Compass,
  FolderPlus,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import { ScrollReveal, StaggerGroup, StaggerItem } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}

const STEPS: WorkflowStep[] = [
  {
    number: '01',
    title: 'Connect Your Brand',
    description:
      'Add your brand name, product keywords, website newsroom URL, and optional location identifiers.',
    detail: 'Takes minutes inside your organization workspace.',
    icon: FolderPlus,
    accent: '#635BFF',
  },
  {
    number: '02',
    title: 'Collect Available Conversations',
    description:
      'Sync headlines via Google News RSS and gather mentions from configured APIs, webhooks, or CSV imports.',
    detail: 'Collection depends strictly on configured & authorized data sources.',
    icon: Radio,
    accent: '#3B82F6',
  },
  {
    number: '03',
    title: 'Analyze Sentiment with AI',
    description:
      'Evaluate positive, neutral, and negative tone alongside emotional signals and recurring discussion topics.',
    detail: 'Turns raw text into structured themes your team can scan fast.',
    icon: BrainCircuit,
    accent: '#8B5CF6',
  },
  {
    number: '04',
    title: 'Discover Risks and Insights',
    description:
      'Surface unusual complaint clusters, regional drops, and competitor comparisons in your Action Center.',
    detail: 'Spot friction early before small issues grow.',
    icon: ShieldAlert,
    accent: '#E11D48',
  },
  {
    number: '05',
    title: 'Make Informed Decisions',
    description:
      'Query BrandPulse Copilot for grounded context, draft replies, and export executive PDF or CSV reports.',
    detail: 'Human-reviewed decisions backed by traceable excerpts.',
    icon: Compass,
    accent: '#0D9488',
  },
];

/**
 * Connected 5-step visual workflow explaining BrandPulse AI in clear, non-technical language.
 */
export const HowItWorksSection: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      className="relative py-20 sm:py-28 bg-[#F8F9FC] dark:bg-[#090D19] border-b border-[#E2E8F0] dark:border-[#293044] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <ScrollReveal className="max-w-2xl space-y-3.5">
          <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#635BFF] dark:text-[#A5B4FC]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] dark:bg-[#818CF8]" />
            Connected Workflow
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.625rem] leading-[1.1] tracking-tight text-[#101321] dark:text-[#F8FAFC]">
            From brand setup to confident action in five steps.
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
            Built so non-technical marketing, customer experience, and leadership teams can follow
            every signal clearly. Online monitoring always operates only on configured and
            authorized data sources.
          </p>
        </ScrollReveal>

        {/* Connected 5-Step Flow */}
        <div className="relative">
          {/* Desktop Animated Connecting SVG Line */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-11 left-[9%] right-[9%] h-6 pointer-events-none"
          >
            <svg viewBox="0 0 1000 24" fill="none" className="w-full h-full" preserveAspectRatio="none">
              <line
                x1="0"
                y1="12"
                x2="1000"
                y2="12"
                stroke="currentColor"
                className="text-[#E2E8F0] dark:text-[#293044]"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              {!shouldReduceMotion && (
                <motion.line
                  x1="0"
                  y1="12"
                  x2="1000"
                  y2="12"
                  stroke="url(#workflowLineGrad)"
                  strokeWidth="2.5"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 1.15, ease: EASE_OUT_EXPO }}
                />
              )}
              <defs>
                <linearGradient id="workflowLineGrad" x1="0" y1="12" x2="1000" y2="12" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#635BFF" />
                  <stop offset="50%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#0D9488" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 relative z-10">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <StaggerItem key={step.number} hoverLift>
                  <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-5 flex flex-col justify-between gap-5 transition-colors">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span
                          className="h-11 w-11 rounded-xl flex items-center justify-center text-white shadow-sm"
                          style={{ backgroundColor: step.accent }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="font-display text-xs font-extrabold tracking-widest text-[#64748B] dark:text-[#AAB4C8]">
                          STEP {step.number}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h3 className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC] leading-snug">
                          {step.title}
                        </h3>
                        <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#293044] flex items-start gap-2 text-[11px] font-medium text-[#101321] dark:text-[#CBD5E1]">
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 mt-0.5"
                        style={{ color: step.accent }}
                      />
                      <span>{step.detail}</span>
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>
      </div>
    </section>
  );
};
