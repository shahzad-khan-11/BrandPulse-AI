import React from 'react';
import { Link2, Radar, Sparkles } from 'lucide-react';
import { Badge, ScrollReveal, StaggerGroup, StaggerItem } from '../ui';

const STEPS = [
  {
    number: '01',
    title: 'Connect Your Brands',
    description: 'Add the brands, keywords, and regions you want to monitor across channels.',
    icon: Link2,
  },
  {
    number: '02',
    title: 'Analyze Conversations',
    description:
      'AI evaluates incoming mentions to classify sentiment, topics, languages, and risk signals.',
    icon: Radar,
  },
  {
    number: '03',
    title: 'Discover Actionable Insights',
    description: 'Spot reputation shifts early, prioritize urgent threads, and respond faster.',
    icon: Sparkles,
  },
];

/**
 * Light SaaS three-step How It Works workflow.
 */
export const HowItWorksSection: React.FC = () => {
  return (
    <section
      id="how-it-works"
      className="relative py-20 sm:py-24 bg-[#F8F9FC] border-b border-[#E8EAF2] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <ScrollReveal className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="purple" className="px-3 py-1">
            How It Works
          </Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#171A2B]">
            From Setup to Brand Clarity in Three Steps
          </h2>
          <p className="text-sm sm:text-base text-[#687087] leading-relaxed">
            Configure your brand portfolio, structure the incoming signals, and act on what matters.
          </p>
        </ScrollReveal>

        <div className="relative">
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-11 left-[16%] right-[16%] h-px bg-gradient-to-r from-[#E8EAF2] via-[#8B5CF6]/55 to-[#E8EAF2]"
          />

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <StaggerItem key={step.number} hoverLift>
                  <div className="h-full rounded-2xl bg-[#FFFFFF] border border-[#E8EAF2] p-6 sm:p-7 flex flex-col items-start gap-4 shadow-card-light hover:border-[#D5CCF8] transition-colors">
                    <div className="flex items-center justify-between w-full">
                      <span className="h-12 w-12 rounded-2xl bg-[#6D4AFF] text-white flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(109,74,255,0.3)]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-display text-2xl font-extrabold text-[#DCD2FF] tabular-nums">
                        {step.number}
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      <h3 className="font-display text-lg font-bold text-[#171A2B]">
                        {step.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#687087] leading-relaxed">
                        {step.description}
                      </p>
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
