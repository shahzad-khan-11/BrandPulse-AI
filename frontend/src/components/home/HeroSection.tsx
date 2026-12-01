import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Meh,
  ShieldAlert,
  Smile,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AnimatedCounter, Badge, Button, ParallaxGlow, Skeleton } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';
import {
  HERO_COMPETITOR_SNAPSHOT,
  HERO_PREVIEW_METRICS,
  HERO_SENTIMENT_TREND,
} from '../../data/homepagePreviewData';
import type { PublicStatsData } from '../../hooks/usePublicStats';

export interface HeroSectionProps {
  onExploreClick: () => void;
  onHowItWorksClick: () => void;
  stats: PublicStatsData | null;
  loading: boolean;
}

/**
 * Light SaaS Hero section with clean white/soft lavender backdrop, headline hierarchy,
 * and interactive dashboard preview powered by public aggregate stats (with clearly labeled sample fallback).
 */
export const HeroSection: React.FC<HeroSectionProps> = ({
  onExploreClick,
  onHowItWorksClick,
  stats,
  loading,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const hasRealData = Boolean(stats?.hasData);

  const healthScore = hasRealData
    ? stats!.sentimentDistribution.brandHealthScore
    : HERO_PREVIEW_METRICS.brandHealthScore;
  const totalMentions = hasRealData ? stats!.totalMentions : HERO_PREVIEW_METRICS.totalMentions;
  const positiveRate = hasRealData
    ? stats!.sentimentDistribution.positivePct
    : HERO_PREVIEW_METRICS.positiveRate;
  const neutralRate = hasRealData
    ? stats!.sentimentDistribution.neutralPct
    : HERO_PREVIEW_METRICS.neutralRate;
  const negativeRate = hasRealData
    ? stats!.sentimentDistribution.negativePct
    : HERO_PREVIEW_METRICS.negativeRate;

  const trendData =
    hasRealData && stats!.hasSufficientTrendHistory
      ? stats!.sentimentTrends.map((t) => ({ day: t.label, healthScore: t.healthScore }))
      : HERO_SENTIMENT_TREND.map((t) => ({ day: t.day, healthScore: t.healthScore }));

  const brandRows =
    hasRealData && (stats?.topBrands?.length ?? 0) > 0
      ? stats!.topBrands.slice(0, 3).map((b, idx) => ({
          name: b.name,
          score: b.healthScore,
          share: b.sharePct,
          barClass: idx === 0 ? 'bg-[#6D4AFF]' : idx === 1 ? 'bg-[#4785F5]' : 'bg-[#14B8A6]',
        }))
      : HERO_COMPETITOR_SNAPSHOT;

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#FAF9FF] to-[#F8F9FC] pt-12 pb-20 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 border-b border-[#E8EAF2]"
    >
      {/* Subtle Light Lavender Ambient Backdrop */}
      <ParallaxGlow
        offsetY={32}
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-[380px] w-[720px] rounded-full bg-[#F1EDFF] blur-[90px] opacity-90"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column: Positioning & CTAs */}
        <motion.div
          initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }}
          animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: EASE_OUT_EXPO }}
          className="lg:col-span-6 space-y-6 text-center lg:text-left"
        >
          <div className="flex justify-center lg:justify-start">
            <Badge variant="purple" dot pulse className="px-3.5 py-1 text-2xs">
              <Sparkles className="h-3 w-3 text-[#6D4AFF]" />
              AI-Powered Brand Intelligence
            </Badge>
          </div>

          <h1 className="font-display font-extrabold text-4xl sm:text-5xl xl:text-[3.25rem] leading-[1.1] tracking-tight text-[#171A2B]">
            Every Conversation.
            <span className="block mt-1">Every Brand.</span>
            <span className="block mt-1 bg-gradient-to-r from-[#6D4AFF] to-[#8B5CF6] bg-clip-text text-transparent">
              One Intelligence Platform.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-[#687087] max-w-xl mx-auto lg:mx-0 leading-relaxed">
            Understand how the world sees your brand. Monitor conversations, analyze customer
            sentiment, benchmark competitors, and protect your reputation in one clear workspace.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-1">
            <Button
              variant="primary"
              size="lg"
              onClick={onExploreClick}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="w-full sm:w-auto px-7"
            >
              Explore BrandPulse AI
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={onHowItWorksClick}
              className="w-full sm:w-auto px-7"
            >
              See How It Works
            </Button>
          </div>

          <p className="text-xs text-[#687087] pt-1">
            Built for marketing, customer experience, and reputation teams tracking multiple brands.
          </p>
        </motion.div>

        {/* Right Column: Clean White Dashboard Preview Card */}
        <motion.div
          initial={shouldReduceMotion ? undefined : { opacity: 0, y: 20 }}
          animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.56, delay: 0.08, ease: EASE_OUT_EXPO }}
          className="lg:col-span-6 relative"
        >
          <motion.div
            animate={shouldReduceMotion ? undefined : { y: [0, -5, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="relative rounded-2xl bg-[#FFFFFF] border border-[#E8EAF2] shadow-[0_12px_40px_-12px_rgba(23,26,43,0.1)] p-5 sm:p-6 space-y-4"
          >
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8EAF2]">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    hasRealData ? 'bg-[#16A36A]' : 'bg-[#6D4AFF]'
                  }`}
                />
                <span className="text-xs font-bold text-[#171A2B]">
                  Brand Intelligence Snapshot
                </span>
              </div>
              <span className="text-2xs font-semibold text-[#687087] px-2.5 py-0.5 rounded-full bg-[#F8F9FC] border border-[#E8EAF2]">
                {loading && !stats
                  ? 'Syncing...'
                  : hasRealData
                  ? 'Live Public Aggregate'
                  : 'Sample Data'}
              </span>
            </div>

            {loading && !stats ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3.5">
                  <Skeleton className="h-24 rounded-xl" />
                  <Skeleton className="h-24 rounded-xl" />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <Skeleton className="h-16 rounded-xl" />
                  <Skeleton className="h-16 rounded-xl" />
                  <Skeleton className="h-16 rounded-xl" />
                </div>
                <Skeleton className="h-36 rounded-xl" />
              </div>
            ) : (
              <>
                {/* Top Row: Brand Health Score + Total Mentions */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div className="rounded-xl bg-[#F1EDFF]/70 border border-[#DCD2FF] p-4">
                    <span className="text-2xs font-bold uppercase tracking-wider text-[#6D4AFF]">
                      Brand Health Score
                    </span>
                    <div className="flex items-baseline justify-between mt-1.5">
                      <span className="text-3xl font-extrabold text-[#171A2B]">
                        <AnimatedCounter value={healthScore} suffix="%" />
                      </span>
                      <span className="text-2xs font-bold text-[#16A36A] flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" />
                        {hasRealData ? 'Public Avg' : '+6.4%'}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] p-4">
                    <span className="text-2xs font-bold uppercase tracking-wider text-[#687087]">
                      Total Mentions
                    </span>
                    <div className="flex items-baseline justify-between mt-1.5">
                      <span className="text-3xl font-extrabold text-[#171A2B]">
                        <AnimatedCounter value={totalMentions} />
                      </span>
                      <span className="text-2xs font-semibold text-[#6D4AFF]">
                        {hasRealData
                          ? `${stats?.monitoredBrandsCount || 0} brands`
                          : '6 sources'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sentiment Breakdown Row */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-[#E8F8F0]/65 border border-[#BBEBD3] p-3">
                    <div className="flex items-center justify-between text-2xs font-bold text-[#687087]">
                      <span>Positive</span>
                      <Smile className="h-3.5 w-3.5 text-[#16A36A]" />
                    </div>
                    <p className="text-lg font-extrabold text-[#16A36A] mt-1">
                      <AnimatedCounter value={positiveRate} decimals={1} suffix="%" />
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#FFF8EB]/75 border border-[#FBE3B4] p-3">
                    <div className="flex items-center justify-between text-2xs font-bold text-[#687087]">
                      <span>Neutral</span>
                      <Meh className="h-3.5 w-3.5 text-[#F4A62A]" />
                    </div>
                    <p className="text-lg font-extrabold text-[#C87D0A] mt-1">
                      <AnimatedCounter value={neutralRate} decimals={1} suffix="%" />
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#FFF0F3]/75 border border-[#FCCCD8] p-3">
                    <div className="flex items-center justify-between text-2xs font-bold text-[#687087]">
                      <span>Negative</span>
                      <ShieldAlert className="h-3.5 w-3.5 text-[#EF476F]" />
                    </div>
                    <p className="text-lg font-extrabold text-[#EF476F] mt-1">
                      <AnimatedCounter value={negativeRate} decimals={1} suffix="%" />
                    </p>
                  </div>
                </div>

                {/* Reputation Trend Chart */}
                <div className="rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#171A2B]">
                      {hasRealData
                        ? `Reputation Trajectory (${stats?.dateRange.days || 30}d)`
                        : 'Reputation Trend (Sample 7 Days)'}
                    </span>
                    <span className="text-2xs font-semibold text-[#6D4AFF]">Health Score</span>
                  </div>
                  <div className="h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={trendData}
                        margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="heroHealthGradLight" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6D4AFF" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#6D4AFF" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#E8EAF2"
                        />
                        <XAxis
                          dataKey="day"
                          stroke="#687087"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          domain={hasRealData ? [0, 100] : [75, 95]}
                          stroke="#687087"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            borderColor: '#E8EAF2',
                            borderRadius: '10px',
                            fontSize: '11px',
                            color: '#171A2B',
                            boxShadow: '0 8px 20px rgba(23,26,43,0.08)',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="healthScore"
                          name="Health Score"
                          stroke="#6D4AFF"
                          strokeWidth={2.25}
                          fill="url(#heroHealthGradLight)"
                          isAnimationActive={!shouldReduceMotion}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Brand / Competitor Comparison Strip */}
                <div className="rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#171A2B]">
                    <span>
                      {hasRealData ? 'Public Brand Distribution' : 'Competitor Comparison (Sample)'}
                    </span>
                    <span className="text-2xs text-[#687087] font-semibold">Share of Voice</span>
                  </div>
                  <div className="space-y-2">
                    {brandRows.map((item) => (
                      <div key={item.name} className="space-y-1">
                        <div className="flex justify-between text-2xs font-semibold">
                          <span className="text-[#171A2B]">{item.name}</span>
                          <span className="text-[#687087] tabular-nums">
                            {item.share}% share • {item.score}% health
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E8EAF2] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.barClass}`}
                            style={{ width: `${Math.max(4, item.share)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
