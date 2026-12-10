import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Badge, ScrollReveal } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';

interface CopilotDemoScenario {
  id: string;
  question: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  bullets: string[];
  citation: { title: string; source: string };
  suggestedAction: { label: string; note: string };
}

const COPILOT_SCENARIOS: CopilotDemoScenario[] = [
  {
    id: 'performance',
    question: 'How is my brand performing?',
    summary:
      'In this illustrative workspace scenario, positive sentiment leads overall brand coverage while neutral industry mentions remain steady across news and imported reviews.',
    metrics: [
      { label: 'Scope', value: 'Selected Brand' },
      { label: 'Primary Driver', value: 'Onboarding Praise' },
      { label: 'Watch Item', value: 'Webhook Latency' },
    ],
    bullets: [
      'Google News RSS and workspace mentions are combined inside one timeline.',
      'Health scores are computed deterministically from your real synced records—never invented.',
    ],
    citation: {
      title: 'Workspace Analytics Summary & Synced News Index',
      source: 'Grounded in authorized organization records',
    },
    suggestedAction: {
      label: 'Open Analytics Workspace',
      note: 'Suggested navigation shortcut inside dashboard',
    },
  },
  {
    id: 'complaints',
    question: 'What are customers complaining about?',
    summary:
      'Recurring negative feedback clusters around peak-hour notification delays and regional delivery ETA clarity—surfaced from imported reviews and webhook mentions.',
    metrics: [
      { label: 'Top Cluster', value: 'Alert Timing' },
      { label: 'Secondary Theme', value: 'Delivery ETA' },
      { label: 'Triage Priority', value: 'High' },
    ],
    bullets: [
      'Themes are grouped from actual mention excerpts so teams can verify every quote.',
      'You can draft a human-reviewed reply via the Reply Composer before responding externally.',
    ],
    citation: {
      title: 'Customer Voice Theme Extraction (Example)',
      source: 'Verified mention excerpts & CSV review imports',
    },
    suggestedAction: {
      label: 'Propose Investigation Task',
      note: 'Requires explicit user confirmation before creating a task',
    },
  },
  {
    id: 'risks',
    question: 'Are there any emerging reputation risks?',
    summary:
      'Yes—an example negative cluster was flagged in the Risk & Crisis Center after multiple mentions referenced delayed evening webhook alerts within a short window.',
    metrics: [
      { label: 'Risk Level', value: 'Elevated' },
      { label: 'Signal Type', value: 'Velocity Cluster' },
      { label: 'Status', value: 'Needs Review' },
    ],
    bullets: [
      'Copilot highlights detected issues from your Risk Center alongside source links.',
      'Copilot never publishes external replies or deletes brand records automatically.',
    ],
    citation: {
      title: 'Detected Issue Queue • Risk & Crisis Center',
      source: 'Organization risk rules & mention polarity check',
    },
    suggestedAction: {
      label: 'Inspect Risk Center',
      note: 'Navigate directly to active priority alerts',
    },
  },
  {
    id: 'trends',
    question: 'Explain my sentiment trends.',
    summary:
      'Positive share strengthened following onboarding documentation updates, partially offset by a mid-week dip tied to regional operational latency mentions.',
    metrics: [
      { label: 'Window', value: 'Selected Range' },
      { label: 'Upward Driver', value: 'Support Speed' },
      { label: 'Dip Driver', value: 'Peak Traffic' },
    ],
    bullets: [
      'Sentiment trends distinguish verified mention timestamps from AI theme interpretation.',
      'Filter by 7d, 30d, 90d, or specific channels inside the dashboard.',
    ],
    citation: {
      title: 'Time-Series Polarity Breakdown',
      source: 'Canonical analytics service',
    },
    suggestedAction: {
      label: 'Export Executive Brief',
      note: 'Compile filtered trend summary into PDF or CSV',
    },
  },
  {
    id: 'improve',
    question: 'What should I improve first?',
    summary:
      'Prioritize resolving peak-hour notification latency first—it accounts for the highest concentration of negative urgency tags—then maintain fast onboarding follow-ups.',
    metrics: [
      { label: 'Priority #1', value: 'Queue Latency' },
      { label: 'Priority #2', value: 'Regional ETA Copy' },
      { label: 'Confidence', value: 'Grounded Sample' },
    ],
    bullets: [
      'Recommendations tie directly to clustered complaint themes rather than generic templates.',
      'Create an Action Center task with one confirmation click.',
    ],
    citation: {
      title: 'Action Center Priority Matrix (Example)',
      source: 'Copilot workspace synthesis',
    },
    suggestedAction: {
      label: 'Create Action Task',
      note: 'Proposes task draft for your approval',
    },
  },
];

/**
 * Dedicated interactive AI Copilot showcase demonstrating BrandPulse AI's
 * grounded assistant capabilities without exposing any private workspace data.
 */
