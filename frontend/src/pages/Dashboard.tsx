/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { Suspense, lazy, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import axios from 'axios';
import api, { cachedGet, invalidateApiCache } from '../services/api';
import {
  AnimatedCounter,
  Badge,
  Button,
  Card,
  ChartCard,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonCard,
  SkeletonChart,
  StaggerGroup,
  StaggerItem,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Tooltip as HelpTooltip,
  useToast,
} from '../components/ui';
import {
  BrandHealthSection,
  IntelligenceWidgetsGrid,
  UnifiedMentionsPreview,
} from '../components/dashboard/DashboardWidgets';
import type { DrawerState } from '../components/dashboard/DashboardDiagnosticsDrawer';

// Lazy-load heavy chart bundle & secondary AI intelligence modules (Priority 5 & 6)
const SentimentAreaChart = lazy(() =>
  import('../components/AnalyticsCharts').then((m) => ({ default: m.SentimentAreaChart }))
);
const SentimentDistributionChart = lazy(() =>
  import('../components/AnalyticsCharts').then((m) => ({ default: m.SentimentDistributionChart }))
);
const PlatformPerformanceChart = lazy(() =>
  import('../components/AnalyticsCharts').then((m) => ({ default: m.PlatformPerformanceChart }))
);
const BrandComparisonChart = lazy(() =>
  import('../components/AnalyticsCharts').then((m) => ({ default: m.BrandComparisonChart }))
);
const TopTopicsChart = lazy(() =>
  import('../components/AnalyticsCharts').then((m) => ({ default: m.TopTopicsChart }))
);
const ProactiveBriefingCard = lazy(() => import('../components/dashboard/ProactiveBriefingCard'));
const DashboardDiagnosticsDrawer = lazy(() =>
  import('../components/dashboard/DashboardDiagnosticsDrawer').then((m) => ({
    default: m.DashboardDiagnosticsDrawer,
  }))
);
const IntelligenceModule = lazy(() => import('../components/IntelligenceModule'));
const AIIntelligenceHub = lazy(() => import('../components/AIIntelligenceHub'));
import {
  Building,
  RefreshCw,
  Plus,
  TrendingUp,
  Smile,
  Sparkles,
  Globe,
  MapPin,
  Download,
  AlertTriangle,
  ExternalLink,
  MessageSquare,
  FileText,
  Layers,
  Activity,
  HelpCircle,
} from 'lucide-react';

interface Brand {
  _id: string;
  name: string;
  keywords: string[];
}

interface Mention {
  _id: string;
  source: string;
  content: string;
  translatedContent?: string;
  author: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
  publishedAt: string;
  language?: string;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  location?: {
    city: string;
    state: string;
    country: string;
    latitude: number;
    longitude: number;
  };
  aiAnalysis?: {
    emotionalTone: string;
    keyThemes: string[];
    suggestedAction: string;
  };
}

interface ExecutiveReport {
  _id: string;
  name: string;
  createdAt: string;
  stats: {
    brandHealthScore: number;
  };
}

interface DashboardProps {
  setActiveTab?: (tab: string) => void;
}

const sanitizeTopicLabel = (raw: unknown): string | null => {
  const cleaned = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.,;:!?]+$/, '')
    .trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 32) return null;
  if (/^fallback\s+analysis/i.test(cleaned)) return null;
  if (/^(https?:\/\/|www\.)/i.test(cleaned)) return null;
  if (/[.?!]\s/.test(cleaned)) return null;
  if (cleaned.split(' ').length > 4) return null;
  return cleaned;
};

const NewsSkeleton: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
    {[1, 2, 3].map((n) => (
      <SkeletonCard key={n} />
    ))}
  </div>
);

