import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  Bot,
  Building2,
  FileText,
  MessageSquareText,
  Newspaper,
  Radar,
  ShieldAlert,
} from 'lucide-react';
import { Badge, ScrollReveal, StaggerGroup, StaggerItem } from '../ui';

/**
 * Asymmetric Interactive Bento Feature Grid showcasing all 8 core BrandPulse AI
 * capabilities, each with an original micro-visualization and transparent readiness status.
 */
export const FeaturesSection: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const [selectedBrandIdx, setSelectedBrandIdx] = useState(0);
  const [sentimentMode, setSentimentMode] = useState<'positive' | 'neutral' | 'negative'>('positive');

  const sampleBrands = [
    { name: 'Primary Brand', focus: 'Consumer & Web', status: 'Active Workspace' },
    { name: 'Regional Line', focus: 'Local Reviews & News', status: 'Multi-Brand Ready' },
    { name: 'Product Division', focus: 'Risk & Executive Briefs', status: 'Isolated Scope' },
  ];

  const activeBrand = sampleBrands[selectedBrandIdx];

  return (
    <section
      className="py-20 sm:py-28 bg-[#F8F9FC] dark:bg-[#090D19] border-b border-[#E2E8F0] dark:border-[#293044]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3.5 max-w-2xl">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#635BFF] dark:text-[#A5B4FC]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] dark:bg-[#818CF8]" />
              Core Capabilities
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.5rem] leading-[1.12] tracking-tight text-[#101321] dark:text-[#F8FAFC]">
              Built-in reputation monitoring and AI analysis modules.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
              Every module maps directly to implemented workspace features, with clear labels
              distinguishing built-in tools from integrations that require an API key or CSV import.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#64748B] dark:text-[#AAB4C8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0D9488]" />
              Built-in Capability
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#635BFF] dark:bg-[#818CF8]" />
              Requires API / Setup
            </span>
          </div>
        </ScrollReveal>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-5">
          {/* 1. Multi-brand monitoring */}
          <StaggerItem hoverLift className="md:col-span-6 lg:col-span-7">
            <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-6 flex flex-col justify-between gap-5 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2 max-w-lg">
                  <div className="flex items-center gap-2.5">
                    <span className="h-9 w-9 rounded-xl bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC] flex items-center justify-center">
                      <Building2 className="h-4.5 w-4.5" />
                    </span>
                    <Badge variant="positive" size="sm">
                      Built-in
                    </Badge>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#101321] dark:text-[#F8FAFC]">
                    Multi-Brand Monitoring
                  </h3>
                  <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                    Manage distinct brands, product keywords, websites, and regional contexts within
                    isolated organization boundaries.
                  </p>
                </div>
              </div>

              {/* Interactive Workspace Switcher Micro-UI */}
              <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3.5 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {sampleBrands.map((b, idx) => (
                    <button
                      key={b.name}
                      type="button"
                      onClick={() => setSelectedBrandIdx(idx)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        selectedBrandIdx === idx
                          ? 'bg-[#635BFF] text-white'
                          : 'bg-[#FFFFFF] dark:bg-[#151C2E] text-[#64748B] dark:text-[#AAB4C8] border border-[#E2E8F0] dark:border-[#293044]'
                      }`}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E2E8F0] dark:border-[#293044]">
                  <span className="font-semibold text-[#101321] dark:text-[#F8FAFC]">
                    Scope: {activeBrand.focus}
                  </span>
                  <span className="text-[#0F766E] dark:text-[#5EEAD4] font-bold">
                    {activeBrand.status}
                  </span>
                </div>
              </div>
            </div>
          </StaggerItem>

          {/* 2. AI sentiment analysis */}
          <StaggerItem hoverLift className="md:col-span-6 lg:col-span-5">
            <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-6 flex flex-col justify-between gap-5 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-[#CCFBF1] dark:bg-[#0D9488]/20 text-[#0D9488] dark:text-[#5EEAD4] flex items-center justify-center">
                    <Activity className="h-4.5 w-4.5" />
                  </span>
                  <Badge variant="positive" size="sm">
                    Built-in
                  </Badge>
                </div>
                <h3 className="font-display text-lg font-bold text-[#101321] dark:text-[#F8FAFC]">
                  AI Sentiment Analysis
                </h3>
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  Classify polarity, emotional nuance, and urgency signals across incoming text
                  with clear AI-assisted context.
                </p>
              </div>

              {/* Interactive Polarity Bar */}
              <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  {(['positive', 'neutral', 'negative'] as const).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setSentimentMode(tone)}
                      className={`flex-1 py-1 rounded-lg text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                        sentimentMode === tone
                          ? tone === 'positive'
                            ? 'bg-[#0D9488] text-white'
                            : tone === 'neutral'
                            ? 'bg-[#D97706] text-white'
                            : 'bg-[#E11D48] text-white'
                          : 'bg-[#FFFFFF] dark:bg-[#151C2E] text-[#64748B] dark:text-[#AAB4C8]'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C8]">
                  {sentimentMode === 'positive'
                    ? 'Signals advocacy, praise, and smooth product experience.'
                    : sentimentMode === 'neutral'
                    ? 'Signals factual news, product comparisons, or open questions.'
                    : 'Signals friction, service complaints, or potential escalation.'}
                </p>
              </div>
            </div>
          </StaggerItem>

          {/* 3. News and media intelligence */}
          <StaggerItem hoverLift className="md:col-span-3 lg:col-span-4">
            <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-6 flex flex-col justify-between gap-4 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-[#DBEAFE] dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#93C5FD] flex items-center justify-center">
                    <Newspaper className="h-4.5 w-4.5" />
                  </span>
                  <Badge variant="blue" size="sm">
                    RSS + API Key
                  </Badge>
                </div>
                <h3 className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                  News &amp; Media Intelligence
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  Monitor Google News RSS and brand newsroom feeds out of the box, plus NewsAPI in
                  configured environments.
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#101321] dark:text-[#F8FAFC]">Google News RSS</span>
                  <span className="text-[#0F766E] dark:text-[#5EEAD4] font-semibold">Connected</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#101321] dark:text-[#F8FAFC]">NewsAPI Sync</span>
                  <span className="text-[#635BFF] dark:text-[#A5B4FC] font-semibold">Key Configurable</span>
                </div>
              </div>
            </div>
          </StaggerItem>

          {/* 4. Customer voice */}
          <StaggerItem hoverLift className="md:col-span-3 lg:col-span-4">
            <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-6 flex flex-col justify-between gap-4 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC] flex items-center justify-center">
                    <MessageSquareText className="h-4.5 w-4.5" />
                  </span>
                  <Badge variant="indigo" size="sm">
                    CSV + Places API
                  </Badge>
                </div>
                <h3 className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                  Customer Voice
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  Import customer feedback CSVs, link Google Places ratings, and cluster recurring
                  product themes.
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0] dark:border-[#293044]">
                {[
                  { label: 'Onboarding & Setup', w: '78%', color: '#0D9488' },
                  { label: 'Support Response', w: '64%', color: '#635BFF' },
                  { label: 'Delivery Updates', w: '38%', color: '#D97706' },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-[10px] font-semibold text-[#64748B] dark:text-[#AAB4C8]">
                      <span>{bar.label}</span>
                      <span>Theme cluster</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#101626] overflow-hidden">
                      <motion.div
                        initial={shouldReduceMotion ? { width: bar.w } : { width: '0%' }}
                        whileInView={{ width: bar.w }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.65 }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: bar.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </StaggerItem>

          {/* 5. Reputation risk detection */}
          <StaggerItem hoverLift className="md:col-span-6 lg:col-span-4">
            <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-6 flex flex-col justify-between gap-4 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-[#FFE4E6] dark:bg-[#E11D48]/18 text-[#E11D48] dark:text-[#FDA4AF] flex items-center justify-center">
                    <ShieldAlert className="h-4.5 w-4.5" />
                  </span>
                  <Badge variant="positive" size="sm">
                    Built-in
                  </Badge>
                </div>
                <h3 className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                  Reputation Risk Detection
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  Detect negative spikes, urgent keywords, and emerging complaint clusters before
                  issues escalate.
                </p>
              </div>

              <div className="rounded-xl bg-[#FFE4E6]/50 dark:bg-[#E11D48]/12 border border-[#FECDD3] dark:border-[#E11D48]/30 p-3 flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#BE123C] dark:text-[#FDA4AF]">
                  Alert Threshold Monitoring
                </span>
                <span className="font-semibold text-[#64748B] dark:text-[#AAB4C8]">
                  Action Queue
                </span>
              </div>
            </div>
          </StaggerItem>

          {/* 6. Competitor intelligence */}
          <StaggerItem hoverLift className="md:col-span-3 lg:col-span-4">
            <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-6 flex flex-col justify-between gap-4 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC] flex items-center justify-center">
                    <Radar className="h-4.5 w-4.5" />
                  </span>
                  <Badge variant="purple" size="sm">
                    Tracked Peers
                  </Badge>
                </div>
                <h3 className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                  Competitor Intelligence
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  Add competitor brands to your workspace to compare share of voice and sentiment
                  posture side by side.
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#101321] dark:text-[#F8FAFC]">Your Brand</span>
                  <span className="font-bold text-[#635BFF] dark:text-[#818CF8]">Primary Focus</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#64748B] dark:text-[#AAB4C8]">Tracked Peers</span>
                  <span className="font-semibold text-[#64748B] dark:text-[#AAB4C8]">Side-by-Side</span>
                </div>
              </div>
            </div>
          </StaggerItem>

          {/* 7. AI-powered reporting */}
          <StaggerItem hoverLift className="md:col-span-3 lg:col-span-4">
            <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 p-6 flex flex-col justify-between gap-4 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-[#DBEAFE] dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#93C5FD] flex items-center justify-center">
                    <FileText className="h-4.5 w-4.5" />
                  </span>
                  <Badge variant="positive" size="sm">
                    Built-in
                  </Badge>
                </div>
                <h3 className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                  AI-Powered Reporting
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  Generate structured executive summaries and export clean PDF or CSV reports for
                  leadership reviews.
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3 flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#101321] dark:text-[#F8FAFC]">
                  Executive Brief Export
                </span>
                <span className="px-2 py-0.5 rounded bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] font-bold text-[#635BFF] dark:text-[#818CF8]">
                  PDF / CSV
                </span>
              </div>
            </div>
          </StaggerItem>

          {/* 8. Intelligent AI Copilot */}
          <StaggerItem hoverLift className="md:col-span-6 lg:col-span-4">
            <div className="h-full rounded-2xl bg-gradient-to-br from-[#EDE9FE]/75 via-[#FFFFFF] to-[#FFFFFF] dark:from-[#818CF8]/18 dark:via-[#151C2E] dark:to-[#151C2E] border border-[#DDD6FE] dark:border-[#818CF8]/35 p-6 flex flex-col justify-between gap-4 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-[#635BFF] text-white flex items-center justify-center shadow-glow-sm">
                    <Bot className="h-4.5 w-4.5" />
                  </span>
                  <Badge variant="indigo" size="sm">
                    Gemini Engine
                  </Badge>
                </div>
                <h3 className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                  Intelligent AI Copilot
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  Ask workspace questions, inspect verified metrics, trace source citations, and
                  propose safe follow-up tasks.
                </p>
              </div>

              <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#101626] border border-[#DDD6FE] dark:border-[#293044] p-3 text-[11px] font-medium text-[#101321] dark:text-[#F8FAFC]">
                &ldquo;Show top complaints and propose an investigation task.&rdquo;
              </div>
            </div>
          </StaggerItem>
        </StaggerGroup>
      </div>
    </section>
  );
};