export const CopilotShowcaseSection: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string>(COPILOT_SCENARIOS[0].id);
  const [isTyping, setIsTyping] = useState<boolean>(false);

  const activeScenario =
    COPILOT_SCENARIOS.find((s) => s.id === selectedId) ?? COPILOT_SCENARIOS[0];

  const handleSelectQuestion = (id: string) => {
    if (id === selectedId) return;
    setSelectedId(id);
    if (!shouldReduceMotion) {
      setIsTyping(true);
    }
  };

  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setTimeout(() => setIsTyping(false), 380);
    return () => window.clearTimeout(timer);
  }, [isTyping]);

  return (
    <section
      className="py-20 sm:py-28 bg-[#FFFFFF] dark:bg-[#101626] border-b border-[#E2E8F0] dark:border-[#293044] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3.5 max-w-2xl">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#635BFF] dark:text-[#A5B4FC]">
              <Sparkles className="h-3.5 w-3.5" />
              BrandPulse Copilot
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.625rem] leading-[1.1] tracking-tight text-[#101321] dark:text-[#F8FAFC]">
              Your brand intelligence assistant.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
              Ask natural questions about brand performance, complaints, or emerging risks. Inside
              your workspace, Copilot uses read-only tools grounded in your verified organization data
              and requires explicit confirmation before creating action tasks.
            </p>
          </div>

          <Badge variant="indigo" className="self-start lg:self-auto">
            Illustrative Copilot Demonstration
          </Badge>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Interactive Prompt Selector */}
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C8] px-1">
              Select a question to preview Copilot
            </p>
            <div className="space-y-2.5">
              {COPILOT_SCENARIOS.map((item) => {
                const active = item.id === activeScenario.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectQuestion(item.id)}
                    className={`w-full text-left px-4 py-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF] ${
                      active
                        ? 'bg-[#EDE9FE]/70 dark:bg-[#818CF8]/16 border-[#635BFF] dark:border-[#818CF8] text-[#101321] dark:text-[#F8FAFC] shadow-[0_10px_26px_-14px_rgba(99,91,255,0.4)]'
                        : 'bg-[#F8F9FC] dark:bg-[#151C2E] border-[#E2E8F0] dark:border-[#293044] text-[#64748B] dark:text-[#AAB4C8] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/55 hover:text-[#101321] dark:hover:text-[#F8FAFC]'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold">{item.question}</span>
                    <ArrowUpRight
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#635BFF] dark:text-[#818CF8]' : 'opacity-50'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#151C2E]/80 border border-[#E2E8F0] dark:border-[#293044] p-3.5 text-[11px] text-[#64748B] dark:text-[#AAB4C8] flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#0D9488] shrink-0 mt-0.5" />
              <span>
                Example conversation only—no private tenant records are exposed publicly. Authenticated
                Copilot enforces strict organization scoping and read-only safety guards.
              </span>
            </div>
          </div>

          {/* Right Column: Interactive Copilot Conversation Frame */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-[#F8F9FC] dark:bg-[#090D19] border border-[#E2E8F0] dark:border-[#293044] shadow-[0_22px_55px_-22px_rgba(16,19,33,0.16)] dark:shadow-[0_24px_65px_-18px_rgba(0,0,0,0.7)] overflow-hidden">
              {/* Copilot Window Header */}
              <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#293044] bg-[#FFFFFF] dark:bg-[#151C2E] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] text-white flex items-center justify-center shadow-glow-sm">
                    <Bot className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-display text-xs font-bold text-[#101321] dark:text-[#F8FAFC]">
                      BrandPulse Copilot
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C8]">
                      Grounded Insights • Citations • Safe Action Proposals
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC]">
                  Example Demo
                </span>
              </div>

              {/* Conversation Area */}
              <div className="p-5 sm:p-6 space-y-5 min-h-[380px]">
                {/* User Query Bubble */}
                <div className="flex justify-end">
                  <div className="max-w-md rounded-2xl rounded-tr-sm bg-[#635BFF] text-white px-4 py-2.5 text-xs sm:text-sm font-medium shadow-glow-sm">
                    {activeScenario.question}
                  </div>
                </div>

                {/* Copilot Typing or Structured Answer */}
                <AnimatePresence mode="wait">
                  {isTyping ? (
                    <motion.div
                      key="typing"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#AAB4C8] bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] rounded-2xl px-4 py-3 w-fit"
                    >
                      <span className="h-2 w-2 rounded-full bg-[#635BFF] animate-bounce" />
                      <span
                        className="h-2 w-2 rounded-full bg-[#8B5CF6] animate-bounce"
                        style={{ animationDelay: '0.12s' }}
                      />
                      <span
                        className="h-2 w-2 rounded-full bg-[#A78BFA] animate-bounce"
                        style={{ animationDelay: '0.24s' }}
                      />
                      <span className="ml-1 font-medium">Analyzing illustrative scenario...</span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={activeScenario.id}
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                      className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-4 sm:p-5 space-y-4"
                    >
                      <p className="text-xs sm:text-sm text-[#101321] dark:text-[#F8FAFC] leading-relaxed">
                        {activeScenario.summary}
                      </p>

                      {/* Structured Insight Metrics */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {activeScenario.metrics.map((m) => (
                          <div
                            key={m.label}
                            className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] px-3 py-2.5"
                          >
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C8]">
                              {m.label}
                            </p>
                            <p className="text-xs font-bold text-[#101321] dark:text-[#F8FAFC] mt-0.5">
                              {m.value}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Bullet Insights */}
                      <ul className="space-y-1.5">
                        {activeScenario.bullets.map((b) => (
                          <li
                            key={b}
                            className="flex items-start gap-2 text-xs text-[#64748B] dark:text-[#AAB4C8]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Citation & Suggested Action */}
                      <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#293044] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#AAB4C8]">
                          <ExternalLink className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#818CF8] shrink-0" />
                          <span>
                            <strong className="text-[#101321] dark:text-[#F8FAFC]">
                              {activeScenario.citation.title}
                            </strong>{' '}
                            — {activeScenario.citation.source}
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#4F46E5] dark:text-[#A5B4FC] text-[11px] font-bold shrink-0">
                          <AlertTriangle className="h-3 w-3" />
                          {activeScenario.suggestedAction.label}
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
