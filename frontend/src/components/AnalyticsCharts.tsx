import React from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { COLORS, CHART_PALETTE } from '../lib/tokens';
import { useTheme } from '../context/ThemeContext';

const formatShortChartDate = (raw: unknown): string => {
  const s = String(raw || '');
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatFullChartDate = (raw: unknown): string => {
  const s = String(raw || '');
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};

const useChartThemeStyles = () => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  return {
    axisColor: isDark ? '#94A3B8' : COLORS.textSecondary,
    gridColor: isDark ? '#2A3449' : COLORS.border,
    tooltipStyle: {
      ...CHART_PALETTE.tooltip,
      backgroundColor: isDark ? '#151C30' : '#FFFFFF',
      borderColor: isDark ? '#2A3449' : '#E2E8F0',
      color: isDark ? '#F8FAFC' : '#111827',
    } as React.CSSProperties,
  };
};

export interface TimelineData {
  date: string;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
}

interface AnalyticsChartsProps {
  data: TimelineData[];
}

const TOOLTIP_STYLE: React.CSSProperties = CHART_PALETTE.tooltip;
const AXIS_COLOR = COLORS.textSecondary;
const GRID_COLOR = COLORS.border;

const SOURCE_LABELS: Record<string, string> = {
  google_reviews: 'Google Reviews',
  local_news: 'Local News',
  regional_news: 'Regional News',
  regional_blogs: 'Blogs',
  rss: 'RSS Feeds',
  news: 'News',
  twitter: 'X / Twitter',
  x: 'X / Twitter',
  reddit: 'Reddit',
  youtube: 'YouTube',
  web: 'Web',
  custom: 'Direct',
};

const formatSourceLabel = (raw: string): string => {
  const key = raw.trim().toLowerCase().replace(/\s+/g, '_');
  if (SOURCE_LABELS[key]) return SOURCE_LABELS[key];
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

/**
 * Sentiment Trend AreaChart using the BrandPulse AI Phase 01 palette.
 */
export const SentimentAreaChart: React.FC<AnalyticsChartsProps> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();
  const { axisColor, gridColor, tooltipStyle } = useChartThemeStyles();

  return (
    <div className="h-72 w-full pt-1">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 14, left: -14, bottom: 4 }}>
          <defs>
            <linearGradient id="colorPositivePhase3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS.positive} stopOpacity={0.22} />
              <stop offset="95%" stopColor={COLORS.positive} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorNegativePhase3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS.negative} stopOpacity={0.18} />
              <stop offset="95%" stopColor={COLORS.negative} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorNeutralPhase3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS.neutral} stopOpacity={0.18} />
              <stop offset="95%" stopColor={COLORS.neutral} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
          <XAxis
            dataKey="date"
            stroke={axisColor}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={22}
            tickFormatter={formatShortChartDate}
            dy={6}
          />
          <YAxis
            stroke={axisColor}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            dx={-4}
            allowDecimals={false}
          />
          <ChartTooltip contentStyle={tooltipStyle} labelFormatter={formatFullChartDate} />
          <Area
            type="monotone"
            dataKey="positive"
            stroke={COLORS.positive}
            strokeWidth={2.25}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            fillOpacity={1}
            fill="url(#colorPositivePhase3)"
            name="Positive"
            isAnimationActive={!shouldReduceMotion}
          />
          <Area
            type="monotone"
            dataKey="neutral"
            stroke={COLORS.neutral}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            fillOpacity={1}
            fill="url(#colorNeutralPhase3)"
            name="Neutral"
            isAnimationActive={!shouldReduceMotion}
          />
          <Area
            type="monotone"
            dataKey="negative"
            stroke={COLORS.negative}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            fillOpacity={1}
            fill="url(#colorNegativePhase3)"
            name="Negative"
            isAnimationActive={!shouldReduceMotion}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

interface SentimentDistributionProps {
  positive: number;
  neutral: number;
  negative: number;
}

/**
 * Positive / Neutral / Negative donut distribution chart.
 */
