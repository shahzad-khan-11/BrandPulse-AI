import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ShowcaseTrendPoint {
  label: string;
  positive: number;
  neutral: number;
  negative: number;
}

export interface ShowcaseChannelPoint {
  channel: string;
  positive: number;
  neutral: number;
  negative: number;
}

interface TrendChartProps {
  data: ShowcaseTrendPoint[];
  gridStroke: string;
  axisColor: string;
  tooltipStyle: React.CSSProperties;
  animate: boolean;
}

export const ShowcaseTrendChart: React.FC<TrendChartProps> = ({
  data,
  gridStroke,
  axisColor,
  tooltipStyle,
  animate,
}) => (
  <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
      <defs>
        <linearGradient id="showcasePos" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#0D9488" stopOpacity={0.28} />
          <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="showcaseNeg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#E11D48" stopOpacity={0.22} />
          <stop offset="95%" stopColor="#E11D48" stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
      <XAxis
        dataKey="label"
        stroke={axisColor}
        fontSize={11}
        tickLine={false}
        axisLine={false}
      />
      <YAxis
        stroke={axisColor}
        fontSize={11}
        tickLine={false}
        axisLine={false}
      />
      <Tooltip contentStyle={tooltipStyle} />
      <Area
        type="monotone"
        dataKey="positive"
        name="Positive"
        stroke="#0D9488"
        strokeWidth={2.2}
        fill="url(#showcasePos)"
        isAnimationActive={animate}
      />
      <Area
        type="monotone"
        dataKey="neutral"
        name="Neutral"
        stroke="#D97706"
        strokeWidth={1.8}
        fill="transparent"
        isAnimationActive={animate}
      />
      <Area
        type="monotone"
        dataKey="negative"
        name="Negative"
        stroke="#E11D48"
        strokeWidth={2}
        fill="url(#showcaseNeg)"
        isAnimationActive={animate}
      />
    </AreaChart>
  </ResponsiveContainer>
);

interface ChannelChartProps {
  data: ShowcaseChannelPoint[];
  gridStroke: string;
  axisColor: string;
  tooltipStyle: React.CSSProperties;
  animate: boolean;
}

export const ShowcaseChannelChart: React.FC<ChannelChartProps> = ({
  data,
  gridStroke,
  axisColor,
  tooltipStyle,
  animate,
}) => (
  <ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
      <XAxis
        dataKey="channel"
        stroke={axisColor}
        fontSize={11}
        tickLine={false}
        axisLine={false}
      />
      <YAxis
        stroke={axisColor}
        fontSize={11}
        tickLine={false}
        axisLine={false}
      />
      <Tooltip contentStyle={tooltipStyle} />
      <Bar
        dataKey="positive"
        name="Positive"
        fill="#0D9488"
        radius={[4, 4, 0, 0]}
        isAnimationActive={animate}
      />
      <Bar
        dataKey="neutral"
        name="Neutral"
        fill="#D97706"
        radius={[4, 4, 0, 0]}
        isAnimationActive={animate}
      />
      <Bar
        dataKey="negative"
        name="Negative"
        fill="#E11D48"
        radius={[4, 4, 0, 0]}
        isAnimationActive={animate}
      />
    </BarChart>
  </ResponsiveContainer>
);
