import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  HeartPulse,
  Lightbulb,
  SearchCheck,
  Sparkles,
  Tags,
} from 'lucide-react';
import { Badge, ScrollReveal, StaggerGroup, StaggerItem } from '../ui';

const AI_CAPABILITIES = [
  {
    id: 'sentiment',
    title: 'Sentiment Analysis',
    description:
      'Automatically classify every mention as positive, neutral, or negative with confidence scoring.',
    sampleOutput: 'Sentiment: Positive (0.86) — strong praise for onboarding responsiveness.',
    icon: Sparkles,
  },
  {
    id: 'emotion',
    title: 'Emotion Detection',
    description:
      'Go beyond polarity to detect customer delight, frustration, urgency, or trust across languages.',
    sampleOutput: 'Emotion Signal: Frustration detected around courier delay notifications.',
    icon: HeartPulse,
  },
  {
    id: 'topics',
    title: 'Topic Extraction',
    description:
      'Cluster recurring conversation themes, hashtags, and product feedback without manual tagging.',
    sampleOutput: 'Extracted Topics: #CheckoutSpeed, Delivery ETA, Support Resolution.',
    icon: Tags,
  },
  {
    id: 'risk',
    title: 'Reputation Risk Detection',
    description:
      'Identify high-priority complaints and emerging negative clusters before they escalate.',
    sampleOutput: 'Risk Level: High — 3.2x spike in negative mentions in Tier 2 regions.',
    icon: AlertTriangle,
  },
  {
    id: 'root-cause',
    title: 'Root Cause Analysis',
    description:
      'Pinpoint underlying operational triggers behind sentiment drops across cities and platforms.',
    sampleOutput: 'Root Cause: Webhook delay during peak traffic triggered duplicate alerts.',
    icon: SearchCheck,
  },
  {
    id: 'recommendations',
    title: 'AI-Powered Recommendations',
    description:
      'Receive prioritized tactical steps and tailored reply drafts aligned with your brand tone.',
    sampleOutput: 'Action: Publish proactive status update and prioritize critical reply queue.',
    icon: Lightbulb,
  },
];

/**
 * Interactive Light SaaS AI intelligence capability showcase.
 */
export const AiIntelligenceSection: React.FC = () => {
  const [activeId, setActiveId] = useState<string>('sentiment');
  const shouldReduceMotion = useReducedMotion();

  const activeCapability =
    AI_CAPABILITIES.find((item) => item.id === activeId) || AI_CAPABILITIES[0];

  return (
    <section
      id="insights"
      className="py-20 sm:py-24 bg-[#FFFFFF] border-b border-[#E8EAF2]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="purple" className="px-3 py-1">
            AI Intelligence Engine
          </Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#171A2B]">
            Turn Conversations Into Business Intelligence.
          </h2>
          <p className="text-sm sm:text-base text-[#687087] leading-relaxed">
            Every incoming mention passes through structured AI evaluation so your team sees the
            signal, root cause, and next step immediately.
          </p>
        </ScrollReveal>

        <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {AI_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            const isSelected = cap.id === activeId;
            return (
              <StaggerItem key={cap.id}>
                <motion.button
                  type="button"
                  onClick={() => setActiveId(cap.id)}
                  whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                  className={`w-full h-full text-left rounded-2xl p-6 border transition-all duration-200 flex flex-col justify-between gap-4 cursor-pointer ${
                    isSelected
                      ? 'bg-[#F1EDFF]/70 border-[#6D4AFF] shadow-[0_8px_24px_-8px_rgba(109,74,255,0.2)]'
                      : 'bg-[#FFFFFF] border-[#E8EAF2] hover:border-[#D5CCF8] shadow-card-light'
                  }`}
                >
                  <div className="space-y-3">
                    <span
                      className={`h-11 w-11 rounded-xl flex items-center justify-center border transition-colors ${
                        isSelected
                          ? 'bg-[#6D4AFF] text-white border-[#6D4AFF]'
                          : 'bg-[#F1EDFF] text-[#6D4AFF] border-[#DCD2FF]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="font-display text-base font-bold text-[#171A2B]">
                      {cap.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#687087] leading-relaxed">
                      {cap.description}
                    </p>
                  </div>

                  <span className="text-2xs font-bold uppercase tracking-wider text-[#6D4AFF]">
                    {isSelected ? 'Selected Preview' : 'Click to inspect signal →'}
                  </span>
                </motion.button>
              </StaggerItem>
            );
          })}
        </StaggerGroup>

        {/* Signal Preview Output Strip */}
        <ScrollReveal>
          <div className="rounded-2xl bg-[#F1EDFF]/80 border border-[#DCD2FF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-2xs font-bold uppercase tracking-wider text-[#6D4AFF]">
                Sample AI Signal • {activeCapability.title}
              </span>
              <p className="text-sm font-semibold text-[#171A2B]">
                {activeCapability.sampleOutput}
              </p>
            </div>
            <Badge variant="neutral">Sample Output</Badge>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};
