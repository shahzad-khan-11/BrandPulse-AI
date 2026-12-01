import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Calendar,
  Clock,
  MapPin,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  AnimatedCounter,
  Badge,
  ChartCard,
  ScrollReveal,
  SkeletonCard,
  SkeletonChart,
} from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';
import {
  COMPETITOR_COMPARISON_DATA,
  CUSTOMER_FEEDBACK_TOPICS,
  HERO_PREVIEW_METRICS,
  HERO_SENTIMENT_TREND,
  PLATFORM_PERFORMANCE_DATA,
  SHOWCASE_RECENT_MENTIONS,
} from '../../data/homepagePreviewData';
import type { PublicStatsData } from '../../hooks/usePublicStats';

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E8EAF2',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#171A2B',
  boxShadow: '0 8px 24px rgba(23, 26, 43, 0.08)',
};

const BRAND_DONUT_COLORS = ['#6D4AFF', '#4785F5', '#14B8A6', '#8B5CF6'];

export interface AnalyticsPreviewSectionProps {
  stats: PublicStatsData | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdated: string | null;
  onRefresh: () => void;
}

const formatTimestamp = (iso: string | null): string => {
  if (!iso) return 'Syncing';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently updated';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const formatDateWindow = (from: string | null, to: string | null, days = 30): string => {
  if (!from || !to) return `Past ${days} days window`;
  const start = new Date(from);
  const end = new Date(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `Past ${days} days window`;
  }
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
};

/**
 * Light SaaS interactive analytics workspace connected to GET /api/public/stats,
 * falling back cleanly to clearly labeled sample datasets when no public records exist.
 */
