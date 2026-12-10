import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Building2,
  Flame,
  Globe,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AnimatedCounter, Badge, Button, Card } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';
import { COLORS } from '../../lib/tokens';

export interface BrandHealthCardProps {
  healthScore: number;
  averageSentimentScore: number;
  totalMentions: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  onInspectHealth: () => void;
}

/**
 * Executive Brand Health Score card with animated circular gauge and real sentiment breakdown.
 */
export const BrandHealthSection: React.FC<BrandHealthCardProps> = ({
  healthScore,
  averageSentimentScore,
  totalMentions,
  positiveCount,
  neutralCount,
  negativeCount,
  onInspectHealth,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, healthScore));
  const strokeOffset = circumference - (circumference * clampedScore) / 100;

  const isHealthy = averageSentimentScore >= 0;
  const gaugeStroke = totalMentions === 0 ? COLORS.border : isHealthy ? COLORS.positive : COLORS.negative;
  const statusLabel =
    totalMentions === 0
      ? 'No Mentions Yet'
      : clampedScore >= 75
      ? 'Strong Reputation'
      : clampedScore >= 50
      ? 'Moderate Stability'
      : 'Needs Attention';

  const totalDist = positiveCount + neutralCount + negativeCount;
  const posPct = totalDist > 0 ? Math.round((positiveCount / totalDist) * 100) : 0;
  const neuPct = totalDist > 0 ? Math.round((neutralCount / totalDist) * 100) : 0;
  const negPct = totalDist > 0 ? Math.max(0, 100 - posPct - neuPct) : 0;

  return (
    <Card variant="glow" className="p-6 flex flex-col justify-between gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-2xs font-bold uppercase tracking-widest text-[#635BFF]">
            Brand Health
          </span>
          <h3 className="text-lg font-bold text-[#111827] mt-1 font-display">
            Reputation Posture
          </h3>
        </div>
        <Badge
          variant={totalMentions === 0 ? 'muted' : isHealthy ? 'positive' : 'negative'}
          dot
        >
          {statusLabel}
        </Badge>
      </div>

      {totalMentions === 0 ? (
        <div className="py-6 text-center rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F7F8FC] px-4 space-y-2">
          <p className="text-xs font-bold text-[#111827]">No mention signals recorded yet</p>
          <p className="text-2xs text-[#64748B]">
            Sync mentions or log customer feedback to compute your live Brand Health score.
          </p>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke={COLORS.border}
                strokeWidth="9"
                fill="transparent"
              />
              <motion.circle
                cx="64"
                cy="64"
                r={radius}
                stroke={gaugeStroke}
                strokeWidth="9"
                fill="transparent"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: strokeOffset }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.95,
                  ease: EASE_OUT_EXPO,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold text-[#111827] font-display tabular-nums">
                <AnimatedCounter value={clampedScore} suffix="%" />
              </span>
              <span className="text-[10px] font-bold uppercase text-[#64748B]">Index</span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-3">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#0F766E]">Positive ({positiveCount})</span>
                <span className="text-[#111827] tabular-nums">{posPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                <div className="h-full bg-[#0D9488] rounded-full" style={{ width: `${posPct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#B45309]">Neutral ({neutralCount})</span>
                <span className="text-[#111827] tabular-nums">{neuPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                <div className="h-full bg-[#D97706] rounded-full" style={{ width: `${neuPct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#BE123C]">Negative ({negativeCount})</span>
                <span className="text-[#111827] tabular-nums">{negPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                <div className="h-full bg-[#E11D48] rounded-full" style={{ width: `${negPct}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
        <span className="text-2xs text-[#64748B] font-semibold">
          Avg score: {averageSentimentScore.toFixed(2)} across {totalMentions} mentions
        </span>
        <Button variant="outline-glow" size="sm" onClick={onInspectHealth}>
          Inspect Breakdown
        </Button>
      </div>
    </Card>
  );
};

export interface DashboardMentionItem {
  _id: string;
  source: string;
  content: string;
  author: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  publishedAt: string;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  location?: {
    city?: string;
    state?: string;
  };
}

interface UnifiedMentionsPreviewProps {
  brandName: string;
  mentions: DashboardMentionItem[];
  onViewAll: () => void;
  onInspectMention: (mention: DashboardMentionItem) => void;
}

/**
 * Unified Recent Brand Mentions section with All / Positive / Negative / Neutral filtering.
 */
export const UnifiedMentionsPreview: React.FC<UnifiedMentionsPreviewProps> = ({
  brandName,
  mentions,
  onViewAll,
  onInspectMention,
}) => {
  const [sentimentFilter, setSentimentFilter] = useState<
    'all' | 'positive' | 'negative' | 'neutral'
  >('all');

  const filtered =
    sentimentFilter === 'all'
      ? mentions
      : mentions.filter((m) => m.sentiment === sentimentFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-base text-[#111827] flex items-center gap-2">
            <MessageSquare className="h-4.5 w-4.5 text-[#635BFF]" />
            Recent Mentions
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Latest monitored conversations for {brandName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'positive', 'negative', 'neutral'] as const).map((filterKey) => (
            <button
              key={filterKey}
              type="button"
              onClick={() => setSentimentFilter(filterKey)}
              className={`px-3 py-1.5 rounded-xl text-2xs font-bold uppercase tracking-wider border transition-all cursor-pointer ${
                sentimentFilter === filterKey
                  ? 'bg-[#635BFF] text-white border-[#635BFF]'
                  : 'bg-[#FFFFFF] text-[#64748B] border-[#E2E8F0] hover:border-[#C4B5FD] hover:text-[#111827]'
              }`}
            >
              {filterKey}
            </button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={onViewAll}
            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
          >
            View All
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-xs text-[#64748B] font-medium">
            No {sentimentFilter === 'all' ? '' : sentimentFilter} mentions match the current brand
            and city filter.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((mention) => {
            const isHighRisk = mention.priority === 'critical' || mention.priority === 'high';
            return (
              <Card key={mention._id} hoverable className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="muted">{mention.source}</Badge>
                      <span className="text-2xs font-bold text-[#635BFF]">{brandName}</span>
                      {isHighRisk && (
                        <Badge variant="negative" dot pulse>
                          {mention.priority} risk
                        </Badge>
                      )}
                    </div>
                    <Badge variant={mention.sentiment}>{mention.sentiment}</Badge>
                  </div>

                  <p className="text-xs text-[#111827] leading-relaxed line-clamp-3">
                    &ldquo;{mention.content}&rdquo;
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-3 text-[11px] text-[#64748B]">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-semibold text-[#111827] truncate">@{mention.author}</span>
                    {mention.location?.city && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 text-[#635BFF]" />
                        {mention.location.city}
                      </span>
                    )}
                    <span>{new Date(mention.publishedAt).toLocaleDateString()}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectMention(mention)}
                    className="text-2xs font-bold text-[#635BFF] hover:text-[#5249F5] transition-colors shrink-0 cursor-pointer"
                  >
                    View Details →
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface IntelligenceWidgetsGridProps {
  brands: Array<{ _id: string; name: string }>;
  activeBrandName: string;
  healthScore: number;
  totalMentions: number;
  peerBrands?: Array<{ name: string; healthScore: number; mentions: number }>;
  cityStats: Array<{
    city: string;
    reputationScore: number;
    totalMentions: number;
    alertsCount: number;
  }>;
  trendingTopics: string[];
  businessRisks: string[];
  languageBreakdown?: Record<string, number>;
  executiveSummary?: string;
  onOpenRisks: () => void;
  onOpenTopics: () => void;
  onOpenBrands: () => void;
}

/**
 * Six Brand Intelligence Widgets grounded strictly in active workspace data.
 */
export const IntelligenceWidgetsGrid: React.FC<IntelligenceWidgetsGridProps> = ({
  brands,
  activeBrandName,
  healthScore,
  totalMentions,
  peerBrands = [],
  cityStats,
  trendingTopics,
  businessRisks,
  languageBreakdown,
  executiveSummary,
  onOpenRisks,
  onOpenTopics,
  onOpenBrands,
}) => {
  const topCities = [...cityStats]
    .sort((a, b) => b.reputationScore - a.reputationScore)
    .slice(0, 3);
  const topLanguages = Object.entries(languageBreakdown || {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const comparablePeers = peerBrands.filter((p) => p.mentions > 0);
  const shortTopics = trendingTopics
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && t.length <= 36 && !/[.?!]\s/.test(t))
    .slice(0, 6);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display font-bold text-base text-[#111827] flex items-center gap-2">
          <Sparkles className="h-4.5 w-4.5 text-[#635BFF]" />
          Intelligence &amp; Issues Overview
        </h3>
        <p className="text-xs text-[#64748B] mt-0.5">
          Important issues, latest AI insights, regional signals, and recent brand activity.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* 1. Configured Brands */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#111827] font-display flex items-center gap-2">
              <Award className="h-4 w-4 text-[#0D9488]" />
              Configured Brands
            </h4>
            <Badge variant="positive">{brands.length} Active</Badge>
          </div>
          <div className="space-y-2.5">
            {brands.slice(0, 3).map((b) => (
              <div
                key={b._id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-xs"
              >
                <span className="font-bold text-[#111827] flex items-center gap-2 truncate">
                  <Building2 className="h-3.5 w-3.5 text-[#635BFF]" />
                  {b.name}
                </span>
                <span className="text-2xs font-bold text-[#635BFF] shrink-0">
                  {b.name === activeBrandName
                    ? totalMentions > 0
                      ? `${healthScore}% Health`
                      : 'No data yet'
                    : 'Monitored'}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={onOpenBrands}
            className="text-left text-2xs font-bold text-[#635BFF] hover:text-[#5249F5] cursor-pointer"
          >
            Manage Monitored Brands →
          </button>
        </Card>

        {/* 2. Brand Comparison (Only Comparable Data) */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#111827] font-display flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#635BFF]" />
              Brand Comparison
            </h4>
            <Badge variant="indigo">
              {comparablePeers.length >= 2 ? `${comparablePeers.length} Comparable` : 'Workspace'}
            </Badge>
          </div>
          {comparablePeers.length >= 2 ? (
            <div className="space-y-2.5">
              {comparablePeers.slice(0, 3).map((row, index) => (
                <div key={row.name} className="space-y-1">
                  <div className="flex justify-between text-2xs font-semibold">
                    <span className="text-[#111827] truncate">{row.name}</span>
                    <span className="text-[#64748B] tabular-nums">
                      {row.healthScore}% ({row.mentions})
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        index === 0 ? 'bg-[#635BFF]' : index === 1 ? 'bg-[#8B5CF6]' : 'bg-[#0D9488]'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, row.healthScore))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B] py-3 leading-relaxed">
              Comparison requires at least two brands with recorded mentions. Sync mentions across
              another brand to compare health scores side by side.
            </p>
          )}
          <p className="text-[11px] text-[#64748B]">
            {comparablePeers.length >= 2
              ? 'Comparing live health scores across brands with recorded mentions.'
              : 'Only brands with comparable mention volume are shown.'}
          </p>
        </Card>

        {/* 3. Emerging Topics */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#111827] font-display flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#D97706]" />
              Trending Topics
            </h4>
            <Badge variant="neutral">{shortTopics.length} Topics</Badge>
          </div>
          {shortTopics.length === 0 ? (
            <p className="text-xs text-[#64748B] py-4">
              Run AI news analysis or sync mentions to extract concise conversation topics.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {shortTopics.map((topic, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-[#EDE9FE] border border-[#DDD6FE] text-2xs font-bold text-[#4F46E5]"
                >
                  #{topic}
                </span>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onOpenTopics}
            className="text-left text-2xs font-bold text-[#635BFF] hover:text-[#5249F5] cursor-pointer"
          >
            Inspect Topic Coverage →
          </button>
        </Card>

        {/* 4. Important Issues / Reputation Risk Overview */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#111827] font-display flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#E11D48]" />
              Important Issues
            </h4>
            <Badge variant={businessRisks.length > 0 ? 'negative' : 'positive'}>
              {businessRisks.length} Flagged
            </Badge>
          </div>
          {businessRisks.length === 0 ? (
            <p className="text-xs text-[#64748B] py-4">
              No active critical business risks detected in the latest brand audit.
            </p>
          ) : (
            <ul className="space-y-2 text-xs text-[#334155]">
              {businessRisks.slice(0, 3).map((risk, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{risk}</span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onOpenRisks}
            className="text-left text-2xs font-bold text-[#BE123C] hover:underline cursor-pointer"
          >
            Open Risk &amp; Crisis Drawer →
          </button>
        </Card>

        {/* 5. Regional & Language Breakdown */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#111827] font-display flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#3B82F6]" />
              Languages &amp; Cities
            </h4>
            <Badge variant="blue">Regional</Badge>
          </div>
          <div className="space-y-2.5">
            {topLanguages.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {topLanguages.map(([lang, count]) => (
                  <span
                    key={lang}
                    className="px-2.5 py-1 rounded-lg bg-[#DBEAFE]/70 border border-[#BFDBFE] text-2xs font-semibold text-[#111827]"
                  >
                    {lang}: <strong className="text-[#1D4ED8]">{count}</strong>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">No language distribution recorded yet.</p>
            )}

            {topCities.length > 0 && (
              <div className="pt-2 border-t border-[#E2E8F0] space-y-1">
                {topCities.map((c) => (
                  <div key={c.city} className="flex justify-between text-2xs text-[#475569]">
                    <span>{c.city}</span>
                    <span className="font-bold text-[#0F766E] tabular-nums">
                      {c.reputationScore}% ({c.totalMentions})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* 6. Latest AI Insights */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#111827] font-display flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#635BFF]" />
              Latest AI Insights
            </h4>
            <Badge variant="indigo">Executive Brief</Badge>
          </div>
          <p className="text-xs text-[#475569] leading-relaxed line-clamp-4">
            {executiveSummary ||
              'Refresh AI News Analysis or generate an Executive Report to synthesize key reputation takeaways for this brand.'}
          </p>
        </Card>
      </div>
    </div>
  );
};
