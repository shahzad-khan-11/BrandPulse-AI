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
 * Executive Brand Health Score card with animated circular gauge, sentiment breakdown, and empty state.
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
  const gaugeStroke = isHealthy ? '#16A36A' : '#EF476F';
  const statusLabel =
    totalMentions === 0
      ? 'No Mentions Yet'
      : clampedScore >= 75
      ? 'Strong Reputation'
      : clampedScore >= 50
      ? 'Moderate Stability'
      : 'Reputation Risk';

  const totalDist = positiveCount + neutralCount + negativeCount;
  const posPct = totalDist > 0 ? Math.round((positiveCount / totalDist) * 100) : 0;
  const neuPct = totalDist > 0 ? Math.round((neutralCount / totalDist) * 100) : 0;
  const negPct = totalDist > 0 ? Math.max(0, 100 - posPct - neuPct) : 0;

  return (
    <Card variant="glow" className="p-6 flex flex-col justify-between gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-2xs font-extrabold uppercase tracking-widest text-[#6D4AFF]">
            Brand Health Score
          </span>
          <h3 className="text-lg font-extrabold text-[#171A2B] mt-1 font-display">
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
        <div className="py-6 text-center rounded-2xl border border-dashed border-[#E8EAF2] bg-[#F8F9FC] px-4 space-y-2">
          <p className="text-xs font-bold text-[#171A2B]">No mention signals recorded yet</p>
          <p className="text-2xs text-[#687087]">
            Sync mentions or log customer feedback to compute your live Brand Health Score.
          </p>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          {/* Circular Animated Gauge */}
          <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="#E8EAF2"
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
              <span className="text-3xl font-extrabold text-[#171A2B] tabular-nums">
                <AnimatedCounter value={clampedScore} suffix="%" />
              </span>
              <span className="text-[10px] font-bold uppercase text-[#687087]">Index</span>
            </div>
          </div>

          {/* Distribution Breakdown */}
          <div className="flex-1 w-full space-y-3">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#16A36A]">Positive ({positiveCount})</span>
                <span className="text-[#171A2B] tabular-nums">{posPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F1F3F9] overflow-hidden">
                <div className="h-full bg-[#16A36A] rounded-full" style={{ width: `${posPct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#C87D0A]">Neutral ({neutralCount})</span>
                <span className="text-[#171A2B] tabular-nums">{neuPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F1F3F9] overflow-hidden">
                <div className="h-full bg-[#F4A62A] rounded-full" style={{ width: `${neuPct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#EF476F]">Negative ({negativeCount})</span>
                <span className="text-[#171A2B] tabular-nums">{negPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F1F3F9] overflow-hidden">
                <div className="h-full bg-[#EF476F] rounded-full" style={{ width: `${negPct}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-[#E8EAF2] flex items-center justify-between gap-3">
        <span className="text-2xs text-[#687087] font-semibold">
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
          <h3 className="font-display font-bold text-base text-[#171A2B] flex items-center gap-2">
            <MessageSquare className="h-4.5 w-4.5 text-[#6D4AFF]" />
            Recent Brand Mentions
          </h3>
          <p className="text-xs text-[#687087] mt-0.5">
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
                  ? 'bg-[#6D4AFF] text-white border-[#6D4AFF]'
                  : 'bg-white text-[#687087] border-[#E8EAF2] hover:border-[#6D4AFF]/35 hover:text-[#171A2B]'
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
          <p className="text-xs text-[#687087] font-medium">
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
                      <span className="text-2xs font-bold text-[#6D4AFF]">{brandName}</span>
                      {isHighRisk && (
                        <Badge variant="negative" dot pulse>
                          {mention.priority} risk
                        </Badge>
                      )}
                    </div>
                    <Badge variant={mention.sentiment}>{mention.sentiment}</Badge>
                  </div>

                  <p className="text-xs text-[#171A2B] leading-relaxed line-clamp-3">
                    "{mention.content}"
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E8EAF2] flex items-center justify-between gap-3 text-[11px] text-[#687087]">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-semibold text-[#171A2B] truncate">@{mention.author}</span>
                    {mention.location?.city && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 text-[#6D4AFF]" />
                        {mention.location.city}
                      </span>
                    )}
                    <span>{new Date(mention.publishedAt).toLocaleDateString()}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectMention(mention)}
                    className="text-2xs font-bold text-[#6D4AFF] hover:text-[#5835EB] transition-colors shrink-0 cursor-pointer"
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
 * Six Brand Intelligence Widgets grounded in active workspace data (+ clearly labeled illustrative benchmark).
 */
export const IntelligenceWidgetsGrid: React.FC<IntelligenceWidgetsGridProps> = ({
  brands,
  activeBrandName,
  healthScore,
  totalMentions,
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

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display font-bold text-base text-[#171A2B] flex items-center gap-2">
          <Sparkles className="h-4.5 w-4.5 text-[#6D4AFF]" />
          Brand Intelligence Snapshot
        </h3>
        <p className="text-xs text-[#687087] mt-0.5">
          Focused intelligence cards summarizing configured brands, risks, topics, and customer
          voice.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* 1. Configured Brands */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#171A2B] flex items-center gap-2">
              <Award className="h-4 w-4 text-[#16A36A]" />
              Configured Brands
            </h4>
            <Badge variant="positive">{brands.length} Active</Badge>
          </div>
          <div className="space-y-2.5">
            {brands.slice(0, 3).map((b) => (
              <div
                key={b._id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-xs"
              >
                <span className="font-bold text-[#171A2B] flex items-center gap-2 truncate">
                  <Building2 className="h-3.5 w-3.5 text-[#6D4AFF]" />
                  {b.name}
                </span>
                <span className="text-2xs font-bold text-[#6D4AFF] shrink-0">
                  {b.name === activeBrandName ? `${healthScore}% Health` : 'Monitored'}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={onOpenBrands}
            className="text-left text-2xs font-bold text-[#6D4AFF] hover:text-[#5835EB] cursor-pointer"
          >
            Manage Monitored Brands →
          </button>
        </Card>

        {/* 2. Competitor Comparison (Clearly Labeled Benchmark) */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#171A2B] flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#6D4AFF]" />
              Competitor Comparison
            </h4>
            <Badge variant="purple">Sample Baseline</Badge>
          </div>
          <div className="space-y-2.5">
            {[
              { label: activeBrandName, score: healthScore || 82, bar: 'bg-[#6D4AFF]' },
              { label: 'Market Benchmark A', score: 74, bar: 'bg-[#4785F5]' },
              { label: 'Market Benchmark B', score: 66, bar: 'bg-[#9CA3AF]' },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-2xs font-semibold">
                  <span className="text-[#171A2B] truncate">{row.label}</span>
                  <span className="text-[#687087] tabular-nums">{row.score}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#F1F3F9] overflow-hidden">
                  <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${row.score}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-[#687087]">
            Active brand uses live score ({totalMentions} mentions); peers shown as illustrative
            baseline.
          </p>
        </Card>

        {/* 3. Emerging Topics */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#171A2B] flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#F4A62A]" />
              Emerging Topics
            </h4>
            <Badge variant="neutral">{trendingTopics.length} Topics</Badge>
          </div>
          {trendingTopics.length === 0 ? (
            <p className="text-xs text-[#687087] py-4">
              Run AI news analysis or sync mentions to extract emerging conversation themes.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {trendingTopics.slice(0, 6).map((topic, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-[#F1EDFF] border border-[#6D4AFF]/15 text-2xs font-bold text-[#6D4AFF]"
                >
                  #{topic}
                </span>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onOpenTopics}
            className="text-left text-2xs font-bold text-[#6D4AFF] hover:text-[#5835EB] cursor-pointer"
          >
            Inspect Topic Coverage →
          </button>
        </Card>

        {/* 4. Reputation Risk Overview */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#171A2B] flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#EF476F]" />
              Reputation Risk Overview
            </h4>
            <Badge variant={businessRisks.length > 0 ? 'negative' : 'positive'}>
              {businessRisks.length} Flagged
            </Badge>
          </div>
          {businessRisks.length === 0 ? (
            <p className="text-xs text-[#687087] py-4">
              No active critical business risks detected in the latest brand news audit.
            </p>
          ) : (
            <ul className="space-y-2 text-xs text-[#4B5565]">
              {businessRisks.slice(0, 3).map((risk, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#EF476F] shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{risk}</span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onOpenRisks}
            className="text-left text-2xs font-bold text-[#EF476F] hover:underline cursor-pointer"
          >
            Open Risk & Crisis Drawer →
          </button>
        </Card>

        {/* 5. Customer Feedback Summary */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#171A2B] flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#4785F5]" />
              Customer Feedback Summary
            </h4>
            <Badge variant="neutral">Languages & Cities</Badge>
          </div>
          <div className="space-y-2.5">
            {topLanguages.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {topLanguages.map(([lang, count]) => (
                  <span
                    key={lang}
                    className="px-2.5 py-1 rounded-lg bg-[#EAF2FF] border border-[#4785F5]/20 text-2xs font-semibold text-[#171A2B]"
                  >
                    {lang}: <strong className="text-[#4785F5]">{count}</strong>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#687087]">No language distribution recorded yet.</p>
            )}

            {topCities.length > 0 && (
              <div className="pt-2 border-t border-[#E8EAF2] space-y-1">
                {topCities.map((c) => (
                  <div key={c.city} className="flex justify-between text-2xs text-[#4B5565]">
                    <span>{c.city}</span>
                    <span className="font-bold text-[#16A36A] tabular-nums">
                      {c.reputationScore}% ({c.totalMentions})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* 6. Recent AI Insights */}
        <Card hoverable className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#171A2B] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#6D4AFF]" />
              Recent AI Insights
            </h4>
            <Badge variant="purple">Executive Brief</Badge>
          </div>
          <p className="text-xs text-[#4B5565] leading-relaxed line-clamp-4">
            {executiveSummary ||
              'Refresh AI News Analysis or generate an Executive Report to synthesize key reputation takeaways for this brand.'}
          </p>
        </Card>
      </div>
    </div>
  );
};
