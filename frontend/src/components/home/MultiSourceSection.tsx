import React from 'react';
import {
  Globe,
  MessageSquare,
  Newspaper,
  Radar,
  Share2,
  Star,
} from 'lucide-react';
import { Badge, ScrollReveal, StaggerGroup, StaggerItem } from '../ui';

type IntegrationTier = 'working' | 'supported' | 'planned';

interface SourceCategory {
  title: string;
  description: string;
  platforms: Array<{ name: string; tier: IntegrationTier }>;
  icon: React.ComponentType<{ className?: string }>;
  summaryTier: IntegrationTier;
  summaryLabel: string;
}

const SOURCE_CATEGORIES: SourceCategory[] = [
  {
    title: 'News & Media Monitoring',
    description:
      'Automated article discovery, AI relevance ranking, and regional news coverage tracking.',
    platforms: [
      { name: 'News websites', tier: 'working' },
      { name: 'RSS & Regional News', tier: 'working' },
    ],
    icon: Newspaper,
    summaryTier: 'working',
    summaryLabel: 'Working Integration',
  },
  {
    title: 'Social Media Listening',
    description:
      'Capture public social discussions via supported ingestion feeds, with direct social OAuth connectors on the roadmap.',
    platforms: [
      { name: 'Reddit & X', tier: 'supported' },
      { name: 'Instagram', tier: 'planned' },
      { name: 'Facebook', tier: 'planned' },
    ],
    icon: Share2,
    summaryTier: 'supported',
    summaryLabel: 'Supported + Planned',
  },
  {
    title: 'Reviews & Ratings',
    description:
      'Ingest structured customer review streams to evaluate rating trends and service feedback.',
    platforms: [
      { name: 'Google Reviews', tier: 'supported' },
      { name: 'Custom Review APIs', tier: 'supported' },
    ],
    icon: Star,
    summaryTier: 'supported',
    summaryLabel: 'Supported Ingestion',
  },
  {
    title: 'Customer Feedback',
    description:
      'Log support tickets, direct customer messages, and regional blog feedback into one AI evaluation pipeline.',
    platforms: [
      { name: 'Direct Workspace Log', tier: 'working' },
      { name: 'n8n Webhooks', tier: 'working' },
    ],
    icon: MessageSquare,
    summaryTier: 'working',
    summaryLabel: 'Working Integration',
  },
  {
    title: 'Competitor Monitoring',
    description:
      'Configure multiple brands in one workspace to benchmark mention volume, health scores, and sentiment.',
    platforms: [
      { name: 'Multi-Brand Tracking', tier: 'working' },
      { name: 'Auto-Benchmarking', tier: 'planned' },
    ],
    icon: Radar,
    summaryTier: 'working',
    summaryLabel: 'Multi-Brand Ready',
  },
  {
    title: 'Public Web Mentions',
    description:
      'Monitor YouTube discussions, regional blogs, and public web articles mapped to city and language metadata.',
    platforms: [
      { name: 'YouTube', tier: 'supported' },
      { name: 'Web & Regional Blogs', tier: 'supported' },
    ],
    icon: Globe,
    summaryTier: 'supported',
    summaryLabel: 'Supported Ingestion',
  },
];

const TIER_BADGE_VARIANT: Record<IntegrationTier, 'positive' | 'blue' | 'purple'> = {
  working: 'positive',
  supported: 'blue',
  planned: 'purple',
};

const TIER_DOT_COLOR: Record<IntegrationTier, string> = {
  working: 'bg-[#16A36A]',
  supported: 'bg-[#4785F5]',
  planned: 'bg-[#8B5CF6]',
};

/**
 * Clean light multi-source monitoring section distinguishing working, supported, and planned channels.
 */
export const MultiSourceSection: React.FC = () => {
  return (
    <section
      id="product"
      className="py-20 sm:py-24 bg-[#F8F9FC] border-b border-[#E8EAF2]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="text-center max-w-2xl mx-auto space-y-4">
          <Badge variant="purple" className="px-3 py-1">
            Multi-Source Coverage
          </Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#171A2B]">
            Your Brand Conversations. All in One Place.
          </h2>
          <p className="text-sm sm:text-base text-[#687087] leading-relaxed">
            Bring news, reviews, feedback, and public discussions together—with clear visibility
            into active, supported, and planned channel integrations.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-2xs font-semibold text-[#687087]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#16A36A]" />
              Working Integration
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#4785F5]" />
              Supported Source / Ingestion API
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
              Planned Native Connector
            </span>
          </div>
        </ScrollReveal>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SOURCE_CATEGORIES.map((category) => {
            const Icon = category.icon;
            return (
              <StaggerItem key={category.title} hoverLift>
                <div className="h-full rounded-2xl bg-[#FFFFFF] border border-[#E8EAF2] hover:border-[#D5CCF8] p-6 flex flex-col justify-between gap-5 shadow-card-light transition-colors">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <span className="h-11 w-11 rounded-xl bg-[#F1EDFF] border border-[#DCD2FF] text-[#6D4AFF] flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5" />
                      </span>
                      <Badge variant={TIER_BADGE_VARIANT[category.summaryTier]}>
                        {category.summaryLabel}
                      </Badge>
                    </div>

                    <div>
                      <h3 className="font-display text-base font-bold text-[#171A2B]">
                        {category.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#687087] leading-relaxed mt-1.5">
                        {category.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3.5 border-t border-[#E8EAF2] flex flex-wrap gap-2">
                    {category.platforms.map((platform) => (
                      <span
                        key={platform.name}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F9FC] border border-[#E8EAF2] text-2xs font-semibold text-[#171A2B]"
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${TIER_DOT_COLOR[platform.tier]}`}
                        />
                        {platform.name}
                      </span>
                    ))}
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
