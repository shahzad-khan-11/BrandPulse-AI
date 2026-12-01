import React from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, ChartCard, ScrollReveal } from '../ui';
import {
  COMPETITOR_COMPARISON_DATA,
  COMPETITOR_HEALTH_TRENDS,
} from '../../data/homepagePreviewData';
import type { PublicStatsData } from '../../hooks/usePublicStats';

const BRAND_COLORS = ['#6D4AFF', '#4785F5', '#14B8A6', '#8B5CF6'];

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E8EAF2',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#171A2B',
  boxShadow: '0 8px 24px rgba(23, 26, 43, 0.08)',
};

export interface CompetitorSectionProps {
  stats?: PublicStatsData | null;
}

/**
 * Light SaaS Competitor & Multi-Brand Benchmarking section.
 */
export const CompetitorSection: React.FC<CompetitorSectionProps> = ({ stats }) => {
  const shouldReduceMotion = useReducedMotion();
  const hasRealComparison = Boolean(stats?.hasData && (stats.topBrands?.length ?? 0) >= 2);

  const comparisonRows = hasRealComparison
    ? (stats?.topBrands || []).map((b, idx) => ({
        brand: b.name,
        share: b.sharePct,
        mentions: b.mentions,
        healthScore: b.healthScore,
        positivePct: b.positivePct,
        neutralPct: b.neutralPct,
        negativePct: b.negativePct,
        color: BRAND_COLORS[idx % BRAND_COLORS.length],
      }))
    : COMPETITOR_COMPARISON_DATA;

  return (
    <section className="py-20 sm:py-24 bg-[#FFFFFF] border-b border-[#E8EAF2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-3 max-w-2xl">
            <Badge variant="purple" className="px-3 py-1">
              Competitor Intelligence
            </Badge>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#171A2B]">
              Understand Your Position in the Market.
            </h2>
            <p className="text-sm sm:text-base text-[#687087] leading-relaxed">
              Benchmark brands across share of voice, customer sentiment balance, and reputation
              health trajectory.
            </p>
          </div>
          <span className="self-start md:self-auto px-3 py-1.5 rounded-full bg-[#F8F9FC] border border-[#E8EAF2] text-2xs font-bold text-[#687087] shrink-0">
            {hasRealComparison ? 'Public Multi-Brand Aggregate' : 'Sample Multi-Brand Comparison'}
          </span>
        </ScrollReveal>

        {/* Mention Volume & Sentiment Comparison Strip */}
        <ScrollReveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {comparisonRows.slice(0, 3).map((brand) => (
              <div
                key={brand.brand}
                className="rounded-2xl bg-[#F8F9FC] border border-[#E8EAF2] hover:border-[#D5CCF8] transition-colors p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#171A2B]">
                      {brand.brand}
                    </h3>
                    <p className="text-xs text-[#687087] tabular-nums mt-0.5">
                      {brand.mentions.toLocaleString()}{' '}
                      {hasRealComparison ? 'public mentions' : 'sample mentions'}
                    </p>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full text-xs font-bold text-[#171A2B] bg-[#FFFFFF]"
                    style={{ border: `1px solid ${brand.color}` }}
                  >
                    {brand.healthScore}% Health
                  </span>
                </div>

                {/* Stacked Sentiment Comparison Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-2xs font-bold">
                    <span className="text-[#16A36A]">{brand.positivePct}% Pos</span>
                    <span className="text-[#C87D0A]">{brand.neutralPct}% Neu</span>
                    <span className="text-[#EF476F]">{brand.negativePct}% Neg</span>
                  </div>
                  <div className="h-2 w-full rounded-full overflow-hidden flex bg-[#E8EAF2]">
                    <div
                      className="h-full bg-[#16A36A]"
                      style={{ width: `${brand.positivePct}%` }}
                    />
                    <div
                      className="h-full bg-[#F4A62A]"
                      style={{ width: `${brand.neutralPct}%` }}
                    />
                    <div
                      className="h-full bg-[#EF476F]"
                      style={{ width: `${brand.negativePct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollReveal>

        {/* Charts Row: Share of Voice + Brand Health Trends */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ScrollReveal>
            <ChartCard
              title="Share of Voice & Mention Volume"
              subtitle={
                hasRealComparison
                  ? 'Aggregated percentage share across public tracked brands'
                  : 'Sample percentage share across tracked market conversations'
              }
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonRows}
                    layout="vertical"
                    margin={{ top: 8, right: 20, left: 20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="#E8EAF2"
                    />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      stroke="#687087"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      unit="%"
                    />
                    <YAxis
                      type="category"
                      dataKey="brand"
                      stroke="#171A2B"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      width={110}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar
                      dataKey="share"
                      name="Share of Voice (%)"
                      radius={[0, 6, 6, 0]}
                      barSize={24}
                      isAnimationActive={!shouldReduceMotion}
                    >
                      {comparisonRows.map((entry) => (
                        <Cell key={entry.brand} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </ScrollReveal>

          <ScrollReveal delay={0.08}>
            {hasRealComparison && stats?.hasSufficientTrendHistory ? (
              <ChartCard
                title="Public Brand Health Trajectory"
                subtitle={`Composite Brand Health Score across public brands (${stats.dateRange.days}d)`}
                legend={[{ label: 'Composite Health Score', color: '#6D4AFF' }]}
              >
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={stats.sentimentTrends}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF2" />
                      <XAxis
                        dataKey="label"
                        stroke="#687087"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        stroke="#687087"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Line
                        type="monotone"
                        dataKey="healthScore"
                        name="Health Score"
                        stroke="#6D4AFF"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        isAnimationActive={!shouldReduceMotion}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            ) : (
              <ChartCard
                title="Brand Health Trends"
                subtitle="Six-week sample Brand Health Score comparison"
                legend={[
                  { label: 'Your Brand', color: '#6D4AFF' },
                  { label: 'Apex Retail', color: '#4785F5' },
                  { label: 'Nova Commerce', color: '#14B8A6' },
                ]}
              >
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={COMPETITOR_HEALTH_TRENDS}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF2" />
                      <XAxis
                        dataKey="week"
                        stroke="#687087"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        domain={[55, 95]}
                        stroke="#687087"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Line
                        type="monotone"
                        dataKey="yourBrand"
                        name="Your Brand"
                        stroke="#6D4AFF"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        isAnimationActive={!shouldReduceMotion}
                      />
                      <Line
                        type="monotone"
                        dataKey="competitorA"
                        name="Apex Retail"
                        stroke="#4785F5"
                        strokeWidth={2}
                        dot={{ r: 2.5 }}
                        isAnimationActive={!shouldReduceMotion}
                      />
                      <Line
                        type="monotone"
                        dataKey="competitorB"
                        name="Nova Commerce"
                        stroke="#14B8A6"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 2.5 }}
                        isAnimationActive={!shouldReduceMotion}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            )}
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
};