const Dashboard: React.FC<DashboardProps> = ({ setActiveTab }) => {
  const { info: toastInfo, success: toastSuccess, error: toastError } = useToast();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'all'>(() => {
    const saved = localStorage.getItem('active-date-range');
    return saved === '30d' || saved === 'all' ? saved : '7d';
  });
  const [peerBrandStats, setPeerBrandStats] = useState<
    Array<{ name: string; healthScore: number; mentions: number }>
  >([]);
  const [citiesList, setCitiesList] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [recentMentions, setRecentMentions] = useState<Mention[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Executive Reports metrics
  const [totalReports, setTotalReports] = useState<number>(0);
  const [latestReport, setLatestReport] = useState<ExecutiveReport | null>(null);
  const [downloadingReportId, setDownloadingReportId] = useState<string | null>(null);

  // n8n automation stats
  const [lastAutomationRun, setLastAutomationRun] = useState<string | null>(null);
  const [automationStatus, setAutomationStatus] = useState<string>('inactive');
  const [totalAutomatedReports, setTotalAutomatedReports] = useState<number>(0);
  const [totalAlertsSent, setTotalAlertsSent] = useState<number>(0);
  const [successfulRuns, setSuccessfulRuns] = useState<number>(0);
  const [failedRuns, setFailedRuns] = useState<number>(0);

  // Progressive dashboard detail tabs
  const [activityTab, setActivityTab] = useState<'mentions' | 'insights' | 'news' | 'deep-dive'>(
    'mentions'
  );

  // Unified Diagnostic Drawer state
  const [drawerState, setDrawerState] = useState<DrawerState>({
    isOpen: false,
    type: 'positive_mentions',
    data: null,
  });

  // Drawer Search & Filter states
  const [drawerSearchQuery, setDrawerSearchQuery] = useState('');
  const [drawerDateFilter, setDrawerDateFilter] = useState<'all' | 'today' | '3days' | '7days'>(
    'all'
  );
  const [drawerSourceFilter, setDrawerSourceFilter] = useState<string>('all');
  const [drawerLangFilter, setDrawerLangFilter] = useState<string>('all');
  const [drawerRegionFilter, setDrawerRegionFilter] = useState<string>('all');

  const [dismissedRisks, setDismissedRisks] = useState<string[]>([]);
  const [resolvedRisks, setResolvedRisks] = useState<string[]>([]);
  const [followUpTasks, setFollowUpTasks] = useState<{ [key: string]: string[] }>({});
  const [newTaskInput, setNewTaskInput] = useState('');
  const [checkedItems, setCheckedItems] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    setDrawerSearchQuery('');
    setDrawerDateFilter('all');
    setDrawerSourceFilter('all');
    setDrawerLangFilter('all');
    setDrawerRegionFilter('all');
    setNewTaskInput('');
  }, [drawerState.type, drawerState.isOpen]);

  // Manual Mention Modal state
  const [showManualModal, setShowManualModal] = useState(false);
  const [newMentionContent, setNewMentionContent] = useState('');
  const [newMentionSource, setNewMentionSource] = useState('web');
  const [newMentionAuthor, setNewMentionAuthor] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [country, setCountry] = useState('India');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [creatingMention, setCreatingMention] = useState(false);

  // News & AI analysis state (loaded lazily when Brand Activity / Insights tab is opened or drawer needs it)
  const hasLoadedBrandRef = useRef<string | null>(null);
  const newsLoadedKeyRef = useRef<string>('');
  const [newsArticles, setNewsArticles] = useState<any[]>([]);
  const [newsAnalysis, setNewsAnalysis] = useState<any>(null);
  const [newsLoading, setNewsLoading] = useState<boolean>(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  const fetchNews = useCallback(
    async (forceRefresh = false, signal?: AbortSignal) => {
      const activeBrand = brands.find((b) => b._id === selectedBrandId);
      if (!activeBrand) return;

      setNewsLoading(true);
      setNewsError(null);
      if (forceRefresh) {
        setNewsArticles([]);
        setNewsAnalysis(null);
      }
      try {
        const params = new URLSearchParams({
          brandId: selectedBrandId,
          brand: activeBrand.name,
          ...(forceRefresh ? { refresh: 'true' } : {}),
        });
        const res = await api.get(`/news?${params.toString()}`, { signal });
        if (res.data.success) {
          setNewsArticles(res.data.data.articles || []);
          setNewsAnalysis(res.data.data.analysis || null);
          newsLoadedKeyRef.current = selectedBrandId;
        }
      } catch (err: any) {
        if (axios.isCancel(err)) return;
        console.error('Error fetching brand news:', err);
        setNewsError(
          err.response?.data?.message || 'Failed to load brand news. Please try again.'
        );
      } finally {
        setNewsLoading(false);
      }
    },
    [brands, selectedBrandId]
  );

  // Load news on-demand when user opens Brand Activity, Insights, or Diagnostics Drawer
  useEffect(() => {
    if (!selectedBrandId || brands.length === 0) return;
    const needsNews =
      activityTab === 'news' || activityTab === 'insights' || drawerState.isOpen;
    if (!needsNews) return;
    if (newsLoadedKeyRef.current === selectedBrandId) return;

    const controller = new AbortController();
    fetchNews(false, controller.signal);
    return () => controller.abort();
  }, [selectedBrandId, brands.length, activityTab, drawerState.isOpen, fetchNews]);

  const backgroundRefreshData = useCallback(
    async (signal?: AbortSignal) => {
      if (!selectedBrandId) return;
      try {
        const metricsParams = new URLSearchParams({ dateRange });
        if (selectedCity) metricsParams.set('city', selectedCity);
        const mentionsCityParam = selectedCity ? `&city=${encodeURIComponent(selectedCity)}` : '';

        const [metricsRes, mentionsRes] = await Promise.all([
          api.get(`/mentions/brand/${selectedBrandId}/metrics?${metricsParams.toString()}`, {
            signal,
          }),
          api.get(`/mentions/brand/${selectedBrandId}?limit=4${mentionsCityParam}`, {
            signal,
          }),
        ]);

        if (metricsRes.data.success) setMetrics(metricsRes.data.data);
        if (mentionsRes.data.success) setRecentMentions(mentionsRes.data.data);
      } catch (err) {
        if (!axios.isCancel(err)) {
          console.error('Background refresh error:', err);
        }
      }
    },
    [selectedBrandId, selectedCity, dateRange]
  );

  useEffect(() => {
    if (selectedBrandId) {
      setMetrics(null);
      setRecentMentions([]);
      setNewsArticles([]);
      setNewsAnalysis(null);
      newsLoadedKeyRef.current = '';
      setLatestReport(null);
    }
  }, [selectedBrandId]);

  // Visibility-aware periodic refresh every 60s (avoids hammering backend/Gemini on idle tabs)
  useEffect(() => {
    if (!selectedBrandId) return;
    const controller = new AbortController();
    const interval = setInterval(() => {
      if (!document.hidden) {
        backgroundRefreshData(controller.signal);
      }
    }, 60000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [selectedBrandId, backgroundRefreshData]);

  useEffect(() => {
    const controller = new AbortController();
    const fetchBrands = async () => {
      try {
        const res = await cachedGet('/brands', { signal: controller.signal }, 15000);
        if (res.data.success && res.data.data.length > 0) {
          setBrands(res.data.data);
          const savedBrandId = localStorage.getItem('active-brand-id');
          const hasSavedBrand =
            savedBrandId && res.data.data.some((b: any) => b._id === savedBrandId);
          const initialBrandId = hasSavedBrand ? savedBrandId : res.data.data[0]._id;

          setSelectedBrandId(initialBrandId);
          localStorage.setItem('active-brand-id', initialBrandId);
          window.dispatchEvent(new CustomEvent('brand-changed', { detail: initialBrandId }));
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (!axios.isCancel(err)) {
          console.error('Error fetching brands:', err);
          setLoading(false);
        }
      }
    };
    fetchBrands();
    // Defer static city registry fetch slightly so initial brand KPIs render without contention
    const citiesTimer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      cachedGet('/mentions/cities', { signal: controller.signal }, 300000)
        .then((res) => {
          if (res.data.success) {
            setCitiesList(res.data.data);
          }
        })
        .catch((err) => {
          if (!axios.isCancel(err)) {
            console.error('Error fetching cities list:', err);
          }
        });
    }, 350);
    return () => {
      window.clearTimeout(citiesTimer);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const onBrandChanged = (e: Event) => {
      const nextId = (e as CustomEvent<string>).detail;
      if (nextId && nextId !== selectedBrandId) {
        setSelectedBrandId(nextId);
        setSelectedCity('');
      }
    };
    const onDateChanged = (e: Event) => {
      const nextRange = (e as CustomEvent<'7d' | '30d' | 'all'>).detail;
      if (nextRange) setDateRange(nextRange);
    };
    const onBrandsUpdated = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data.success) {
          setBrands(res.data.data || []);
        }
      } catch (err) {
        console.error('Error refreshing brands list:', err);
      }
    };

    window.addEventListener('brand-changed', onBrandChanged);
    window.addEventListener('date-range-changed', onDateChanged);
    window.addEventListener('brands-updated', onBrandsUpdated);
    return () => {
      window.removeEventListener('brand-changed', onBrandChanged);
      window.removeEventListener('date-range-changed', onDateChanged);
      window.removeEventListener('brands-updated', onBrandsUpdated);
    };
  }, [selectedBrandId]);

  // Single-request brand comparison (cached & loaded cleanly)
  useEffect(() => {
    if (brands.length < 2) {
      setPeerBrandStats([]);
      return;
    }
    const controller = new AbortController();
    cachedGet('/dashboard/comparison', { signal: controller.signal }, 15000)
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setPeerBrandStats(res.data.data);
        }
      })
      .catch((err) => {
        if (!axios.isCancel(err)) {
          console.error('Error fetching brand comparison:', err);
        }
      });
    return () => controller.abort();
  }, [brands.length, selectedBrandId]);

  // Progressive dashboard loading: primary KPIs (metrics + mentions) load first without contention;
  // secondary reports & workflow stats populate right after KPIs complete.
  useEffect(() => {
    if (!selectedBrandId) return;

    const controller = new AbortController();
    const isInitialBrandLoad = hasLoadedBrandRef.current !== selectedBrandId;
    if (isInitialBrandLoad) setLoading(true);

    const metricsParams = new URLSearchParams({ dateRange });
    if (selectedCity) metricsParams.set('city', selectedCity);
    const mentionsCityParam = selectedCity ? `&city=${encodeURIComponent(selectedCity)}` : '';

    Promise.all([
      cachedGet(`/mentions/brand/${selectedBrandId}/metrics?${metricsParams.toString()}`, {
        signal: controller.signal,
      }, 8000),
      cachedGet(`/mentions/brand/${selectedBrandId}?limit=4${mentionsCityParam}`, {
        signal: controller.signal,
      }, 8000),
    ])
      .then(([metricsRes, mentionsRes]) => {
        if (metricsRes.data.success) setMetrics(metricsRes.data.data);
        if (mentionsRes.data.success) setRecentMentions(mentionsRes.data.data);
      })
      .catch((err) => {
        if (!axios.isCancel(err)) {
          console.error('Error loading brand dashboard metrics:', err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          hasLoadedBrandRef.current = selectedBrandId;
          setLoading(false);

          // Secondary metadata (non-blocking, fetched after primary KPIs unblock UI)
          cachedGet(`/executive-reports/brand/${selectedBrandId}`, { signal: controller.signal }, 15000)
            .then((reportsRes) => {
              if (reportsRes.data.success) {
                const reports = reportsRes.data.data || [];
                setTotalReports(reports.length);
                setLatestReport(reports.length > 0 ? reports[0] : null);
              }
            })
            .catch(() => {});

          cachedGet(`/workflows/stats/brand/${selectedBrandId}`, { signal: controller.signal }, 15000)
            .then((statsRes) => {
              if (statsRes.data.success && statsRes.data.data) {
                const stats = statsRes.data.data;
                setLastAutomationRun(stats.lastAutomationRun);
                setAutomationStatus(stats.automationStatus);
                setTotalAutomatedReports(stats.totalAutomatedReports);
                setTotalAlertsSent(stats.totalAlertsSent);
                setSuccessfulRuns(stats.successfulRuns || 0);
                setFailedRuns(stats.failedRuns || 0);
              }
            })
            .catch(() => {});
        }
      });

    return () => controller.abort();
  }, [selectedBrandId, selectedCity, dateRange]);

  const handleSync = async () => {
    if (!selectedBrandId) return;
    setSyncing(true);
    try {
      const res = await api.post(`/mentions/brand/${selectedBrandId}/sync`);
      invalidateApiCache(`/mentions/brand/${selectedBrandId}`);
      invalidateApiCache('/dashboard/comparison');
      window.dispatchEvent(new CustomEvent('refetch-notifications'));
      await backgroundRefreshData();
      const msg =
        res.data?.message ||
        `Synced ${res.data?.newlyFetched ?? res.data?.inserted ?? 0} new article(s).`;
      toastSuccess(msg);
    } catch (err) {
      console.error('Sync failed:', err);
      toastError('Failed to synchronize news feed.');
    } finally {
      setSyncing(false);
    }
  };

  const downloadQuickReport = async (reportId: string) => {
    setDownloadingReportId(reportId);
    try {
      const res = await api.get(`/executive-reports/${reportId}/export?format=pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `executive_report_${reportId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Quick download failed:', err);
      toastError('Unable to download executive report PDF.');
    } finally {
      setDownloadingReportId(null);
    }
  };

  const handleAddMention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrandId || !newMentionContent) return;
    setCreatingMention(true);

    try {
      const locationData =
        city || latitude || longitude
          ? {
              city: city || undefined,
              state: stateName || undefined,
              country: country || 'India',
              latitude: latitude ? parseFloat(latitude) : undefined,
              longitude: longitude ? parseFloat(longitude) : undefined,
            }
          : undefined;

      const res = await api.post(`/mentions/brand/${selectedBrandId}`, {
        content: newMentionContent,
        source: newMentionSource,
        author: newMentionAuthor || undefined,
        location: locationData,
      });

      if (res.data.success) {
        setNewMentionContent('');
        setNewMentionAuthor('');
        setCity('');
        setStateName('');
        setCountry('India');
        setLatitude('');
        setLongitude('');
        setShowManualModal(false);

        invalidateApiCache(`/mentions/brand/${selectedBrandId}`);
        invalidateApiCache('/dashboard/comparison');

        const cityParam = selectedCity ? `?city=${selectedCity}` : '';
        const mentionsCityParam = selectedCity ? `&city=${selectedCity}` : '';

        const [metricsRes, mentionsRes] = await Promise.all([
          api.get(`/mentions/brand/${selectedBrandId}/metrics${cityParam}`),
          api.get(`/mentions/brand/${selectedBrandId}?limit=4${mentionsCityParam}`),
        ]);
        setMetrics(metricsRes.data.data);
        setRecentMentions(mentionsRes.data.data);
        toastSuccess('Mention analyzed and added to your workspace.');
      }
    } catch (err) {
      console.error('Failed to create mention:', err);
      toastError('Failed to log brand mention.');
    } finally {
      setCreatingMention(false);
    }
  };

  const filteredTimeline = useMemo(
    () => (metrics?.timeline || []).slice(dateRange === '7d' ? -7 : undefined),
    [metrics?.timeline, dateRange]
  );

  const platformPerformanceData = useMemo(
    () =>
      Object.entries(metrics?.sourceBreakdown || {}).map(([platform, count]) => ({
        platform,
        count: Number(count) || 0,
      })),
    [metrics?.sourceBreakdown]
  );

  // Only compare brands with meaningful comparable data (mentions > 0)
  const comparableBrandData = useMemo(
    () =>
      peerBrandStats
        .filter((item) => item.mentions > 0)
        .sort((a, b) => b.healthScore - a.healthScore),
    [peerBrandStats]
  );

  // First-Time User Experience when no monitored brands exist
  if (brands.length === 0 && !loading) {
    return (
      <div className="max-w-4xl mx-auto py-8 space-y-6">
        <PageHeader
          title="Your brand at a glance"
          description="Here's how your brand is performing."
        />

        <Card variant="lavender" padding="lg" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <Badge variant="indigo">First-Time Setup</Badge>
              <h2 className="font-display text-2xl font-extrabold text-[#111827] tracking-tight">
                Welcome to BrandPulse AI
              </h2>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Start by adding your first brand. BrandPulse AI monitors conversations, evaluates
                sentiment and emotion, flags reputation risks, and compiles executive insights in
                one workspace.
              </p>
            </div>
            {setActiveTab && (
              <Button
                variant="primary"
                size="lg"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setActiveTab('brands')}
                className="shrink-0"
              >
                Add Your First Brand
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {[
              {
                step: '01',
                title: 'Add brand & keywords',
                desc: 'Define brand names, hashtags, and target regions to track.',
              },
              {
                step: '02',
                title: 'Sync mentions & news',
                desc: 'Collect press coverage, reviews, and direct customer feedback.',
              },
              {
                step: '03',
                title: 'Track health & act',
                desc: 'Monitor real sentiment shifts, risk alerts, and AI action plans.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-1.5"
              >
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#635BFF]">
                  Step {item.step}
                </span>
                <h3 className="font-display text-sm font-bold text-[#111827]">{item.title}</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  const activeBrandName = brands.find((b) => b._id === selectedBrandId)?.name || 'Your Brand';
  const totalMentionsCount = Number(metrics?.totalMentions) || 0;
  const positiveCount = Number(metrics?.sentimentBreakdown?.positive) || 0;
  const neutralCount = Number(metrics?.sentimentBreakdown?.neutral) || 0;
  const negativeCount = Number(metrics?.sentimentBreakdown?.negative) || 0;
  const hasRealHealthSignals = typeof metrics?.brandHealthScore === 'number';
  const activeHealthNumber = hasRealHealthSignals ? Number(metrics.brandHealthScore) : 0;
  const positiveSharePct =
    totalMentionsCount > 0 ? Math.round((positiveCount / totalMentionsCount) * 100) : 0;

  const activeAlertsTotal =
    (metrics?.cityWiseStats || []).reduce(
      (sum: number, c: any) => sum + (Number(c.alertsCount) || 0),
      0
    ) || negativeCount;

  // Build concise trending topics (short labels only)
  const topicBucket = new Map<string, { topic: string; mentions: number }>();
  const addTopicSignal = (rawTopic: unknown, count = 1) => {
    const label = sanitizeTopicLabel(rawTopic);
    const numericCount = Number(count) || 0;
    if (!label || numericCount <= 0) return;
    const key = label.toLowerCase();
    const existing = topicBucket.get(key);
    if (existing) {
      existing.mentions += numericCount;
    } else {
      topicBucket.set(key, { topic: label, mentions: numericCount });
    }
  };

  const backendTopTopics = Array.isArray(metrics?.topTopics) ? metrics.topTopics : [];
  if (backendTopTopics.length > 0) {
    backendTopTopics.forEach((item: { topic?: string; mentions?: number }) => {
      addTopicSignal(item?.topic, Number(item?.mentions) || 0);
    });
  } else {
    recentMentions.forEach((m) => {
      (m.aiAnalysis?.keyThemes || []).forEach((theme) => addTopicSignal(theme, 1));
    });
    (metrics?.hyperlocalTrends || []).forEach((trend: any) => {
      (trend.topics || []).forEach((t: string) => addTopicSignal(t, 1));
    });
  }

  if (topicBucket.size < 6) {
    (newsAnalysis?.trendingTopics || []).forEach((topic: string) => {
      const label = sanitizeTopicLabel(topic);
      if (label && !topicBucket.has(label.toLowerCase())) {
        addTopicSignal(label, 1);
      }
    });
  }

  const topTopicsData = Array.from(topicBucket.values())
    .sort((a, b) => b.mentions - a.mentions || a.topic.localeCompare(b.topic))
    .slice(0, 6);

  const activeTimelineDays = filteredTimeline.filter((d: any) => d.total > 0);
  const realMentionDelta =
    activeTimelineDays.length >= 2
      ? activeTimelineDays[activeTimelineDays.length - 1].total -
        activeTimelineDays[activeTimelineDays.length - 2].total
      : null;

  const allSources = Array.from(
    new Set([
      ...newsArticles.map((a) => a.source).filter(Boolean),
      ...recentMentions.map((m) => m.source).filter(Boolean),
    ])
  );
  const allLanguages = Array.from(
    new Set(recentMentions.map((m) => m.language).filter((x): x is string => Boolean(x)))
  );
  const allRegions = Array.from(
    new Set(
      recentMentions.map((m) => m.location?.city).filter((x): x is string => Boolean(x))
    )
  );

  const handleDateRangeChange = (nextRange: '7d' | '30d' | 'all') => {
    setDateRange(nextRange);
    localStorage.setItem('active-date-range', nextRange);
    window.dispatchEvent(new CustomEvent('date-range-changed', { detail: nextRange }));
  };

  return (
    <div className="space-y-6">
      {/* Executive Page Header */}
      <PageHeader
        title="Your brand at a glance"
        description={
          metrics?.lastSyncedAt
            ? `Here's how your brand is performing · Last synchronized ${new Date(metrics.lastSyncedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
            : "Here's how your brand is performing."
        }
        badge={<Badge variant="indigo">{activeBrandName}</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by city"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="h-9 px-3 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="">All Cities</option>
              {citiesList.map((c: any) => (
                <option key={c.city} value={c.city}>
                  {c.city} ({c.state})
                </option>
              ))}
            </select>

            <select
              aria-label="Select date range"
              value={dateRange}
              onChange={(e) => handleDateRangeChange(e.target.value as '7d' | '30d' | 'all')}
              className="h-9 px-3 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="all">All time</option>
            </select>

            <Button
              variant="secondary"
              size="sm"
              loading={syncing}
              leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#635BFF]" />}
              onClick={handleSync}
            >
              {syncing ? 'Syncing...' : 'Sync Feed'}
            </Button>

            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setShowManualModal(true)}
            >
              Add Mention
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <SkeletonChart />
            <SkeletonChart className="lg:col-span-2" />
          </div>
        </div>
      ) : (
        <>
          {/* 4 Primary KPI Cards */}
          {metrics && (
            <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Total Conversations */}
              <StaggerItem hoverLift>
                <div
                  onClick={() =>
                    setDrawerState({ isOpen: true, type: 'positive_mentions' })
                  }
                  className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#C4B5FD] p-5 flex flex-col justify-between gap-2.5 cursor-pointer h-full shadow-card-light transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B] inline-flex items-center gap-1">
                      Total Conversations
                      <HelpTooltip content="All tracked mentions matched to this brand across configured sources.">
                        <HelpCircle className="h-3.5 w-3.5 text-[#94A3B8] hover:text-[#635BFF]" />
                      </HelpTooltip>
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
                      <MessageSquare className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#111827] font-display tabular-nums">
                    <AnimatedCounter value={totalMentionsCount} />
                  </h3>
                  <p className="text-[11px] text-[#64748B] leading-snug">
                    {realMentionDelta !== null
                      ? `${realMentionDelta >= 0 ? '+' : ''}${realMentionDelta} vs prior active day`
                      : 'Monitored mentions across news, social, and review channels.'}
                  </p>
                </div>
              </StaggerItem>

              {/* 2. Positive Sentiment */}
              <StaggerItem hoverLift>
                <div
                  onClick={() =>
                    setDrawerState({ isOpen: true, type: 'positive_mentions' })
                  }
                  className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#99F6E4] p-5 flex flex-col justify-between gap-2.5 cursor-pointer h-full shadow-card-light transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B] inline-flex items-center gap-1">
                      Positive Sentiment
                      <HelpTooltip content="Mentions classified by AI as positive, praising product, service, or trust.">
                        <HelpCircle className="h-3.5 w-3.5 text-[#94A3B8] hover:text-[#0D9488]" />
                      </HelpTooltip>
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center">
                      <Smile className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0F766E] font-display tabular-nums">
                      <AnimatedCounter value={positiveCount} />
                    </h3>
                    {totalMentionsCount > 0 && (
                      <Badge variant="positive" size="sm">
                        {positiveSharePct}% share
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748B] leading-snug">
                    Favorable mentions expressing customer satisfaction or praise.
                  </p>
                </div>
              </StaggerItem>

              {/* 3. Brand Health */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setDrawerState({ isOpen: true, type: 'brand_health' })}
                  className="rounded-2xl bg-gradient-to-br from-[#FFFFFF] to-[#EDE9FE]/55 border border-[#DDD6FE] p-5 flex flex-col justify-between gap-2.5 cursor-pointer h-full shadow-card-light transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#4F46E5] inline-flex items-center gap-1">
                      Brand Health
                      <HelpTooltip content="Normalized 0–100% score computed from real average sentiment polarity (-1 to +1).">
                        <HelpCircle className="h-3.5 w-3.5 text-[#635BFF]" />
                      </HelpTooltip>
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#635BFF] text-white flex items-center justify-center shadow-xs">
                      <TrendingUp className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#111827] font-display tabular-nums">
                    {hasRealHealthSignals ? (
                      <AnimatedCounter value={activeHealthNumber} suffix="%" />
                    ) : (
                      '—'
                    )}
                  </h3>
                  <p className="text-[11px] text-[#64748B] leading-snug">
                    {hasRealHealthSignals
                      ? 'Composite score derived from real average sentiment (-1 to +1).'
                      : 'Sync or log mentions to compute a genuine Brand Health score.'}
                  </p>
                </div>
              </StaggerItem>

              {/* 4. Needs Attention */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setDrawerState({ isOpen: true, type: 'risk_alerts' })}
                  className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#FECDD3] p-5 flex flex-col justify-between gap-2.5 cursor-pointer h-full shadow-card-light transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B] inline-flex items-center gap-1">
                      Needs Attention
                      <HelpTooltip content="Negative conversations and flagged high/critical urgency items needing follow-up.">
                        <HelpCircle className="h-3.5 w-3.5 text-[#94A3B8] hover:text-[#E11D48]" />
                      </HelpTooltip>
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center">
                      <AlertTriangle className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-[#BE123C] font-display tabular-nums">
                      <AnimatedCounter value={negativeCount} />
                    </h3>
                    {activeAlertsTotal > 0 && (
                      <Badge variant="negative" size="sm">
                        {activeAlertsTotal} alerts
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748B] leading-snug">
                    Negative conversations and flagged reputation risk signals.
                  </p>
                </div>
              </StaggerItem>
            </StaggerGroup>
          )}

          {/* Proactive Intelligence Briefing (loads independently, never blocks KPIs) */}
          {selectedBrandId && (
            <Suspense fallback={null}>
              <ProactiveBriefingCard
                brandId={selectedBrandId}
                brandName={brands.find((b) => b._id === selectedBrandId)?.name}
                dateRange={dateRange}
                onNavigateTab={setActiveTab}
              />
            </Suspense>
          )}

          {/* Compact Workspace Shortcuts (non-duplicated with header controls) */}
          {(setActiveTab || latestReport) && (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <span className="text-xs font-bold text-[#111827] font-display">Workspace Shortcuts</span>
              <div className="flex flex-wrap items-center gap-2">
                {setActiveTab && (
                  <>
                    <Button
                      variant="secondary"
                      size="xs"
                      leftIcon={<FileText className="h-3.5 w-3.5 text-[#3B82F6]" />}
                      onClick={() => setActiveTab('reports')}
                    >
                      Reports ({totalReports})
                    </Button>
                    <Button
                      variant="secondary"
                      size="xs"
                      leftIcon={<Building className="h-3.5 w-3.5 text-[#635BFF]" />}
                      onClick={() => setActiveTab('brands')}
                    >
                      Manage Brands
                    </Button>
                  </>
                )}
                {latestReport && (
                  <Button
                    variant="ghost"
                    size="xs"
                    loading={Boolean(downloadingReportId)}
                    leftIcon={<Download className="h-3.5 w-3.5 text-[#0D9488]" />}
                    onClick={() => downloadQuickReport(latestReport._id)}
                  >
                    Latest PDF
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Primary Graphs: Brand Health + Mention Trends Area Chart */}
          {metrics && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <BrandHealthSection
                healthScore={activeHealthNumber}
                averageSentimentScore={Number(metrics.averageSentimentScore) || 0}
                totalMentions={totalMentionsCount}
                positiveCount={positiveCount}
                neutralCount={neutralCount}
                negativeCount={negativeCount}
                onInspectHealth={() =>
                  setDrawerState({ isOpen: true, type: 'brand_health' })
                }
              />

              <ChartCard
                className="lg:col-span-2"
                title="Mention Trends"
                subtitle={`Sentiment trajectory (${
                  dateRange === '7d'
                    ? 'Past 7 Days'
                    : dateRange === '30d'
                    ? 'Past 30 Days'
                    : 'Full Timeline'
                })`}
                empty={!filteredTimeline.length}
                emptyMessage="No timeline data available for this brand yet."
                legend={[
                  { label: 'Positive', color: '#0D9488' },
                  { label: 'Neutral', color: '#D97706' },
                  { label: 'Negative', color: '#E11D48' },
                ]}
              >
                <Suspense fallback={<div className="h-72 w-full rounded-xl bp-skeleton" />}>
                  <SentimentAreaChart data={filteredTimeline} />
                </Suspense>
              </ChartCard>
            </div>
          )}

          {/* Secondary Graphs: Sentiment Distribution + Source Distribution */}
          {metrics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard
                title="Sentiment Distribution"
                subtitle="Positive, neutral, and negative breakdown for active filters"
                empty={totalMentionsCount === 0}
                emptyMessage="No sentiment records yet for this brand."
              >
                <Suspense fallback={<div className="h-72 w-full rounded-xl bp-skeleton" />}>
                  <SentimentDistributionChart
                    positive={positiveCount}
                    neutral={neutralCount}
                    negative={negativeCount}
                  />
                </Suspense>
              </ChartCard>

              <ChartCard
                title="Source Distribution"
                subtitle="Mentions grouped by monitored channel"
                empty={platformPerformanceData.length === 0}
                emptyMessage="No source breakdown available yet."
              >
                <Suspense fallback={<div className="h-64 w-full rounded-xl bp-skeleton" />}>
                  <PlatformPerformanceChart data={platformPerformanceData} />
                </Suspense>
              </ChartCard>
            </div>
          )}

          {/* Comparison & Topics Row */}
          {metrics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard
                title="Brand Comparison"
                subtitle="Health scores across workspace brands with recorded mentions"
                empty={comparableBrandData.length < 2}
                emptyMessage={
                  brands.length < 2
                    ? 'Add a second brand to compare health scores side by side.'
                    : 'At least two brands need recorded mentions to display a fair comparison.'
                }
                legend={[{ label: 'Brand Health (%)', color: '#635BFF' }]}
              >
                <Suspense fallback={<div className="h-52 w-full rounded-xl bp-skeleton" />}>
                  <BrandComparisonChart data={comparableBrandData} />
                </Suspense>
              </ChartCard>

              <ChartCard
                title="Trending Topics"
                subtitle="Concise recurring themes extracted from mentions and news"
                empty={topTopicsData.length === 0}
                emptyMessage="Sync mentions or run AI analysis to surface trending topics."
                legend={[{ label: 'Mention Count', color: '#0D9488' }]}
              >
                <Suspense fallback={<div className="h-52 w-full rounded-xl bp-skeleton" />}>
                  <TopTopicsChart data={topTopicsData} />
                </Suspense>
              </ChartCard>
            </div>
          )}

          {/* Progressive Disclosure Workspace Sections */}
          <Card padding="md" className="space-y-5">
            <Tabs
              value={activityTab}
              onValueChange={(v) =>
                setActivityTab(v as 'mentions' | 'insights' | 'news' | 'deep-dive')
              }
              variant="pill"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                <div>
                  <h2 className="font-display text-base font-bold text-[#111827]">
                    Activity &amp; Intelligence Feed
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Switch between recent mentions, issues &amp; insights, brand news, and advanced
                    analytics modules.
                  </p>
                </div>

                <TabsList>
                  <TabsTrigger value="mentions" icon={<MessageSquare className="h-3.5 w-3.5" />}>
                    Recent Mentions
                  </TabsTrigger>
                  <TabsTrigger value="insights" icon={<Sparkles className="h-3.5 w-3.5" />}>
                    Issues &amp; Insights
                  </TabsTrigger>
                  <TabsTrigger value="news" icon={<Globe className="h-3.5 w-3.5" />}>
                    Brand Activity
                  </TabsTrigger>
                  <TabsTrigger value="deep-dive" icon={<Layers className="h-3.5 w-3.5" />}>
                    AI &amp; Regional Hub
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="mentions">
                <UnifiedMentionsPreview
                  brandName={activeBrandName}
                  mentions={recentMentions}
                  onViewAll={() => setActiveTab && setActiveTab('mentions')}
                  onInspectMention={() => setActiveTab && setActiveTab('mentions')}
                />
              </TabsContent>

              <TabsContent value="insights">
                <IntelligenceWidgetsGrid
                  brands={brands}
                  activeBrandName={activeBrandName}
                  healthScore={activeHealthNumber}
                  totalMentions={totalMentionsCount}
                  peerBrands={peerBrandStats}
                  cityStats={metrics?.cityWiseStats || []}
                  trendingTopics={newsAnalysis?.trendingTopics || []}
                  businessRisks={newsAnalysis?.businessRisks || []}
                  languageBreakdown={metrics?.languageBreakdown}
                  executiveSummary={newsAnalysis?.executiveSummary}
                  onOpenRisks={() => setDrawerState({ isOpen: true, type: 'risk_alerts' })}
                  onOpenTopics={() => setDrawerState({ isOpen: true, type: 'trending_topics' })}
                  onOpenBrands={() => setActiveTab && setActiveTab('brands')}
                />
              </TabsContent>

              <TabsContent value="news" className="space-y-6">
                {/* Automation & Sync Activity Strip */}
                <div className="rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#E2E8F0] bg-[#FFFFFF] flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-xs text-[#111827] flex items-center gap-2">
                      <Activity className="h-4 w-4 text-[#635BFF]" />
                      Automation &amp; Sync Activity
                    </h3>
                    <Badge
                      variant={
                        automationStatus === 'healthy' || automationStatus === 'active'
                          ? 'positive'
                          : automationStatus === 'degraded'
                          ? 'neutral'
                          : 'muted'
                      }
                      dot
                      size="sm"
                    >
                      {automationStatus}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#64748B]">Last Run</p>
                      <p className="text-xs font-bold text-[#111827] mt-0.5 truncate">
                        {lastAutomationRun
                          ? new Date(lastAutomationRun).toLocaleTimeString()
                          : 'Never'}
                      </p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#64748B]">Auto Reports</p>
                      <p className="text-sm font-bold text-[#3B82F6] mt-0.5 tabular-nums">
                        {totalAutomatedReports}
                      </p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#64748B]">Alerts Sent</p>
                      <p className="text-sm font-bold text-[#E11D48] mt-0.5 tabular-nums">
                        {totalAlertsSent}
                      </p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#64748B]">Successful Runs</p>
                      <p className="text-sm font-bold text-[#0D9488] mt-0.5 tabular-nums">
                        {successfulRuns}
                      </p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#64748B]">Failed Runs</p>
                      <p className="text-sm font-bold text-[#E11D48] mt-0.5 tabular-nums">
                        {failedRuns}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Recent News Activity */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#111827]">
                        Latest Brand News Coverage
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Press mentions and AI news evaluation for {activeBrandName}.
                      </p>
                    </div>
                    <Button
                      variant="outline-glow"
                      size="xs"
                      loading={newsLoading}
                      leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                      onClick={() => fetchNews(true)}
                    >
                      Refresh AI Analysis
                    </Button>
                  </div>

                  {newsLoading ? (
                    <NewsSkeleton />
                  ) : newsError ? (
                    <div className="rounded-2xl border border-[#FECDD3] bg-[#FFE4E6]/40 p-6 text-center space-y-2">
                      <p className="text-xs font-bold text-[#BE123C]">{newsError}</p>
                      <Button variant="secondary" size="xs" onClick={() => fetchNews(false)}>
                        Try Again
                      </Button>
                    </div>
                  ) : newsArticles.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F7F8FC] p-8 text-center">
                      <p className="text-xs text-[#64748B]">
                        No recent news articles found for this brand.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {newsArticles.slice(0, 6).map((art, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] hover:border-[#C4B5FD] p-4 flex flex-col justify-between gap-3 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[10px] text-[#64748B] font-bold">
                              <span className="px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#E2E8F0] text-[#111827] truncate max-w-[130px]">
                                {art.source}
                              </span>
                              <span>{new Date(art.publishedAt).toLocaleDateString()}</span>
                            </div>
                            <h4 className="font-display font-bold text-xs text-[#111827] line-clamp-2">
                              {art.title}
                            </h4>
                            <p className="text-[11px] text-[#64748B] line-clamp-3">
                              {art.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                            <Badge
                              variant={
                                art.sentiment === 'positive'
                                  ? 'positive'
                                  : art.sentiment === 'negative'
                                  ? 'negative'
                                  : 'neutral'
                              }
                              size="sm"
                            >
                              {art.sentiment || 'neutral'}
                            </Badge>
                            {art.url && (
                              <a
                                href={art.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#635BFF] hover:underline"
                              >
                                Open <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="deep-dive" className="space-y-6">
                <Suspense fallback={<SkeletonChart />}>
                  <AIIntelligenceHub
                    brandId={selectedBrandId}
                    onNavigateMentions={() => setActiveTab && setActiveTab('mentions')}
                  />
                  <IntelligenceModule />
                </Suspense>
              </TabsContent>
            </Tabs>
          </Card>
        </>
      )}

      {/* Log Brand Mention Modal */}
      <Modal
        open={showManualModal}
        onClose={() => setShowManualModal(false)}
        title="Log Brand Mention"
        subtitle={`Add a manual mention or customer review for ${activeBrandName}`}
        icon={<Plus className="h-4.5 w-4.5" />}
        size="md"
      >
        <form onSubmit={handleAddMention} className="space-y-4">
          <Textarea
            label="Mention Content"
            requiredMark
            required
            rows={3}
            value={newMentionContent}
            onChange={(e) => setNewMentionContent(e.target.value)}
            placeholder="Paste or write the review or mention content to analyze..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Source Type"
              value={newMentionSource}
              onChange={(e) => setNewMentionSource(e.target.value)}
              options={[
                { label: 'Web', value: 'web' },
                { label: 'Twitter', value: 'twitter' },
                { label: 'X (Twitter)', value: 'x' },
                { label: 'Reddit', value: 'reddit' },
                { label: 'News', value: 'news' },
                { label: 'Local News', value: 'local_news' },
                { label: 'RSS Feed', value: 'rss' },
                { label: 'Regional News Website', value: 'regional_news' },
                { label: 'Regional Blog', value: 'regional_blogs' },
                { label: 'Google Review', value: 'google_reviews' },
                { label: 'YouTube', value: 'youtube' },
                { label: 'Custom', value: 'custom' },
              ]}
            />

            <Input
              label="Author"
              value={newMentionAuthor}
              onChange={(e) => setNewMentionAuthor(e.target.value)}
              placeholder="e.g. @tech_analyst"
            />
          </div>

          <div className="border-t border-[#E2E8F0] pt-4 space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#635BFF] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              Hyperlocal Location Details (Optional)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Input
                  label="City"
                  inputSize="sm"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Patna"
                />
              </div>
              <Input
                label="State"
                inputSize="sm"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g. Bihar"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Country"
                inputSize="sm"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India"
              />
              <Input
                label="Latitude"
                inputSize="sm"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="e.g. 25.5941"
              />
              <Input
                label="Longitude"
                inputSize="sm"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="e.g. 85.1376"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E2E8F0]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowManualModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={creatingMention}>
              {creatingMention ? 'Analyzing...' : 'Submit & Analyze'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Diagnostic Slide-over Drawer */}
      {drawerState.isOpen && (
        <Suspense fallback={null}>
          <DashboardDiagnosticsDrawer
            drawerState={drawerState}
            setDrawerState={setDrawerState}
            activeBrandName={activeBrandName}
            healthScore={String(activeHealthNumber)}
            opportunitiesCount={positiveCount}
            neutralCount={neutralCount}
            risksCount={negativeCount}
            averageSentimentScore={Number(metrics?.averageSentimentScore) || 0}
            timeline={filteredTimeline}
            newsArticles={newsArticles}
            newsAnalysis={newsAnalysis}
            recentMentions={recentMentions}
            drawerSearchQuery={drawerSearchQuery}
            setDrawerSearchQuery={setDrawerSearchQuery}
            drawerDateFilter={drawerDateFilter}
            setDrawerDateFilter={setDrawerDateFilter}
            drawerSourceFilter={drawerSourceFilter}
            setDrawerSourceFilter={setDrawerSourceFilter}
            drawerLangFilter={drawerLangFilter}
            setDrawerLangFilter={setDrawerLangFilter}
            drawerRegionFilter={drawerRegionFilter}
            setDrawerRegionFilter={setDrawerRegionFilter}
            allSources={allSources}
            allLanguages={allLanguages}
            allRegions={allRegions}
            dismissedRisks={dismissedRisks}
            setDismissedRisks={setDismissedRisks}
            resolvedRisks={resolvedRisks}
            setResolvedRisks={setResolvedRisks}
            followUpTasks={followUpTasks}
            setFollowUpTasks={setFollowUpTasks}
            newTaskInput={newTaskInput}
            setNewTaskInput={setNewTaskInput}
            checkedItems={checkedItems}
            setCheckedItems={setCheckedItems}
            showToast={(msg) => toastInfo(msg)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default Dashboard;
