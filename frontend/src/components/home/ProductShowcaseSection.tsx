import React, { Suspense, lazy, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileText,
  Layers,
  MapPin,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Badge, ScrollReveal, SkeletonCard, SkeletonChart } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';
import { useTheme } from '../../context/ThemeContext';
import {
  ILLUSTRATIVE_CHANNEL_PATTERN,
  ILLUSTRATIVE_MENTION_EXAMPLES,
  ILLUSTRATIVE_SENTIMENT_PATTERN,
} from '../../data/homepagePreviewData';
import type { PublicStatsData } from '../../hooks/usePublicStats';

const ShowcaseTrendChart = lazy(() =>
  import('./ProductShowcaseCharts').then((m) => ({ default: m.ShowcaseTrendChart }))
);
const ShowcaseChannelChart = lazy(() =>
  import('./ProductShowcaseCharts').then((m) => ({ default: m.ShowcaseChannelChart }))
);

export interface ProductShowcaseSectionProps {
  stats: PublicStatsData | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdated: string | null;
  onRefresh: () => void;
}

type WorkspacePreviewTab = 'overview' | 'channels' | 'risks';

interface FeatureHotspot {
  id: WorkspacePreviewTab;
  title: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FEATURE_HOTSPOTS: FeatureHotspot[] = [
  {
    id: 'overview',
    title: 'Sentiment & Health Workspace',
    summary: 'Inspect polarity shifts, trend trajectories, and regional mention streams in one view.',
    icon: BarChart3,
  },
  {
    id: 'channels',
    title: 'Source & Channel Breakdown',
    summary: 'Compare Google News RSS, configured APIs, imported reviews, and webhook channels.',
    icon: Layers,
  },
  {
    id: 'risks',
    title: 'Risk Triage & Action Center',
    summary: 'Spot clustered complaints early and prepare AI-assisted briefs and response drafts.',
    icon: ShieldAlert,
  },
];

/**
 * Cinematic Product Dashboard Reveal with 3D scroll-linked perspective,
 * interactive workspace view tabs, and honest public-data handling.
 */
export const ProductShowcaseSection: React.FC<ProductShowcaseSectionProps> = ({
  stats,
  loading,
  refreshing,
  error,
  lastUpdated,
  onRefresh,
}) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const shouldReduceMotion = useReducedMotion();
  const [activeView, setActiveView] = useState<WorkspacePreviewTab>('overview');
  const [userRequestedRefresh, setUserRequestedRefresh] = useState(false);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartsInView = useInView(chartContainerRef, { once: true, amount: 0.02 });

  const hasRealPublicData = Boolean(stats?.hasData);

