import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import api, { cachedGet } from '../services/api';
import {
  Sparkles,
  RefreshCw,
  TrendingUp,
  MapPin,
  AlertTriangle,
  ListTodo,
  Building2,
  Target,
  BarChart3,
  PieChart as PieChartIcon,
  MessageSquare,
} from 'lucide-react';
import AIIntelligenceHub from '../components/AIIntelligenceHub';
import {
  PlatformPerformanceChart,
  PositiveNegativeBarChart,
  SentimentAreaChart,
  SentimentDistributionChart,
  type PlatformVolumePoint,
  type TimelineData,
} from '../components/AnalyticsCharts';
import {
  Badge,
  Button,
  Card,
  ChartCard,
  EmptyState,
  PageHeader,
  SearchableSelect,
  SkeletonCard,
  SkeletonChart,
  useToast,
} from '../components/ui';

interface Brand {
  _id: string;
  name: string;
}

interface Recommendation {
  _id?: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  suggestedAction: string;
}

interface AIInsightData {
  _id: string;
  brand: string;
  brandHealthScore: number;
  brandHealthSummary: string;
  customerSatisfactionTrend: string;
  positiveVsNegativeTrend: string;
  emergingIssues: string[];
  mostDiscussedTopics: string[];
  mostAffectedLocations: string[];
  topComplaintCategories: string[];
  reputationRiskSummary: string;
  recommendations: Recommendation[];
  generatedAt: string;
}

interface BrandMetrics {
  totalMentions?: number;
  brandHealthScore?: number;
  sentimentBreakdown?: {
    positive: number;
    neutral: number;
    negative: number;
  };
  platformDistribution?: Array<{ _id: string; count: number }>;
  timeline?: TimelineData[];
}

interface AnalyticsProps {
  focusSection?: 'hub' | 'customer-voice' | 'location' | 'risk' | 'action-plan';
  sectionTitle?: string;
}

const getScoreBadgeVariant = (score: number): 'positive' | 'neutral' | 'negative' => {
  if (score >= 70) return 'positive';
  if (score >= 45) return 'neutral';
  return 'negative';
};

