import React from 'react';
import {
  Activity,
  Bot,
  Building2,
  FileText,
  Inbox,
  ListChecks,
  MapPin,
  MessageSquare,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import { FeatureCard, FeatureSection } from '../ui';

const PRODUCT_CAPABILITIES = [
  {
    title: 'Unified Mentions Inbox',
    description:
      'Filter, search, and triage incoming conversations across supported sources in one place.',
    icon: Inbox,
  },
  {
    title: 'Multi-Brand Monitoring',
    description:
      'Manage multiple brands, product lines, and keyword templates under one workspace.',
    icon: Building2,
  },
  {
    title: 'AI Sentiment Analysis',
    description:
      'Classify positive, neutral, and negative sentiment with multilingual translation support.',
    icon: Activity,
  },
  {
    title: 'Competitor Intelligence',
    description:
      'Track market share of voice and compare reputation trends side by side.',
    icon: Radar,
  },
  {
    title: 'Reputation Health',
    description:
      'Monitor your composite Brand Health Score with clear trend deltas over time.',
    icon: ShieldCheck,
  },
  {
    title: 'Crisis & Risk Alerts',
    description:
      'Surface critical negative spikes and threat signals before issues escalate.',
    icon: ShieldAlert,
  },
  {
    title: 'Customer Voice',
    description:
      'Capture recurring customer praise, complaints, and themes directly from conversations.',
    icon: MessageSquare,
  },
  {
    title: 'AI Copilot',
    description:
      'Ask context-aware questions about brand risks, recent reviews, and sentiment shifts.',
    icon: Bot,
  },
  {
    title: 'AI Reports',
    description:
      'Generate structured executive reputation summaries and exportable PDF reports.',
    icon: FileText,
  },
  {
    title: 'Location Intelligence',
    description:
      'Compare sentiment and mention performance across cities, states, and regional markets.',
    icon: MapPin,
  },
  {
    title: 'Action Center',
    description:
      'Prioritize urgent mentions and draft brand-aligned replies with approval workflows.',
    icon: ListChecks,
  },
  {
    title: 'Workflow Automation',
    description:
      'Connect automated monitoring schedules, webhook alerts, and reporting pipelines.',
    icon: Workflow,
  },
];

/**
 * Soft lavender (#F1EDFF) Feature Showcase with 12 crisp white (#FFFFFF) capability cards.
 */
export const FeaturesSection: React.FC = () => {
  return (
    <div id="features" className="bg-[#FFFFFF] py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-b border-[#E8EAF2]">
      <div className="max-w-7xl mx-auto">
        <FeatureSection
          tone="lavender"
          headerAlign="center"
          eyebrow="Complete Feature Suite"
          title="Everything Needed for Multi-Brand Intelligence"
          subtitle="Designed for marketing, customer experience, and leadership teams who need clarity from every brand conversation."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {PRODUCT_CAPABILITIES.map((feature) => {
              const Icon = feature.icon;
              return (
                <FeatureCard
                  key={feature.title}
                  tone="white"
                  icon={<Icon className="h-5 w-5" />}
                  title={feature.title}
                  description={feature.description}
                />
              );
            })}
          </div>
        </FeatureSection>
      </div>
    </div>
  );
};
