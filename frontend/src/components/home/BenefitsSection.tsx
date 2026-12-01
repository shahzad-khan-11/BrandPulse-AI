import React from 'react';
import { Brain, CheckCircle2, Eye } from 'lucide-react';
import { Badge, ScrollReveal, StaggerGroup, StaggerItem } from '../ui';

const PILLARS = [
  {
    label: 'MONITOR',
    description: 'Capture and organize brand conversations across supported public and webhook sources.',
    icon: Eye,
    accent: 'text-[#4785F5]',
    tint: 'bg-[#EAF2FF] border-[#C9DFFE]',
  },
  {
    label: 'UNDERSTAND',
    description:
      'Discover sentiment balance, recurring themes, regional anomalies, and reputation trends.',
    icon: Brain,
    accent: 'text-[#6D4AFF]',
    tint: 'bg-[#F1EDFF] border-[#DCD2FF]',
  },
  {
    label: 'ACT',
    description: 'Prioritize urgent risks, collaborate with AI Copilot, and generate executive reports.',
    icon: CheckCircle2,
    accent: 'text-[#16A36A]',
    tint: 'bg-[#E8F8F0] border-[#BBEBD3]',
  },
];

/**
 * Light SaaS Product Benefits section highlighting Monitor, Understand, and Act pillars.
 */
export const BenefitsSection: React.FC = () => {
  return (
    <section
      id="solutions"
      className="py-20 sm:py-24 bg-[#F8F9FC] border-b border-[#E8EAF2]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="purple" className="px-3 py-1">
            Product Benefits
          </Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#171A2B]">
            From Brand Monitoring to Smarter Decisions.
          </h2>
          <p className="text-sm sm:text-base text-[#687087] leading-relaxed">
            Move beyond passive mention counting with a structured workflow built for clarity and
            fast response.
          </p>
        </ScrollReveal>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <StaggerItem key={pillar.label} hoverLift>
                <div className="h-full rounded-2xl bg-[#FFFFFF] border border-[#E8EAF2] hover:border-[#D5CCF8] p-7 flex flex-col justify-between gap-5 shadow-card-light transition-colors">
                  <div className="space-y-4">
                    <span
                      className={`h-11 w-11 rounded-xl border ${pillar.tint} ${pillar.accent} flex items-center justify-center`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <div className="space-y-2">
                      <h3 className={`font-display text-sm font-extrabold tracking-[0.14em] ${pillar.accent}`}>
                        {pillar.label}
                      </h3>
                      <p className="text-sm sm:text-base font-medium text-[#171A2B] leading-relaxed">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </section>
  );
};