const Analytics: React.FC<AnalyticsProps> = ({ focusSection, sectionTitle }) => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [insights, setInsights] = useState<AIInsightData | null>(null);
  const [metrics, setMetrics] = useState<BrandMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const fetchBrands = async () => {
      try {
        const res = await cachedGet('/brands', { signal: controller.signal }, 8000);
        if (res.data.success && res.data.data.length > 0) {
          const list: Brand[] = res.data.data;
          setBrands(list);
          const savedBrandId = localStorage.getItem('active-brand-id');
          const isValidSaved = savedBrandId && list.some((b) => b._id === savedBrandId);
          setSelectedBrandId(isValidSaved ? (savedBrandId as string) : list[0]._id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (!axios.isCancel(err)) {
          console.error('Failed to load brands:', err);
          setLoading(false);
        }
      }
    };
    fetchBrands();
    return () => controller.abort();
  }, []);

  const fetchAnalyticsData = useCallback(
    async (forceRefresh = false, signal?: AbortSignal) => {
      if (!selectedBrandId) return;
      if (forceRefresh) {
        setRegenerating(true);
      } else {
        setLoading(true);
      }

      try {
        // Load core metrics first so charts don't wait on AI insights generation
        const metricsPromise = api.get(`/mentions/brand/${selectedBrandId}/metrics`, { signal });
        const insightsPromise = api.get(
          `/insights/brand/${selectedBrandId}${forceRefresh ? '?refresh=true' : ''}`,
          { signal }
        );

        const metricsRes = await metricsPromise.catch((err) => {
          if (axios.isCancel(err)) throw err;
          return null;
        });

        if (metricsRes?.data?.success) {
          setMetrics(metricsRes.data.data);
          setLoading(false);
        }

        const insightsRes = await insightsPromise.catch((err) => {
          if (axios.isCancel(err)) throw err;
          return null;
        });

        if (insightsRes?.data?.success) {
          setInsights(insightsRes.data.data);
          if (forceRefresh) {
            toastSuccess('AI insights refreshed', 'Summary and recommendations updated with latest mentions.');
          }
        }
      } catch (err) {
        if (axios.isCancel(err)) return;
        console.error('Analytics fetch failed:', err);
        if (forceRefresh) {
          toastError('Refresh failed', 'Could not regenerate insights right now.');
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRegenerating(false);
        }
      }
    },
    [selectedBrandId, toastSuccess, toastError]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAnalyticsData(false, controller.signal);
    return () => controller.abort();
  }, [fetchAnalyticsData]);

  useEffect(() => {
    const onBrandChanged = (e: Event) => {
      const nextId = (e as CustomEvent<string>).detail;
      if (nextId && nextId !== selectedBrandId) {
        setSelectedBrandId(nextId);
      }
    };
    window.addEventListener('brand-changed', onBrandChanged);
    return () => window.removeEventListener('brand-changed', onBrandChanged);
  }, [selectedBrandId]);

  const brandOptions = useMemo(
    () => brands.map((b) => ({ value: b._id, label: b.name })),
    [brands]
  );

  const timelineData: TimelineData[] = metrics?.timeline || [];
  const totalMentions = Number(metrics?.totalMentions) || 0;
  const posCount = Number(metrics?.sentimentBreakdown?.positive) || 0;
  const neuCount = Number(metrics?.sentimentBreakdown?.neutral) || 0;
  const negCount = Number(metrics?.sentimentBreakdown?.negative) || 0;

  const platformData: PlatformVolumePoint[] = useMemo(
    () =>
      (metrics?.platformDistribution || []).map((item) => ({
        platform: item._id || 'Other',
        count: item.count || 0,
      })),
    [metrics]
  );

  const handleBrandChange = (nextId: string) => {
    setSelectedBrandId(nextId);
    localStorage.setItem('active-brand-id', nextId);
    window.dispatchEvent(new CustomEvent('brand-changed', { detail: nextId }));
  };

  if (brands.length === 0 && !loading) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="No active brand found"
        description="Add a brand workspace first to unlock sentiment charts and AI intelligence reports."
      />
    );
  }

  return (
    <div className="space-y-6 text-[#111827]">
      <PageHeader
        title={sectionTitle || 'Analytics & AI Insights'}
        description="Interactive charts, real mention trends, and plain-English AI reputation guidance."
        badge={
          <Badge variant="purple" dot>
            {totalMentions} mentions analyzed
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {brands.length > 0 && (
              <div className="w-52">
                <SearchableSelect
                  value={selectedBrandId}
                  onChange={handleBrandChange}
                  options={brandOptions}
                  placeholder="Select brand..."
                  searchPlaceholder="Find brand..."
                />
              </div>
            )}
            <Button
              variant="primary"
              size="md"
              onClick={() => fetchAnalyticsData(true)}
              loading={regenerating}
              leftIcon={<RefreshCw className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`} />}
            >
              Refresh Analysis
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SkeletonChart />
            <SkeletonChart />
          </div>
          <SkeletonCard />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Interactive Recharts Section */}
          {(!focusSection || focusSection === 'hub') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <ChartCard
                className="lg:col-span-7"
                title="Sentiment & Mention Trend"
                subtitle="How positive, neutral, and negative conversations changed over recent time buckets."
                action={<Badge variant="purple" size="sm">Timeline</Badge>}
              >
                {timelineData.length > 0 ? (
                  <SentimentAreaChart data={timelineData} />
                ) : (
                  <div className="h-64 flex items-center justify-center text-xs text-[#64748B]">
                    Collect or sync mentions to see daily sentiment curves.
                  </div>
                )}
              </ChartCard>

              <ChartCard
                className="lg:col-span-5"
                title="Sentiment Split"
                subtitle="Overall proportion of positive vs. neutral and negative public feedback."
                action={<PieChartIcon className="h-4 w-4 text-[#635BFF]" />}
              >
                {totalMentions > 0 ? (
                  <SentimentDistributionChart
                    positive={posCount}
                    neutral={neuCount}
                    negative={negCount}
                  />
                ) : (
                  <div className="h-64 flex items-center justify-center text-xs text-[#64748B]">
                    No sentiment records yet for this brand.
                  </div>
                )}
              </ChartCard>

              <ChartCard
                className="lg:col-span-6"
                title="Positive vs. Negative Volume"
                subtitle="Compares supportive conversations against complaints in each period."
                action={<BarChart3 className="h-4 w-4 text-[#0D9488]" />}
              >
                {timelineData.length > 0 ? (
                  <PositiveNegativeBarChart data={timelineData} />
                ) : (
                  <div className="h-60 flex items-center justify-center text-xs text-[#64748B]">
                    Not enough timeline history yet.
                  </div>
                )}
              </ChartCard>

              <ChartCard
                className="lg:col-span-6"
                title="Conversation Channels"
                subtitle="Where your brand is being discussed most across monitored platforms."
                action={<MessageSquare className="h-4 w-4 text-[#635BFF]" />}
              >
                {platformData.length > 0 ? (
                  <PlatformPerformanceChart data={platformData} />
                ) : (
                  <div className="h-60 flex items-center justify-center text-xs text-[#64748B]">
                    No channel breakdown recorded yet.
                  </div>
                )}
              </ChartCard>
            </div>
          )}

          {/* AI Executive Summary + Narrative Signals */}
          {insights && (!focusSection || focusSection === 'hub') && (
            <>
              <Card padding="lg" className="relative overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="purple" size="sm">
                        <Sparkles className="h-3 w-3" /> AI Health Summary
                      </Badge>
                      <span className="text-xs text-[#64748B]">
                        Updated {new Date(insights.generatedAt).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#111827]">
                      What public conversations say right now
                    </h3>
                    <p className="text-sm text-[#64748B] leading-relaxed">
                      {insights.brandHealthSummary}
                    </p>
                    <p className="text-xs font-semibold text-[#111827] pt-0.5">
                      {insights.customerSatisfactionTrend}
                    </p>
                  </div>

                  <div className="shrink-0 flex flex-col items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] px-7 py-5 min-w-[175px]">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Brand Health Score
                    </span>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-display text-4xl font-extrabold text-[#111827] tabular-nums">
                        {typeof insights.brandHealthScore === 'number' ? insights.brandHealthScore : '—'}
                      </span>
                      {typeof insights.brandHealthScore === 'number' && (
                        <span className="text-xs font-semibold text-[#64748B]">/100</span>
                      )}
                    </div>
                    <div className="mt-2">
                      <Badge
                        variant={
                          typeof insights.brandHealthScore === 'number'
                            ? getScoreBadgeVariant(insights.brandHealthScore)
                            : 'muted'
                        }
                        size="sm"
                      >
                        {typeof insights.brandHealthScore !== 'number'
                          ? 'Insufficient Data'
                          : insights.brandHealthScore >= 70
                          ? 'Healthy'
                          : insights.brandHealthScore >= 45
                          ? 'Mixed Signals'
                          : 'Needs Attention'}
                      </Badge>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Key Insights Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <Card padding="md" className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-[#111827]">Sentiment Momentum</h4>
                      <p className="text-[11px] text-[#64748B]">Overall narrative balance</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {insights.positiveVsNegativeTrend}
                  </p>
                  {insights.mostDiscussedTopics && insights.mostDiscussedTopics.length > 0 && (
                    <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap gap-1.5">
                      {insights.mostDiscussedTopics.map((topic) => (
                        <Badge key={topic} variant="purple" size="sm">
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  )}
                </Card>

                <Card padding="md" className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-[#111827]">Emerging Risks</h4>
                      <p className="text-[11px] text-[#64748B]">Early warning indicators</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {insights.reputationRiskSummary}
                  </p>
                  {insights.emergingIssues && insights.emergingIssues.length > 0 && (
                    <ul className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                      {insights.emergingIssues.slice(0, 3).map((issue) => (
                        <li key={issue} className="text-xs text-[#111827] flex items-start gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#E11D48] mt-1.5 shrink-0" />
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card padding="md" className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-xl bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-[#111827]">Regional &amp; Complaint Focus</h4>
                      <p className="text-[11px] text-[#64748B]">Where issues cluster most</p>
                    </div>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <span className="text-[11px] font-semibold text-[#64748B] block mb-1">
                        Top Regions
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(insights.mostAffectedLocations || []).length > 0 ? (
                          insights.mostAffectedLocations.map((loc) => (
                            <Badge key={loc} variant="blue" size="sm">
                              {loc}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-[#64748B]">No regional spikes detected</span>
                        )}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[#E2E8F0]">
                      <span className="text-[11px] font-semibold text-[#64748B] block mb-1">
                        Complaint Themes
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(insights.topComplaintCategories || []).length > 0 ? (
                          insights.topComplaintCategories.map((cat) => (
                            <Badge key={cat} variant="neutral" size="sm">
                              {cat}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-[#64748B]">None identified</span>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Action Recommendations */}
              {insights.recommendations && insights.recommendations.length > 0 && (
                <Card padding="lg" className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ListTodo className="h-5 w-5 text-[#635BFF]" />
                      <div>
                        <h4 className="font-display text-base font-bold text-[#111827]">
                          Recommended Next Steps
                        </h4>
                        <p className="text-xs text-[#64748B]">
                          Practical actions generated from current mention volume and sentiment drivers.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {insights.recommendations.map((rec, idx) => (
                      <div
                        key={rec._id || idx}
                        className="rounded-2xl border border-[#E2E8F0] bg-[#F7F8FC] p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#64748B] tabular-nums">
                              Step {idx + 1}
                            </span>
                            <Badge
                              variant={
                                rec.priority === 'high'
                                  ? 'negative'
                                  : rec.priority === 'medium'
                                  ? 'neutral'
                                  : 'positive'
                              }
                              size="sm"
                            >
                              {rec.priority}
                            </Badge>
                          </div>
                          <h5 className="font-display text-sm font-bold text-[#111827]">
                            {rec.title}
                          </h5>
                          <p className="text-xs text-[#64748B] leading-relaxed">{rec.description}</p>
                        </div>

                        <div className="rounded-xl bg-white border border-[#E2E8F0] p-3 text-xs space-y-1">
                          <span className="text-[11px] font-bold text-[#635BFF] flex items-center gap-1">
                            <Target className="h-3.5 w-3.5" /> Suggested Action
                          </span>
                          <p className="font-medium text-[#111827]">{rec.suggestedAction}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}

          {/* Contextual Intelligence Hub */}
          <AIIntelligenceHub
            brandId={selectedBrandId}
            focusSection={focusSection}
          />
        </div>
      )}
    </div>
  );
};

export default Analytics;