export const SentimentDistributionChart: React.FC<SentimentDistributionProps> = ({
  positive,
  neutral,
  negative,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const total = positive + neutral + negative;

  const slices = [
    { name: 'Positive', value: positive, color: COLORS.positive, textColor: COLORS.positiveText },
    { name: 'Neutral', value: neutral, color: COLORS.neutral, textColor: COLORS.neutralText },
    { name: 'Negative', value: negative, color: COLORS.negative, textColor: COLORS.negativeText },
  ];

  const positiveShare = total > 0 ? Math.round((positive / total) * 100) : 0;

  return (
    <div className="h-72 w-full flex flex-col justify-between">
      <div className="h-52 w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={4}
              stroke="none"
              isAnimationActive={!shouldReduceMotion}
            >
              {slices.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold text-[#111827] font-display tabular-nums">
            {positiveShare}%
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
            Positive
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {slices.map((s) => (
          <div
            key={s.name}
            className="rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] py-2 px-2"
          >
            <span className="text-[10px] font-bold uppercase text-[#64748B] block">{s.name}</span>
            <span className="font-extrabold text-sm tabular-nums" style={{ color: s.textColor }}>
              {s.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Positive vs Negative Sentiment Bar Chart across monitored time buckets.
 */
export const PositiveNegativeBarChart: React.FC<AnalyticsChartsProps> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();
  const { axisColor, gridColor, tooltipStyle } = useChartThemeStyles();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -14, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
          <XAxis
            dataKey="date"
            stroke={axisColor}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={20}
            tickFormatter={formatShortChartDate}
          />
          <YAxis
            stroke={axisColor}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <ChartTooltip contentStyle={tooltipStyle} labelFormatter={formatFullChartDate} />
          <Bar
            dataKey="positive"
            name="Positive"
            fill={COLORS.positive}
            radius={[5, 5, 0, 0]}
            isAnimationActive={!shouldReduceMotion}
          />
          <Bar
            dataKey="negative"
            name="Negative"
            fill={COLORS.negative}
            radius={[5, 5, 0, 0]}
            isAnimationActive={!shouldReduceMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

/**
 * Daily Mention Volume bar chart in primary indigo.
 */
export const MentionVolumeBarChart: React.FC<AnalyticsChartsProps> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();
  const { axisColor, gridColor, tooltipStyle } = useChartThemeStyles();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -14, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
          <XAxis
            dataKey="date"
            stroke={axisColor}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={20}
            tickFormatter={formatShortChartDate}
          />
          <YAxis
            stroke={axisColor}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <ChartTooltip contentStyle={tooltipStyle} labelFormatter={formatFullChartDate} />
          <Bar
            dataKey="total"
            name="Total Mentions"
            fill={COLORS.primaryIndigo}
            radius={[6, 6, 0, 0]}
            isAnimationActive={!shouldReduceMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export interface PlatformVolumePoint {
  platform: string;
  count: number;
}

/**
 * Source distribution bar chart with readable labels and zero clipping.
 */
export const PlatformPerformanceChart: React.FC<{ data: PlatformVolumePoint[] }> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();
  const formattedData = data.map((d) => ({
    ...d,
    displayPlatform: formatSourceLabel(d.platform),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={formattedData}
          layout="vertical"
          margin={{ top: 6, right: 36, left: 6, bottom: 4 }}
          barCategoryGap="24%"
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID_COLOR} />
          <XAxis
            type="number"
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="displayPlatform"
            stroke={AXIS_COLOR}
            tickLine={false}
            axisLine={false}
            width={116}
            interval={0}
            tick={<TruncatedCategoryTick maxChars={15} />}
          />
          <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="count"
            name="Mentions"
            fill={COLORS.primaryIndigo}
            radius={[0, 6, 6, 0]}
            barSize={18}
            background={{ fill: '#F1F5F9', radius: 6 }}
            isAnimationActive={!shouldReduceMotion}
          >
            <LabelList
              dataKey="count"
              position="right"
              style={{ fill: COLORS.textPrimary, fontSize: 11, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export interface BrandComparisonPoint {
  name: string;
  healthScore: number;
  mentions: number;
}

interface CategoryTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  maxChars?: number;
}

const truncateAxisLabel = (value: string, maxChars: number): string => {
  const clean = value.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
};

const TruncatedCategoryTick: React.FC<CategoryTickProps> = ({
  x = 0,
  y = 0,
  payload,
  maxChars = 18,
}) => {
  const raw = String(payload?.value ?? '').trim();
  const display = truncateAxisLabel(raw, maxChars);

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={-8}
        y={0}
        textAnchor="end"
        dominantBaseline="central"
        fill="#475569"
        fontSize={11.5}
        fontWeight={500}
      >
        <title>{raw}</title>
        {display}
      </text>
    </g>
  );
};

interface CustomTooltipPayloadItem<T> {
  payload?: T;
}

const BrandComparisonTooltip: React.FC<{
  active?: boolean;
  payload?: Array<CustomTooltipPayloadItem<BrandComparisonPoint>>;
}> = ({ active, payload }) => {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const item = payload[0].payload;
  const score = Math.max(0, Math.min(100, Math.round(Number(item.healthScore) || 0)));
  const mentions = Number(item.mentions) || 0;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-sm px-3.5 py-2.5 shadow-lg text-xs">
      <p className="font-semibold text-[#111827] mb-1.5 max-w-[220px] break-words">
        {item.name}
      </p>
      <div className="flex items-center justify-between gap-4 text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#635BFF]" />
          Health Score
        </span>
        <span className="font-semibold text-[#111827] tabular-nums">{score}%</span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[#64748B] mt-1">
        <span>Analyzed Mentions</span>
        <span className="font-medium text-[#334155] tabular-nums">
          {mentions.toLocaleString()}
        </span>
      </div>
    </div>
  );
};

const TopTopicsTooltip: React.FC<{
  active?: boolean;
  payload?: Array<CustomTooltipPayloadItem<TopicVolumePoint>>;
}> = ({ active, payload }) => {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const item = payload[0].payload;
  const mentions = Number(item.mentions) || 0;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-sm px-3.5 py-2.5 shadow-lg text-xs">
      <p className="font-semibold text-[#111827] mb-1.5 max-w-[240px] break-words">
        {item.topic}
      </p>
      <div className="flex items-center justify-between gap-4 text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#0D9488]" />
          Mention Count
        </span>
        <span className="font-semibold text-[#111827] tabular-nums">
          {mentions.toLocaleString()}
        </span>
      </div>
    </div>
  );
};

/**
 * Multi-brand health comparison chart (filters out brands without mention data).
 */
export const BrandComparisonChart: React.FC<{ data: BrandComparisonPoint[] }> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();
  const normalizedData = data
    .filter((item) => (Number(item.mentions) || 0) > 0)
    .map((item) => ({
      ...item,
      healthScore: Math.max(0, Math.min(100, Math.round(Number(item.healthScore) || 0))),
    }));
  const chartHeight = Math.max(190, normalizedData.length * 46 + 44);

  return (
    <div className="w-full overflow-hidden" style={{ height: chartHeight }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={normalizedData}
          layout="vertical"
          margin={{ top: 8, right: 48, left: 4, bottom: 8 }}
          barCategoryGap="26%"
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID_COLOR} />
          <XAxis
            type="number"
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val) => `${val}%`}
          />
          <YAxis
            type="category"
            dataKey="name"
            stroke={AXIS_COLOR}
            tickLine={false}
            axisLine={false}
            width={132}
            interval={0}
            tick={<TruncatedCategoryTick maxChars={17} />}
          />
          <ChartTooltip
            cursor={{ fill: 'rgba(99, 91, 255, 0.05)' }}
            content={<BrandComparisonTooltip />}
          />
          <Bar
            dataKey="healthScore"
            name="Health Score (%)"
            fill={COLORS.primaryIndigo}
            radius={[0, 8, 8, 0]}
            barSize={20}
            background={{ fill: COLORS.lavender, radius: 8 }}
            isAnimationActive={!shouldReduceMotion}
          >
            <LabelList
              dataKey="healthScore"
              position="right"
              formatter={(value) => `${Number(value) || 0}%`}
              style={{ fill: COLORS.textPrimary, fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export interface TopicVolumePoint {
  topic: string;
  mentions: number;
}

/**
 * Top topics horizontal bar visualization with concise labels.
 */
export const TopTopicsChart: React.FC<{ data: TopicVolumePoint[] }> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();
  const chartHeight = Math.max(200, data.length * 44 + 44);

  return (
    <div className="w-full overflow-hidden" style={{ height: chartHeight }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 42, left: 4, bottom: 8 }}
          barCategoryGap="24%"
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID_COLOR} />
          <XAxis
            type="number"
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            domain={[0, 'dataMax']}
          />
          <YAxis
            type="category"
            dataKey="topic"
            stroke={AXIS_COLOR}
            tickLine={false}
            axisLine={false}
            width={142}
            interval={0}
            tick={<TruncatedCategoryTick maxChars={19} />}
          />
          <ChartTooltip
            cursor={{ fill: 'rgba(13, 148, 136, 0.05)' }}
            content={<TopTopicsTooltip />}
          />
          <Bar
            dataKey="mentions"
            name="Mentions"
            fill={COLORS.positive}
            radius={[0, 8, 8, 0]}
            barSize={18}
            background={{ fill: '#CCFBF1', radius: 8 }}
            isAnimationActive={!shouldReduceMotion}
          >
            <LabelList
              dataKey="mentions"
              position="right"
              style={{ fill: COLORS.textPrimary, fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
