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
} from 'recharts';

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

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E8EAF2',
  borderRadius: '12px',
  fontSize: '12px',
  boxShadow: '0 10px 24px -8px rgba(23, 26, 43, 0.12)',
  color: '#171A2B',
};

const AXIS_COLOR = '#687087';
const GRID_COLOR = '#E8EAF2';

/**
 * Sentiment Trend AreaChart using the BrandPulse AI light analytics palette.
 */
export const SentimentAreaChart: React.FC<AnalyticsChartsProps> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="h-72 w-full pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="colorPositiveLight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#16A36A" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#16A36A" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorNegativeLight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#EF476F" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#EF476F" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorNeutralLight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F4A62A" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#F4A62A" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID_COLOR} />
          <XAxis
            dataKey="date"
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            dy={8}
          />
          <YAxis
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            dx={-6}
            allowDecimals={false}
          />
          <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          <Area
            type="monotone"
            dataKey="positive"
            stroke="#16A36A"
            strokeWidth={2.25}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            fillOpacity={1}
            fill="url(#colorPositiveLight)"
            name="Positive"
            isAnimationActive={!shouldReduceMotion}
          />
          <Area
            type="monotone"
            dataKey="neutral"
            stroke="#F4A62A"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            fillOpacity={1}
            fill="url(#colorNeutralLight)"
            name="Neutral"
            isAnimationActive={!shouldReduceMotion}
          />
          <Area
            type="monotone"
            dataKey="negative"
            stroke="#EF476F"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            fillOpacity={1}
            fill="url(#colorNegativeLight)"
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
    { name: 'Positive', value: positive, color: '#16A36A' },
    { name: 'Neutral', value: neutral, color: '#F4A62A' },
    { name: 'Negative', value: negative, color: '#EF476F' },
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
          <span className="text-2xl font-extrabold text-[#171A2B] tabular-nums">
            {positiveShare}%
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#16A36A]">
            Positive
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {slices.map((s) => (
          <div
            key={s.name}
            className="rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] py-2 px-2"
          >
            <span className="text-[10px] font-bold uppercase text-[#687087] block">{s.name}</span>
            <span className="font-extrabold text-sm tabular-nums" style={{ color: s.color }}>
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

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID_COLOR} />
          <XAxis
            dataKey="date"
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="positive"
            name="Positive"
            fill="#16A36A"
            radius={[5, 5, 0, 0]}
            isAnimationActive={!shouldReduceMotion}
          />
          <Bar
            dataKey="negative"
            name="Negative"
            fill="#EF476F"
            radius={[5, 5, 0, 0]}
            isAnimationActive={!shouldReduceMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

/**
 * Daily Mention Volume bar chart in primary purple.
 */
export const MentionVolumeBarChart: React.FC<AnalyticsChartsProps> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID_COLOR} />
          <XAxis
            dataKey="date"
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="total"
            name="Total Mentions"
            fill="#6D4AFF"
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
 * Source platform breakdown bar chart driven by live metrics.sourceBreakdown.
 */
export const PlatformPerformanceChart: React.FC<{ data: PlatformVolumePoint[] }> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID_COLOR} />
          <XAxis
            dataKey="platform"
            stroke={AXIS_COLOR}
            fontSize={10}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="count"
            name="Mentions"
            fill="#4785F5"
            radius={[6, 6, 0, 0]}
            isAnimationActive={!shouldReduceMotion}
          />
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

/**
 * Multi-brand health / volume comparison chart.
 */
export const BrandComparisonChart: React.FC<{ data: BrandComparisonPoint[] }> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 6, right: 20, left: 12, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID_COLOR} />
          <XAxis
            type="number"
            domain={[0, 100]}
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            unit="%"
          />
          <YAxis
            type="category"
            dataKey="name"
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={100}
          />
          <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="healthScore"
            name="Health Score (%)"
            fill="#8B5CF6"
            radius={[0, 6, 6, 0]}
            barSize={22}
            isAnimationActive={!shouldReduceMotion}
          />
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
 * Top topics / emerging keywords horizontal bar visualization.
 */
export const TopTopicsChart: React.FC<{ data: TopicVolumePoint[] }> = ({ data }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 6, right: 20, left: 12, bottom: 0 }}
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
            dataKey="topic"
            stroke={AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={120}
          />
          <ChartTooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="mentions"
            name="Topic Signals"
            fill="#14B8A6"
            radius={[0, 6, 6, 0]}
            barSize={20}
            isAnimationActive={!shouldReduceMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