export const AnalyticsPreviewSection: React.FC<AnalyticsPreviewSectionProps> = ({
  stats,
  loading,
  refreshing,
  error,
  lastUpdated,
  onRefresh,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const hasData = Boolean(stats?.hasData);
  const healthScore = hasData
    ? stats!.sentimentDistribution.brandHealthScore
    : HERO_PREVIEW_METRICS.brandHealthScore;
  const offset = circumference - (circumference * healthScore) / 100;

  const positiveMentions = hasData
    ? stats!.positiveMentions
    : HERO_PREVIEW_METRICS.positiveMentions;
  const neutralMentions = hasData
    ? stats!.neutralMentions
    : HERO_PREVIEW_METRICS.neutralMentions;
  const negativeMentions = hasData
    ? stats!.negativeMentions
    : HERO_PREVIEW_METRICS.negativeMentions;
  const totalMentions = hasData ? stats!.totalMentions : HERO_PREVIEW_METRICS.totalMentions;
  const positivePct = hasData
    ? stats!.sentimentDistribution.positivePct
    : HERO_PREVIEW_METRICS.positiveRate;
  const neutralPct = hasData
    ? stats!.sentimentDistribution.neutralPct
    : HERO_PREVIEW_METRICS.neutralRate;
  const negativePct = hasData
    ? stats!.sentimentDistribution.negativePct
    : HERO_PREVIEW_METRICS.negativeRate;

  const trendSeries =
    hasData && stats!.hasSufficientTrendHistory
      ? stats!.sentimentTrends
      : HERO_SENTIMENT_TREND.map((t) => ({
          label: t.day,
          positive: t.positive,
          neutral: t.neutral,
          negative: t.negative,
        }));

  const platformSeries =
    hasData && (stats?.platformBreakdown?.length ?? 0) > 0
      ? stats!.platformBreakdown
      : PLATFORM_PERFORMANCE_DATA;

  const topicsList =
    hasData && (stats?.topTopics?.length ?? 0) > 0
      ? stats!.topTopics
      : CUSTOMER_FEEDBACK_TOPICS;

  const mentionsList =
    hasData && (stats?.recentMentions?.length ?? 0) > 0
      ? stats!.recentMentions.slice(0, 6).map((m) => ({
          id: m.key,
          author: m.authorLabel,
          platform: m.platform,
          location: m.location,
          sentiment: m.sentiment,
          content: m.excerpt,
          aiTag: m.tag,
          timeLabel: m.publishedAt ? new Date(m.publishedAt).toLocaleDateString() : 'Recent',
        }))
      : SHOWCASE_RECENT_MENTIONS.map((m) => ({
          id: m.id,
          author: m.author,
          platform: m.platform,
          location: m.location,
          sentiment: m.sentiment,
          content: m.content,
          aiTag: m.aiTag,
          timeLabel: m.timeAgo,
        }));

  const brandShareRows =
    hasData && (stats?.topBrands?.length ?? 0) >= 2
      ? stats!.topBrands.map((b, idx) => ({
          name: b.name,
          sharePct: b.sharePct,
          color: BRAND_DONUT_COLORS[idx % BRAND_DONUT_COLORS.length],
        }))
      : !hasData
      ? COMPETITOR_COMPARISON_DATA.map((c) => ({
          name: c.brand,
          sharePct: c.share,
          color: c.color,
        }))
      : [];

  const sentimentDonutData = [
    { name: 'Positive', value: positiveMentions, pct: positivePct, color: '#16A36A' },
    { name: 'Neutral', value: neutralMentions, pct: neutralPct, color: '#F4A62A' },
    { name: 'Negative', value: negativeMentions, pct: negativePct, color: '#EF476F' },
  ].filter((d) => d.value > 0);

  return (
    <section
      id="analytics-preview"
      className="py-20 sm:py-24 bg-[#F8F9FC] border-b border-[#E8EAF2]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <ScrollReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <Badge variant={hasData ? 'positive' : 'purple'} dot={hasData} pulse={hasData} className="px-3 py-1">
              {hasData ? 'Live Public Aggregate' : 'Sample Data Preview'}
            </Badge>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#171A2B]">
              Real-Time Brand Intelligence Workspace
            </h2>
            <p className="text-sm sm:text-base text-[#687087] leading-relaxed">
              Explore sentiment trends, brand share of voice, platform performance, feedback
              topics, and mention triage inside one unified view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {hasData && stats?.dateRange && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E8EAF2] text-2xs font-semibold text-[#687087]">
                <Calendar className="h-3.5 w-3.5 text-[#6D4AFF]" />
                {formatDateWindow(stats.dateRange.from, stats.dateRange.to, stats.dateRange.days)}
              </span>
            )}
            {lastUpdated && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E8EAF2] text-2xs font-semibold text-[#687087]">
                <Clock className="h-3.5 w-3.5 text-[#4785F5]" />
                Updated {formatTimestamp(lastUpdated)}
              </span>
            )}
            <span className="px-3 py-1.5 rounded-full bg-[#F1EDFF] border border-[#DCD2FF] text-2xs font-semibold text-[#6D4AFF]">
              {hasData ? 'Public Aggregate Telemetry' : 'Sample Data — Not Live Customer Data'}
            </span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading || refreshing}
              aria-label="Refresh public statistics"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFFFFF] hover:bg-[#F1EDFF] border border-[#E8EAF2] hover:border-[#DCD2FF] text-2xs font-bold text-[#171A2B] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#6D4AFF] ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </ScrollReveal>

        {error && (
          <div
            role="status"
            className="rounded-2xl bg-[#FFF0F3] border border-[#FCCCD8] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#EF476F]"
          >
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error} Displaying labeled sample preview metrics instead.
            </span>
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1 rounded-lg bg-[#FFFFFF] border border-[#FCCCD8] text-[#EF476F] font-bold hover:bg-[#FFF0F3] transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <ScrollReveal delay={0.04}>
          <div className="rounded-3xl bg-[#FFFFFF] border border-[#E8EAF2] shadow-[0_12px_40px_-14px_rgba(23,26,43,0.08)] p-5 sm:p-7 space-y-6">
            {loading && !stats ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <SkeletonChart className="lg:col-span-2" />
                  <SkeletonChart />
                </div>
              </div>
            ) : (
              <>
                {/* Top Row: Health Gauge + Sentiment KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-[#F8F9FC] border border-[#E8EAF2] p-5 flex items-center gap-4">
                    <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 104 104">
                        <circle
                          cx="52"
                          cy="52"
                          r={radius}
                          stroke="#E8EAF2"
                          strokeWidth="7"
                          fill="transparent"
                        />
                        <motion.circle
                          cx="52"
                          cy="52"
                          r={radius}
                          stroke={healthScore >= 65 ? '#16A36A' : healthScore >= 40 ? '#F4A62A' : '#EF476F'}
                          strokeWidth="7"
                          fill="transparent"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          initial={{ strokeDashoffset: circumference }}
                          whileInView={{ strokeDashoffset: offset }}
                          viewport={{ once: true, amount: 0.3 }}
                          transition={{ duration: shouldReduceMotion ? 0 : 0.9, ease: EASE_OUT_EXPO }}
                        />
                      </svg>
                      <span className="absolute text-base font-extrabold text-[#171A2B]">
                        <AnimatedCounter value={healthScore} suffix="%" />
                      </span>
                    </div>
                    <div>
                      <p className="text-2xs font-bold uppercase tracking-wider text-[#687087]">
                        Brand Health Score
                      </p>
                      <p className="text-sm font-bold text-[#16A36A] mt-1">
                        {hasData
                          ? `${stats?.monitoredBrandsCount || 0} Monitored Brands`
                          : 'Strong Reputation'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#E8F8F0]/55 border border-[#BBEBD3] p-5 flex flex-col justify-center">
                    <p className="text-2xs font-bold uppercase tracking-wider text-[#687087]">
                      Positive Sentiment
                    </p>
                    <p className="text-3xl font-extrabold text-[#16A36A] mt-1">
                      <AnimatedCounter value={positiveMentions} />
                    </p>
                    <p className="text-2xs text-[#687087] mt-1">
                      {positivePct}% of {totalMentions.toLocaleString()} {hasData ? 'public' : 'sample'} mentions
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#FFF8EB]/70 border border-[#FBE3B4] p-5 flex flex-col justify-center">
                    <p className="text-2xs font-bold uppercase tracking-wider text-[#687087]">
                      Neutral Sentiment
                    </p>
                    <p className="text-3xl font-extrabold text-[#C87D0A] mt-1">
                      <AnimatedCounter value={neutralMentions} />
                    </p>
                    <p className="text-2xs text-[#687087] mt-1">
                      {neutralPct}% informational & reviews
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#FFF0F3]/70 border border-[#FCCCD8] p-5 flex flex-col justify-center">
                    <p className="text-2xs font-bold uppercase tracking-wider text-[#687087]">
                      Negative Sentiment
                    </p>
                    <p className="text-3xl font-extrabold text-[#EF476F] mt-1">
                      <AnimatedCounter value={negativeMentions} />
                    </p>
                    <p className="text-2xs text-[#687087] mt-1">
                      {negativePct}% flagged for attention
                    </p>
                  </div>
                </div>

                {/* Middle Row: Sentiment Trend + Brand / Sentiment Distribution */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <ChartCard
                      title="Sentiment Trend Chart"
                      subtitle={
                        hasData
                          ? `Positive, neutral, and negative volume (${stats?.dateRange.days || 30}d public dataset)`
                          : 'Seven-day positive, neutral, and negative mention volume (Sample Data)'
                      }
                      legend={[
                        { label: 'Positive', color: '#16A36A' },
                        { label: 'Neutral', color: '#F4A62A' },
                        { label: 'Negative', color: '#EF476F' },
                      ]}
                      className="bg-[#F8F9FC]"
                    >
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={trendSeries}
                            margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient id="previewPosLight" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#16A36A" stopOpacity={0.22} />
                                <stop offset="95%" stopColor="#16A36A" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="previewNeuLight" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#F4A62A" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#F4A62A" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="previewNegLight" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#EF476F" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#EF476F" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                              stroke="#E8EAF2"
                            />
                            <XAxis
                              dataKey="label"
                              stroke="#687087"
                              fontSize={11}
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis
                              stroke="#687087"
                              fontSize={11}
                              tickLine={false}
                              axisLine={false}
                            />
                            <Tooltip contentStyle={TOOLTIP_STYLE} />
                            <Area
                              type="monotone"
                              dataKey="positive"
                              name="Positive"
                              stroke="#16A36A"
                              strokeWidth={2.25}
                              fill="url(#previewPosLight)"
                              isAnimationActive={!shouldReduceMotion}
                            />
                            <Area
                              type="monotone"
                              dataKey="neutral"
                              name="Neutral"
                              stroke="#F4A62A"
                              strokeWidth={2}
                              fill="url(#previewNeuLight)"
                              isAnimationActive={!shouldReduceMotion}
                            />
                            <Area
                              type="monotone"
                              dataKey="negative"
                              name="Negative"
                              stroke="#EF476F"
                              strokeWidth={2}
                              fill="url(#previewNegLight)"
                              isAnimationActive={!shouldReduceMotion}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </ChartCard>
                  </div>

                  <ChartCard
                    title={brandShareRows.length > 0 ? 'Share of Voice' : 'Sentiment Distribution'}
                    subtitle={
                      hasData
                        ? 'Distribution across aggregated public records'
                        : 'Sample market conversation share'
                    }
                    className="bg-[#F8F9FC]"
                  >
                    {brandShareRows.length > 0 ? (
                      <>
                        <div className="h-48 w-full relative">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={brandShareRows}
                                dataKey="sharePct"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={76}
                                paddingAngle={4}
                                stroke="none"
                                isAnimationActive={!shouldReduceMotion}
                              >
                                {brandShareRows.map((entry) => (
                                  <Cell key={entry.name} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={TOOLTIP_STYLE} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-xl font-extrabold text-[#171A2B]">
                              {hasData ? stats?.monitoredBrandsCount || 0 : '44%'}
                            </span>
                            <span className="text-[10px] font-bold text-[#6D4AFF]">
                              {hasData ? 'Brands' : 'Your Brand'}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5 pt-1">
                          {brandShareRows.map((item) => (
                            <div
                              key={item.name}
                              className="flex items-center justify-between text-xs text-[#687087]"
                            >
                              <span className="flex items-center gap-2 truncate">
                                <span
                                  className="h-2.5 w-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: item.color }}
                                />
                                <span className="truncate">{item.name}</span>
                              </span>
                              <span className="font-bold text-[#171A2B] tabular-nums">
                                {item.sharePct}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="h-48 w-full relative">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={sentimentDonutData}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={76}
                                paddingAngle={4}
                                stroke="none"
                                isAnimationActive={!shouldReduceMotion}
                              >
                                {sentimentDonutData.map((entry) => (
                                  <Cell key={entry.name} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={TOOLTIP_STYLE} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-xl font-extrabold text-[#171A2B]">
                              {positivePct}%
                            </span>
                            <span className="text-[10px] font-bold text-[#16A36A]">Positive</span>
                          </div>
                        </div>
                        <div className="space-y-1.5 pt-1">
                          {sentimentDonutData.map((item) => (
                            <div
                              key={item.name}
                              className="flex items-center justify-between text-xs text-[#687087]"
                            >
                              <span className="flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: item.color }}
                                />
                                {item.name}
                              </span>
                              <span className="font-bold text-[#171A2B] tabular-nums">
                                {item.value.toLocaleString()} ({item.pct}%)
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </ChartCard>
                </div>

                {/* Bottom Row: Platform Performance + Customer Feedback Topics */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ChartCard
                    title="Platform Performance"
                    subtitle={
                      hasData
                        ? 'Sentiment distribution across monitored public channels'
                        : 'Sample sentiment distribution across monitored sources'
                    }
                    legend={[
                      { label: 'Positive', color: '#16A36A' },
                      { label: 'Neutral', color: '#F4A62A' },
                      { label: 'Negative', color: '#EF476F' },
                    ]}
                    className="bg-[#F8F9FC]"
                  >
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={platformSeries}
                          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#E8EAF2"
                          />
                          <XAxis
                            dataKey="platform"
                            stroke="#687087"
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            stroke="#687087"
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                          />
                          <Tooltip contentStyle={TOOLTIP_STYLE} />
                          <Bar
                            dataKey="positive"
                            name="Positive"
                            fill="#16A36A"
                            radius={[4, 4, 0, 0]}
                            isAnimationActive={!shouldReduceMotion}
                          />
                          <Bar
                            dataKey="neutral"
                            name="Neutral"
                            fill="#F4A62A"
                            radius={[4, 4, 0, 0]}
                            isAnimationActive={!shouldReduceMotion}
                          />
                          <Bar
                            dataKey="negative"
                            name="Negative"
                            fill="#EF476F"
                            radius={[4, 4, 0, 0]}
                            isAnimationActive={!shouldReduceMotion}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </ChartCard>

                  <div className="rounded-2xl p-6 bg-[#F8F9FC] border border-[#E8EAF2] space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-[#171A2B] font-display">
                          Customer Feedback Topics
                        </h3>
                        <p className="text-xs text-[#687087] mt-0.5">
                          {hasData
                            ? 'Top recurring AI-extracted public themes'
                            : 'Top recurring AI-extracted themes (Sample Data)'}
                        </p>
                      </div>
                      <Sparkles className="h-4.5 w-4.5 text-[#6D4AFF]" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {topicsList.map((item) => (
                        <div
                          key={item.topic}
                          className="rounded-xl bg-[#FFFFFF] border border-[#E8EAF2] p-3.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#171A2B] truncate">{item.topic}</p>
                            <p className="text-2xs text-[#687087] mt-0.5 tabular-nums">
                              {item.mentions} mentions
                            </p>
                          </div>
                          <Badge variant={item.sentiment}>{item.sentiment}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Recent Mentions Stream */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#171A2B] flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#6D4AFF]" />
                      {hasData ? 'Recent Public Mention Excerpts' : 'Recent Brand Mentions (Sample Stream)'}
                    </h3>
                    <span className="text-2xs text-[#687087] font-semibold">
                      {hasData ? 'Anonymized & sanitized' : 'Categorized by sentiment & theme'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {mentionsList.map((mention) => (
                      <div
                        key={mention.id}
                        className="rounded-2xl bg-[#F8F9FC] border border-[#E8EAF2] hover:border-[#D5CCF8] transition-colors p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#171A2B] truncate">
                              {mention.author}
                            </span>
                            <Badge variant={mention.sentiment}>{mention.sentiment}</Badge>
                          </div>
                          <p className="text-2xs text-[#687087] font-semibold flex items-center gap-1.5">
                            <span>{mention.platform}</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <MapPin className="h-3 w-3 text-[#6D4AFF] shrink-0" />
                              {mention.location}
                            </span>
                          </p>
                          <p className="text-xs text-[#33384D] leading-relaxed line-clamp-3">
                            "{mention.content}"
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#E8EAF2] text-[10px] font-bold">
                          <span className="text-[#6D4AFF] truncate">{mention.aiTag}</span>
                          <span className="text-[#687087] shrink-0">{mention.timeLabel}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};