  const gridStroke = isDark ? '#293044' : '#E2E8F0';
  const axisColor = isDark ? '#AAB4C8' : '#64748B';
  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#151C2E' : '#FFFFFF',
    border: `1px solid ${isDark ? '#293044' : '#E2E8F0'}`,
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#101321',
    boxShadow: isDark
      ? '0 16px 38px -8px rgba(0, 0, 0, 0.65)'
      : '0 14px 34px -8px rgba(16, 19, 33, 0.14)',
  };

  const trendData =
    hasRealPublicData && stats!.hasSufficientTrendHistory
      ? stats!.sentimentTrends.map((t) => ({
          label: t.label,
          positive: t.positive,
          neutral: t.neutral,
          negative: t.negative,
        }))
      : ILLUSTRATIVE_SENTIMENT_PATTERN.map((t) => ({
          label: t.day,
          positive: t.positiveIndex,
          neutral: t.neutralIndex,
          negative: t.negativeIndex,
        }));

  const channelData =
    hasRealPublicData && (stats?.platformBreakdown?.length ?? 0) > 0
      ? stats!.platformBreakdown.map((p) => ({
          channel: p.platform,
          positive: p.positive,
          neutral: p.neutral,
          negative: p.negative,
        }))
      : ILLUSTRATIVE_CHANNEL_PATTERN;

  const recentFeed =
    hasRealPublicData && (stats?.recentMentions?.length ?? 0) > 0
      ? stats!.recentMentions.slice(0, 3).map((m) => ({
          id: m.key,
          authorLabel: m.authorLabel,
          channel: m.platform,
          regionLabel: m.location,
          sentiment: m.sentiment,
          excerpt: m.excerpt,
          themeTag: m.tag,
        }))
      : ILLUSTRATIVE_MENTION_EXAMPLES;

  const formattedSyncTime = lastUpdated
    ? new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <section
      id="product"
      className="relative scroll-mt-16 py-20 sm:py-24 bg-[#FFFFFF] dark:bg-[#101626] border-b border-[#E2E8F0] dark:border-[#293044] overflow-hidden"
    >
      {/* Subtle Background Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 h-[380px] w-[760px] rounded-full bg-[#EDE9FE]/70 dark:bg-[#818CF8]/10 blur-[110px]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <ScrollReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3.5 max-w-3xl">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#635BFF] dark:text-[#A5B4FC]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] dark:bg-[#818CF8]" />
              Platform Workspace Preview
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.5rem] leading-[1.12] tracking-tight text-[#101321] dark:text-[#F8FAFC]">
              Brand reputation, sentiment trends, and risk signals in one workspace.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] dark:text-[#AAB4C8] leading-relaxed max-w-2xl">
              Switch between brand health metrics, sentiment timelines, configured news and feedback
              channels, and priority risk triage inside an organization-scoped dashboard.
            </p>
          </div>

          {/* Public Dataset Status & Refresh */}
          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <Badge variant={hasRealPublicData ? 'positive' : 'indigo'} dot={hasRealPublicData}>
              {hasRealPublicData
                ? 'Authorized Public Showcase'
                : 'Illustrative Workspace Preview'}
            </Badge>
            {hasRealPublicData && formattedSyncTime && (
              <span className="text-xs font-medium text-[#64748B] dark:text-[#AAB4C8]">
                Synced {formattedSyncTime}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setUserRequestedRefresh(true);
                onRefresh();
              }}
              disabled={loading || refreshing}
              aria-label="Check public workspace preview status"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] hover:border-[#635BFF] dark:hover:border-[#818CF8] text-xs font-semibold text-[#101321] dark:text-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#635BFF] dark:text-[#818CF8] ${
                  refreshing ? 'animate-spin' : ''
                }`}
              />
              <span>{refreshing ? 'Checking...' : 'Refresh Preview'}</span>
            </button>
          </div>
        </ScrollReveal>

        {/* Interactive Feature Highlight Hotspots */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {FEATURE_HOTSPOTS.map((spot) => {
            const Icon = spot.icon;
            const active = activeView === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => setActiveView(spot.id)}
                className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF] ${
                  active
                    ? 'bg-[#EDE9FE]/55 dark:bg-[#818CF8]/14 border-[#635BFF] dark:border-[#818CF8] shadow-[0_10px_28px_-14px_rgba(99,91,255,0.35)]'
                    : 'bg-[#F8F9FC] dark:bg-[#151C2E]/70 border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/50'
                }`}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <span
                    className={`h-7 w-7 rounded-lg flex items-center justify-center ${
                      active
                        ? 'bg-[#635BFF] text-white'
                        : 'bg-[#FFFFFF] dark:bg-[#101626] text-[#635BFF] dark:text-[#818CF8] border border-[#E2E8F0] dark:border-[#293044]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-display text-sm font-bold text-[#101321] dark:text-[#F8FAFC]">
                    {spot.title}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                  {spot.summary}
                </p>
              </button>
            );
          })}
        </div>

        {/* Workspace Preview Frame */}
        <ScrollReveal>
          <div className="relative rounded-3xl p-2 sm:p-2.5 bg-[#EDE9FE]/55 dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] shadow-[0_20px_50px_-24px_rgba(16,19,33,0.14)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]">
            <div className="rounded-[1.25rem] bg-[#FFFFFF] dark:bg-[#090D19] border border-[#E2E8F0] dark:border-[#293044] overflow-hidden">
              {/* Workspace Window Chrome */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-[#E2E8F0] dark:border-[#293044] bg-[#F8F9FC] dark:bg-[#101626] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E11D48]/65" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]/65" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0D9488]/65" />
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#101321] dark:text-[#F8FAFC]">
                    <Activity className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#818CF8]" />
                    <span>BrandPulse Workspace</span>
                    <span className="text-[#64748B] dark:text-[#AAB4C8] font-normal hidden sm:inline">
                      / {activeView === 'overview' ? 'Analytics & Sentiment' : activeView === 'channels' ? 'Connected Channels' : 'Risk & Action Center'}
                    </span>
                  </div>
                </div>

                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#EDE9FE]/80 dark:bg-[#151C2E] text-[#4F46E5] dark:text-[#A5B4FC] border border-[#DDD6FE] dark:border-[#293044]">
                  {hasRealPublicData
                    ? `Public Aggregate (${stats?.monitoredBrandsCount || 0} brands)`
                    : 'Illustrative Preview — Non-Tenant Data'}
                </span>
              </div>

              {error && userRequestedRefresh && (
                <div className="mx-5 mt-5 rounded-xl bg-[#EDE9FE]/55 dark:bg-[#151C2E] border border-[#DDD6FE] dark:border-[#293044] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F46E5] dark:text-[#A5B4FC]">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Public aggregate service is offline right now. Displaying illustrative interface preview.
                  </span>
                </div>
              )}

              <div ref={chartContainerRef} className="p-4 sm:p-6 lg:p-8 space-y-6">
                {loading && !stats ? (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <SkeletonCard />
                      <SkeletonCard />
                      <SkeletonCard />
                    </div>
                    <SkeletonChart />
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    {activeView === 'overview' && (
                      <motion.div
                        key="view-overview"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                        className="space-y-6"
                      >
                        {/* Top Summary Strip — Real aggregate if public dataset exists, otherwise honest non-numerical capability posture */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-4">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C8]">
                              Brand Health Posture
                            </span>
                            <p className="mt-2 font-display text-xl sm:text-2xl font-extrabold text-[#101321] dark:text-[#F8FAFC] tabular-nums">
                              {hasRealPublicData
                                ? `${stats!.sentimentDistribution.brandHealthScore}%`
                                : 'Computed on Sync'}
                            </p>
                            <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] mt-1">
                              {hasRealPublicData
                                ? `${stats!.sentimentDistribution.positivePct}% positive public share`
                                : 'Weighted from verified positive vs. negative signals'}
                            </p>
                          </div>

                          <div className="rounded-xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-4">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C8]">
                              Monitored Coverage
                            </span>
                            <p className="mt-2 font-display text-xl sm:text-2xl font-extrabold text-[#101321] dark:text-[#F8FAFC] tabular-nums">
                              {hasRealPublicData
                                ? `${stats!.totalMentions.toLocaleString()} Mentions`
                                : 'Multi-Source Stream'}
                            </p>
                            <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] mt-1">
                              {hasRealPublicData
                                ? `Across ${stats!.monitoredBrandsCount} public brand profiles`
                                : 'News RSS, configured APIs, CSV imports & webhooks'}
                            </p>
                          </div>

                          <div className="rounded-xl bg-[#EDE9FE]/50 dark:bg-[#818CF8]/12 border border-[#DDD6FE] dark:border-[#818CF8]/30 p-4">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#635BFF] dark:text-[#A5B4FC]">
                              AI Synthesis &amp; Briefing
                            </span>
                            <p className="mt-2 font-display text-xl sm:text-2xl font-extrabold text-[#101321] dark:text-[#F8FAFC]">
                              Copilot + PDF
                            </p>
                            <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] mt-1">
                              Interactive Q&amp;A grounded in workspace data
                            </p>
                          </div>
                        </div>

                        {/* Trend Chart + Recent Excerpt Feed */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                          <div className="lg:col-span-7 rounded-2xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-4 sm:p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h3 className="font-display text-sm font-bold text-[#101321] dark:text-[#F8FAFC]">
                                  Sentiment Trajectory
                                </h3>
                                <p className="text-xs text-[#64748B] dark:text-[#AAB4C8]">
                                  {hasRealPublicData
                                    ? 'Aggregated positive, neutral & negative public trend'
                                    : 'Illustrative relative signal pattern (not live tenant counts)'}
                                </p>
                              </div>
                              <div className="flex items-center gap-3 text-[11px] font-semibold">
                                <span className="inline-flex items-center gap-1.5 text-[#0F766E] dark:text-[#5EEAD4]">
                                  <span className="h-2 w-2 rounded-full bg-[#0D9488]" />
                                  Positive
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-[#B45309] dark:text-[#FCD34D]">
                                  <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                                  Neutral
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-[#BE123C] dark:text-[#FDA4AF]">
                                  <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
                                  Negative
                                </span>
                              </div>
                            </div>

                            <div className="h-56 w-full">
                              {chartsInView ? (
                                <Suspense
                                  fallback={
                                    <div className="h-full w-full rounded-xl bp-skeleton" />
                                  }
                                >
                                  <ShowcaseTrendChart
                                    data={trendData}
                                    gridStroke={gridStroke}
                                    axisColor={axisColor}
                                    tooltipStyle={tooltipStyle}
                                    animate={!shouldReduceMotion}
                                  />
                                </Suspense>
                              ) : (
                                <div className="h-full w-full rounded-xl bp-skeleton" />
                              )}
                            </div>
                          </div>

                          {/* Feed Preview */}
                          <div className="lg:col-span-5 rounded-2xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-4 sm:p-5 space-y-3.5">
                            <div className="flex items-center justify-between">
                              <span className="font-display text-sm font-bold text-[#101321] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                                <MessageSquare className="h-4 w-4 text-[#635BFF] dark:text-[#818CF8]" />
                                {hasRealPublicData ? 'Recent Public Excerpts' : 'Example Signal Stream'}
                              </span>
                              <span className="text-[11px] font-medium text-[#64748B] dark:text-[#AAB4C8]">
                                {hasRealPublicData ? 'Sanitized' : 'Illustrative'}
                              </span>
                            </div>

                            <div className="space-y-2.5">
                              {recentFeed.map((item) => (
                                <div
                                  key={item.id}
                                  className="rounded-xl bg-[#FFFFFF] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#101321] dark:text-[#F8FAFC] truncate">
                                      {item.authorLabel}
                                    </span>
                                    <Badge variant={item.sentiment} size="sm">
                                      {item.sentiment}
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] line-clamp-2 leading-relaxed">
                                    &ldquo;{item.excerpt}&rdquo;
                                  </p>
                                  <div className="flex items-center justify-between text-[10px] font-semibold text-[#64748B] dark:text-[#AAB4C8]">
                                    <span className="text-[#635BFF] dark:text-[#818CF8]">
                                      {item.themeTag}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="h-2.5 w-2.5" />
                                      {item.channel}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {activeView === 'channels' && (
                      <motion.div
                        key="view-channels"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
                      >
                        <div className="lg:col-span-7 rounded-2xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-4 sm:p-5 space-y-3">
                          <div>
                            <h3 className="font-display text-sm font-bold text-[#101321] dark:text-[#F8FAFC]">
                              Channel Sentiment Mix
                            </h3>
                            <p className="text-xs text-[#64748B] dark:text-[#AAB4C8]">
                              {hasRealPublicData
                                ? 'Breakdown across monitored public sources'
                                : 'Illustrative channel composition across supported ingestion pipelines'}
                            </p>
                          </div>
                          <div className="h-60 w-full">
                            {chartsInView ? (
                              <Suspense
                                fallback={<div className="h-full w-full rounded-xl bp-skeleton" />}
                              >
                                <ShowcaseChannelChart
                                  data={channelData}
                                  gridStroke={gridStroke}
                                  axisColor={axisColor}
                                  tooltipStyle={tooltipStyle}
                                  animate={!shouldReduceMotion}
                                />
                              </Suspense>
                            ) : (
                              <div className="h-full w-full rounded-xl bp-skeleton" />
                            )}
                          </div>
                        </div>

                        <div className="lg:col-span-5 rounded-2xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-4 sm:p-5 space-y-3">
                          <h3 className="font-display text-sm font-bold text-[#101321] dark:text-[#F8FAFC]">
                            Source Integration Transparency
                          </h3>
                          <div className="space-y-2.5 text-xs">
                            {[
                              {
                                name: 'Google News RSS & Brand Feeds',
                                status: 'Active by default',
                                note: 'Public headline discovery with source attribution.',
                              },
                              {
                                name: 'Google Places & CSV Review Import',
                                status: 'Key / CSV Ready',
                                note: 'Business ratings, sample reviews & bulk CSV feedback analysis.',
                              },
                              {
                                name: 'NewsAPI, YouTube, Reddit & n8n',
                                status: 'Configurable API',
                                note: 'Activated when server credentials or webhook URLs are configured.',
                              },
                            ].map((src) => (
                              <div
                                key={src.name}
                                className="rounded-xl bg-[#FFFFFF] dark:bg-[#101626] border border-[#E2E8F0] dark:border-[#293044] p-3 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#101321] dark:text-[#F8FAFC]">
                                    {src.name}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC]">
                                    {src.status}
                                  </span>
                                </div>
                                <p className="text-[#64748B] dark:text-[#AAB4C8]">{src.note}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {activeView === 'risks' && (
                      <motion.div
                        key="view-risks"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                        className="grid grid-cols-1 md:grid-cols-2 gap-5"
                      >
                        <div className="rounded-2xl bg-[#FFE4E6]/45 dark:bg-[#E11D48]/10 border border-[#FECDD3] dark:border-[#E11D48]/30 p-5 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2 text-xs font-bold text-[#BE123C] dark:text-[#FDA4AF]">
                              <ShieldAlert className="h-4 w-4" />
                              Early Risk Cluster Detection (Example)
                            </span>
                            <Badge variant="negative" size="sm">
                              Priority Triage
                            </Badge>
                          </div>
                          <p className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                            Elevated negative velocity detected in delivery notifications
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                            BrandPulse groups recurring negative signals into structured issues so
                            teams can review root causes and propose follow-up tasks with confirmation.
                          </p>
                          <div className="pt-2 flex items-center gap-2 text-xs font-semibold text-[#101321] dark:text-[#F8FAFC]">
                            <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
                            <span>Human approval required before creating tasks or sending replies</span>
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#F8F9FC] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-5 space-y-3">
                          <div className="flex items-center gap-2 text-xs font-bold text-[#635BFF] dark:text-[#A5B4FC]">
                            <Sparkles className="h-4 w-4" />
                            <span>AI Action Center &amp; Executive Briefs</span>
                          </div>
                          <p className="font-display text-base font-bold text-[#101321] dark:text-[#F8FAFC]">
                            From risk alert to executive summary
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                            Draft tone-aligned responses in the Reply Composer and export clean PDF or
                            CSV executive reports directly from your workspace.
                          </p>
                          <div className="pt-2 flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-[#AAB4C8]">
                            <FileText className="h-4 w-4 text-[#635BFF] dark:text-[#818CF8]" />
                            <span>Supports PDF &amp; CSV exports scoped to active filters</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};
