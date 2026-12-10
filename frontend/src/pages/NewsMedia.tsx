import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import axios from 'axios';
import api, { cachedGet } from '../services/api';
import {
  Newspaper,
  Search,
  RefreshCw,
  ExternalLink,
  Sparkles,
  Calendar,
  Clock,
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Globe,
  User as UserIcon,
  Info,
  RotateCcw,
  Target,
  BarChart3,
} from 'lucide-react';
import {
  AnimatedCounter,
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  PageHeader,
  SearchableSelect,
  SkeletonCard,
  StaggerGroup,
  StaggerItem,
  Tooltip,
  useToast,
} from '../components/ui';
import { EASE_OUT_EXPO } from '../lib/motion';
import { useCopilotContext } from '../context/CopilotContext';

interface BrandItem {
  _id: string;
  name: string;
  website?: string;
}

interface NewsArticleItem {
  _id: string;
  brandId: string;
  brand: string;
  title: string;
  description?: string;
  contentSnippet?: string;
  publisherName?: string;
  publisherDomain?: string;
  source?: string;
  retrievalProvider?: string;
  author?: string;
  url: string;
  image?: string;
  publishedAt: string;
  fetchedAt?: string;
  analyzedAt?: string;
  isRelevant?: boolean;
  primarySubject?: boolean;
  confidence?: number;
  analysisStatus?: 'pending' | 'completed' | 'failed';
  analysisError?: string;
  analysisLimitation?: string;
  aiSummary?: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentConfidence?: number;
  riskLevel?: 'Low' | 'Medium' | 'High' | 'Critical';
  brandImpact?: string;
  topics?: string[];
  recommendedAction?: string;
}

interface NewsStats {
  totalArticles: number;
  positiveCount: number;
  negativeCount: number;
  neutralCount: number;
  pendingCount: number;
  failedCount: number;
  lastUpdatedAt: string | null;
}

interface ProviderStatus {
  name: string;
  status: string;
  fetchedCount: number;
  message?: string | null;
}

interface SyncSummary {
  fromCache?: boolean;
  newlyFetched: number;
  duplicatesSkipped: number;
  analysisFailures: number;
  mentionsInserted?: number;
  lastFetchedAt?: string | null;
}

interface NewsMediaProps {
  setActiveTab?: (tab: string) => void;
}

type DateRangeKey = '24h' | '7d' | '30d' | 'all';

const DATE_RANGE_OPTIONS: Array<{ value: DateRangeKey; label: string }> = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All available coverage' },
];

const getSentimentBadgeVariant = (s: 'positive' | 'neutral' | 'negative') => {
  if (s === 'positive') return 'positive' as const;
  if (s === 'negative') return 'negative' as const;
  return 'neutral' as const;
};

const getRiskBadgeVariant = (risk?: string) => {
  if (risk === 'Critical' || risk === 'High') return 'negative' as const;
  if (risk === 'Medium') return 'neutral' as const;
  return 'positive' as const;
};

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getPublisherInitials = (name?: string) => {
  const words = String(name || 'N').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'NW';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

const NewsMedia: React.FC<NewsMediaProps> = ({ setActiveTab }) => {
  const shouldReduceMotion = useReducedMotion();
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast();

  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [articles, setArticles] = useState<NewsArticleItem[]>([]);
  const [stats, setStats] = useState<NewsStats>({
    totalArticles: 0,
    positiveCount: 0,
    negativeCount: 0,
    neutralCount: 0,
    pendingCount: 0,
    failedCount: 0,
    lastUpdatedAt: null,
  });
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [availableSources, setAvailableSources] = useState<string[]>([]);
  const [syncSummary, setSyncSummary] = useState<SyncSummary | null>(null);

  // Filters
  const [dateRange, setDateRange] = useState<DateRangeKey>('7d');
  const [sourceFilter, setSourceFilter] = useState<string>('');
  const [sentimentFilter, setSentimentFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('');

  // Loading & Interactive Progress
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchingLatest, setFetchingLatest] = useState<boolean>(false);
  const [fetchStageLabel, setFetchStageLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [retryingArticleId, setRetryingArticleId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedArticle, setSelectedArticle] = useState<NewsArticleItem | null>(null);
  const { setSelectedArticleId } = useCopilotContext();

  useEffect(() => {
    setSelectedArticleId(selectedArticle?._id || null);
  }, [selectedArticle, setSelectedArticleId]);

  const hasLoadedBrandRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Load workspace brands once
  useEffect(() => {
    const controller = new AbortController();
    const loadBrands = async () => {
      try {
        const res = await cachedGet('/brands', { signal: controller.signal }, 8000);
        if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
          const list: BrandItem[] = res.data.data;
          setBrands(list);
          const saved = localStorage.getItem('active-brand-id');
          const match = list.find((b) => b._id === saved);
          setSelectedBrandId(match ? match._id : list[0]._id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (!axios.isCancel(err)) {
          console.error('Failed to load brands for News & Media:', err);
          setErrorMsg('Unable to load brand workspaces right now.');
          setLoading(false);
        }
      }
    };
    loadBrands();
    return () => controller.abort();
  }, []);

  // Listen to global brand selector changes
  useEffect(() => {
    const onBrandChanged = (e: Event) => {
      const nextId = (e as CustomEvent<string>).detail;
      if (nextId && nextId !== selectedBrandId) {
        setSelectedBrandId(nextId);
        setSourceFilter('');
      }
    };
    window.addEventListener('brand-changed', onBrandChanged);
    return () => window.removeEventListener('brand-changed', onBrandChanged);
  }, [selectedBrandId]);

  const loadNewsFeed = useCallback(
    async (signal?: AbortSignal) => {
      if (!selectedBrandId) return;
      const isInitialForBrand = hasLoadedBrandRef.current !== selectedBrandId;
      if (isInitialForBrand) {
        setLoading(true);
      }
      setErrorMsg('');

      try {
        const params = new URLSearchParams({
          brandId: selectedBrandId,
          dateRange,
        });
        if (sourceFilter) params.set('source', sourceFilter);
        if (sentimentFilter) params.set('sentiment', sentimentFilter);
        if (debouncedSearchQuery.trim()) params.set('search', debouncedSearchQuery.trim());

        const res = await api.get(`/news?${params.toString()}`, { signal });
        if (res.data?.success && res.data.data) {
          const payload = res.data.data;
          setArticles(payload.articles || []);
          if (payload.stats) setStats(payload.stats);
          if (Array.isArray(payload.providers) && payload.providers.length > 0) {
            setProviders(payload.providers);
          }
          const mergedSources = Array.from(
            new Set([
              ...(payload.filterOptions?.publishers || []),
              ...(payload.filterOptions?.providers || []),
            ])
          ).filter(Boolean);
          setAvailableSources(mergedSources);
          if (payload.syncSummary) setSyncSummary(payload.syncSummary);
        }
      } catch (err: unknown) {
        if (axios.isCancel(err)) return;
        const apiErr = err as { response?: { data?: { message?: string } } };
        setErrorMsg(
          apiErr.response?.data?.message ||
            'Unable to fetch news coverage right now. Please try again.'
        );
      } finally {
        if (!signal?.aborted) {
          hasLoadedBrandRef.current = selectedBrandId;
          setLoading(false);
        }
      }
    },
    [selectedBrandId, dateRange, sourceFilter, sentimentFilter, debouncedSearchQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadNewsFeed(controller.signal);
    return () => controller.abort();
  }, [loadNewsFeed]);

  // Honest step-by-step live Fetch Latest News flow
  const handleFetchLatestNews = async () => {
    if (!selectedBrandId || fetchingLatest) return;
    setFetchingLatest(true);
    setErrorMsg('');
    setFetchStageLabel('Searching news sources & analyzing stories...');

    try {
      const res = await api.post(`/news/brand/${selectedBrandId}/fetch`, { dateRange });
      if (res.data?.success && res.data.data) {
        const payload = res.data.data;
        setArticles(payload.articles || []);
        if (payload.stats) setStats(payload.stats);
        setProviders(payload.providers || []);
        const mergedSources = Array.from(
          new Set([
            ...(payload.filterOptions?.publishers || []),
            ...(payload.filterOptions?.providers || []),
          ])
        ).filter(Boolean);
        setAvailableSources(mergedSources);
        setSyncSummary(payload.syncSummary || null);

        const summary: SyncSummary = payload.syncSummary || {
          newlyFetched: 0,
          duplicatesSkipped: 0,
          analysisFailures: 0,
        };

        setFetchStageLabel('News feed updated');

        if (summary.newlyFetched > 0) {
          toastSuccess(
            'News feed updated',
            `${summary.newlyFetched} new article(s) saved (${summary.duplicatesSkipped} duplicate(s) skipped${
              summary.analysisFailures > 0 ? `, ${summary.analysisFailures} analysis issue(s)` : ''
            }).`
          );
        } else if (summary.duplicatesSkipped > 0) {
          toastInfo(
            'Already up to date',
            `0 new articles found; ${summary.duplicatesSkipped} existing article(s) skipped.`
          );
        } else {
          toastInfo(
            'Check complete',
            'No new articles matched this brand in the selected timeframe.'
          );
        }

        window.dispatchEvent(new CustomEvent('refetch-notifications'));
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      const msg = apiErr.response?.data?.message || 'Unable to fetch latest news right now.';
      setErrorMsg(msg);
      toastError('News fetch failed', msg);
    } finally {
      setFetchingLatest(false);
      setTimeout(() => setFetchStageLabel(''), 2500);
    }
  };

  const handleRetryArticleAnalysis = async (article: NewsArticleItem) => {
    if (!selectedBrandId) return;
    setRetryingArticleId(article._id);
    try {
      const res = await api.post(
        `/news/brand/${selectedBrandId}/articles/${article._id}/retry-analysis`
      );
      if (res.data?.success && res.data.data) {
        const updated: NewsArticleItem = res.data.data;
        setArticles((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
        if (selectedArticle?._id === updated._id) {
          setSelectedArticle(updated);
        }
        toastSuccess('Gemini analysis completed');
        loadNewsFeed();
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Analysis still unavailable',
        apiErr.response?.data?.message || 'Gemini API request failed. Please try again shortly.'
      );
    } finally {
      setRetryingArticleId(null);
    }
  };

  const handleBrandChange = (nextId: string) => {
    setSelectedBrandId(nextId);
    setSourceFilter('');
    setSentimentFilter('');
    setSearchQuery('');
    localStorage.setItem('active-brand-id', nextId);
    window.dispatchEvent(new CustomEvent('brand-changed', { detail: nextId }));
  };

  const brandOptions = useMemo(
    () => brands.map((b) => ({ value: b._id, label: b.name })),
    [brands]
  );

  const activeBrand = useMemo(
    () => brands.find((b) => b._id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  const providerIssues = providers.filter(
    (p) => p.status === 'unconfigured' || p.status === 'auth_error' || p.status === 'rate_limited' || p.status === 'error'
  );

  if (brands.length === 0 && !loading) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="No monitored brand selected"
        description="Create a brand workspace first to track live press coverage, RSS feeds, and Gemini reputation analysis."
        action={
          setActiveTab ? (
            <Button variant="primary" size="md" onClick={() => setActiveTab('brands')}>
              Add Your First Brand
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-6 text-[#111827]">
      {/* Page Header */}
      <PageHeader
        title="News & Media"
        description="Discover the latest stories shaping your brand."
        badge={
          stats.lastUpdatedAt ? (
            <Badge variant="purple" dot>
              Updated {formatDateTime(stats.lastUpdatedAt)}
            </Badge>
          ) : (
            <Badge variant="muted">Live Multi-Source Feed</Badge>
          )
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
              loading={fetchingLatest}
              leftIcon={<RefreshCw className={`h-4 w-4 ${fetchingLatest ? 'animate-spin' : ''}`} />}
              onClick={handleFetchLatestNews}
            >
              {fetchingLatest ? 'Fetching News...' : 'Fetch Latest News'}
            </Button>
          </div>
        }
      />

      {/* Live Fetch Progress / Provider Status Strip */}
      <AnimatePresence>
        {(fetchingLatest || fetchStageLabel || syncSummary || providerIssues.length > 0) && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            className="space-y-2.5"
          >
            {(fetchingLatest || fetchStageLabel) && (
              <div className="rounded-2xl bg-[#EDE9FE]/65 border border-[#DDD6FE] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 font-semibold text-[#4F46E5]">
                  {fetchingLatest ? (
                    <RefreshCw className="h-4 w-4 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-[#0D9488] shrink-0" />
                  )}
                  <span>{fetchStageLabel}</span>
                </div>
                {!fetchingLatest && syncSummary && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B] font-medium">
                    <span>New: <strong className="text-[#111827]">{syncSummary.newlyFetched}</strong></span>
                    <span>• Duplicates skipped: <strong className="text-[#111827]">{syncSummary.duplicatesSkipped}</strong></span>
                    {syncSummary.analysisFailures > 0 && (
                      <span className="text-[#E11D48]">
                        • Analysis pending/failed: <strong>{syncSummary.analysisFailures}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {providerIssues.length > 0 && (
              <div className="rounded-2xl bg-[#FFFBEB] border border-[#D97706]/25 px-4 py-3 text-xs text-[#92400E] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0" />
                  <span>
                    {providerIssues
                      .map((p) => `${p.name}: ${p.message || p.status}`)
                      .join(' · ')}
                  </span>
                </div>
                <span className="text-[11px] font-semibold">
                  Active RSS &amp; cached coverage remain available.
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {errorMsg && (
        <div className="rounded-2xl bg-[#FFE4E6]/65 border border-[#FECDD3] px-4 py-3 text-xs font-semibold text-[#BE123C] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4 Real-Data Overview KPI Cards */}
      <StaggerGroup animateImmediately className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem hoverLift>
          <Card padding="md" className="h-full flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Total News Articles</span>
              <span className="h-8 w-8 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
                <Newspaper className="h-4 w-4" />
              </span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827] tabular-nums">
              <AnimatedCounter value={stats.totalArticles} />
            </p>
            <p className="text-[11px] text-[#64748B]">
              Stored for {activeBrand?.name || 'brand'} in selected timeframe
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card padding="md" className="h-full flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Positive Coverage</span>
              <span className="h-8 w-8 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F766E] tabular-nums">
              <AnimatedCounter value={stats.positiveCount} />
            </p>
            <p className="text-[11px] text-[#64748B]">Favorable brand &amp; product press</p>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card padding="md" className="h-full flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Negative Coverage</span>
              <span className="h-8 w-8 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center">
                <ShieldAlert className="h-4 w-4" />
              </span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#BE123C] tabular-nums">
              <AnimatedCounter value={stats.negativeCount} />
            </p>
            <p className="text-[11px] text-[#64748B]">Critical, regulatory, or risk stories</p>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card padding="md" className="h-full flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Neutral Coverage</span>
              <span className="h-8 w-8 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
                <BarChart3 className="h-4 w-4" />
              </span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#B45309] tabular-nums">
              <AnimatedCounter value={stats.neutralCount} />
            </p>
            <p className="text-[11px] text-[#64748B]">Informational &amp; industry reporting</p>
          </Card>
        </StaggerItem>
      </StaggerGroup>

      {/* Filter Controls Bar */}
      <Card padding="md" className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search headlines, publishers, AI topics..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-sm text-[#111827] placeholder-[#94A3B8] outline-none transition-all focus:bg-white focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/15"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Date range filter"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by source or publisher"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="">All Publishers &amp; Providers</option>
              {availableSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by sentiment"
              value={sentimentFilter}
              onChange={(e) => setSentimentFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="">All Sentiments</option>
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
              <option value="negative">Negative</option>
            </select>
          </div>
        </div>

        {/* Connected Providers Attribution Bar */}
        {providers.length > 0 && (
          <div className="pt-2.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#111827]">Retrieval Providers:</span>
              {providers.map((p) => (
                <Badge
                  key={p.name}
                  variant={p.status === 'connected' ? 'positive' : 'neutral'}
                  size="sm"
                  dot
                >
                  {p.name} ({p.fetchedCount})
                </Badge>
              ))}
            </div>
            {(sourceFilter || sentimentFilter || searchQuery || dateRange !== '7d') && (
              <button
                type="button"
                onClick={() => {
                  setSourceFilter('');
                  setSentimentFilter('');
                  setSearchQuery('');
                  setDateRange('7d');
                }}
                className="font-semibold text-[#635BFF] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </Card>

      {/* News Feed Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <SkeletonCard key={n} />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <EmptyState
          icon={<Newspaper className="h-7 w-7" />}
          title="No recent news found for this brand"
          description="No recent news found for this brand. Try a wider date range or fetch again."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="primary"
                size="md"
                loading={fetchingLatest}
                leftIcon={<RefreshCw className="h-4 w-4" />}
                onClick={handleFetchLatestNews}
              >
                Fetch Latest News
              </Button>
              {dateRange !== '30d' && dateRange !== 'all' && (
                <Button variant="secondary" size="md" onClick={() => setDateRange('30d')}>
                  Try Last 30 Days
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <StaggerGroup animateImmediately speed="fast" className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {articles.map((art) => {
            const hasImage = Boolean(art.image && !brokenImages[art._id]);
            const publisher = art.publisherName || art.source || 'News Publisher';
            const isFailed = art.analysisStatus === 'failed';
            const isPending = art.analysisStatus === 'pending';

            return (
              <StaggerItem key={art._id} hoverLift>
                <Card
                  padding="none"
                  className="h-full overflow-hidden flex flex-col justify-between border-[#E2E8F0] hover:border-[#C4B5FD] transition-colors"
                >
                  <div>
                    {/* Thumbnail or Editorial Publisher Header Banner */}
                    {hasImage ? (
                      <div className="relative h-44 w-full bg-[#F7F8FC] overflow-hidden border-b border-[#E2E8F0]">
                        <img
                          src={art.image}
                          alt={art.title}
                          loading="lazy"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [art._id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                        />
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <Badge variant={getSentimentBadgeVariant(art.sentiment)} dot size="sm">
                            {art.sentiment}
                          </Badge>
                          {art.riskLevel && (
                            <Badge variant={getRiskBadgeVariant(art.riskLevel)} size="sm">
                              {art.riskLevel} Risk
                            </Badge>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#EDE9FE] to-[#DBEAFE] text-[#635BFF] font-bold text-xs flex items-center justify-center shrink-0">
                            {getPublisherInitials(publisher)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#111827] truncate">{publisher}</p>
                            <p className="text-[11px] text-[#64748B] truncate">
                              {art.publisherDomain || art.retrievalProvider || 'News source'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge variant={getSentimentBadgeVariant(art.sentiment)} dot size="sm">
                            {art.sentiment}
                          </Badge>
                          {art.riskLevel && (
                            <Badge variant={getRiskBadgeVariant(art.riskLevel)} size="sm">
                              {art.riskLevel}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="p-5 pt-3.5 space-y-3">
                      {/* Publisher & Attribution Row (shown when image took top slot) */}
                      {hasImage && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-[#111827] truncate">{publisher}</span>
                            {art.publisherDomain && (
                              <span className="text-[#64748B] truncate">
                                ({art.publisherDomain})
                              </span>
                            )}
                          </div>
                          <Badge variant="muted" size="sm">
                            via {art.retrievalProvider || 'NewsAPI'}
                          </Badge>
                        </div>
                      )}

                      {!hasImage && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                          <Badge variant="muted" size="sm">
                            via {art.retrievalProvider || 'News Feed'}
                          </Badge>
                          {art.author && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                              <UserIcon className="h-3 w-3" />
                              {art.author}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Genuine Headline */}
                      <h3 className="font-display text-base font-bold text-[#111827] leading-snug line-clamp-2">
                        {art.title}
                      </h3>

                      {/* Date & Collection Metadata */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-[#635BFF]" />
                          Published {formatDateTime(art.publishedAt)}
                        </span>
                        {art.fetchedAt && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Collected {formatDateTime(art.fetchedAt)}
                          </span>
                        )}
                      </div>

                      {/* Article Description or Feed Note */}
                      {art.description ? (
                        <p className="text-xs text-[#64748B] leading-relaxed line-clamp-3">
                          {art.description}
                        </p>
                      ) : (
                        <p className="text-xs text-[#94A3B8] italic">
                          Publisher RSS feed supplied the headline without a full summary.
                        </p>
                      )}

                      {/* AI Reputation Insight Callout */}
                      {isFailed || isPending ? (
                        <div className="rounded-xl bg-[#FFFBEB] border border-[#D97706]/25 p-3 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 text-[#92400E] min-w-0">
                            <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0" />
                            <span className="truncate">
                              {isFailed
                                ? 'AI analysis failed — original story preserved'
                                : 'AI analysis pending'}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="xs"
                            loading={retryingArticleId === art._id}
                            leftIcon={<RotateCcw className="h-3 w-3" />}
                            onClick={() => handleRetryArticleAnalysis(art)}
                          >
                            Retry Analysis
                          </Button>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#635BFF] inline-flex items-center gap-1">
                              <Sparkles className="h-3 w-3" />
                              AI Reputation Insight
                            </span>
                            {typeof art.confidence === 'number' && art.confidence > 0 && (
                              <Tooltip content="Gemini brand relevance confidence">
                                <span className="text-[10px] font-semibold text-[#64748B] tabular-nums">
                                  {art.confidence}% relevance
                                </span>
                              </Tooltip>
                            )}
                          </div>
                          <p className="text-xs text-[#111827] leading-relaxed line-clamp-2">
                            {art.brandImpact || art.aiSummary || 'Analyzed for brand impact.'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Actions (No social Reply button!) */}
                  <div className="px-5 py-3.5 bg-[#FAFBFD] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={art.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#635BFF] hover:text-[#4F46E5] hover:underline"
                    >
                      <span>Read Original Article</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>

                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      leftIcon={<Sparkles className="h-3.5 w-3.5 text-[#635BFF]" />}
                      onClick={() => setSelectedArticle(art)}
                    >
                      View AI Analysis
                    </Button>
                  </div>
                </Card>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      )}

      {/* Detailed AI Analysis Drawer */}
      <Drawer
        open={Boolean(selectedArticle)}
        onClose={() => setSelectedArticle(null)}
        title="AI Article Analysis"
        subtitle={
          selectedArticle
            ? `${selectedArticle.publisherName || selectedArticle.source || 'News'} · via ${
                selectedArticle.retrievalProvider || 'News Feed'
              }`
            : undefined
        }
        icon={<Sparkles className="h-4.5 w-4.5" />}
        size="lg"
      >
        {selectedArticle && (
          <div className="space-y-5">
            {/* Headline & Source Attribution */}
            <div className="space-y-2.5 pb-4 border-b border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={getSentimentBadgeVariant(selectedArticle.sentiment)} dot size="sm">
                  Sentiment: {selectedArticle.sentiment}
                </Badge>
                {selectedArticle.riskLevel && (
                  <Badge variant={getRiskBadgeVariant(selectedArticle.riskLevel)} size="sm">
                    Risk: {selectedArticle.riskLevel}
                  </Badge>
                )}
                {typeof selectedArticle.sentimentConfidence === 'number' &&
                  selectedArticle.sentimentConfidence > 0 && (
                    <Badge variant="purple" size="sm">
                      {Math.round(selectedArticle.sentimentConfidence * 100)}% confidence
                    </Badge>
                  )}
              </div>

              <h3 className="font-display text-lg font-bold text-[#111827] leading-snug">
                {selectedArticle.title}
              </h3>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1 font-medium text-[#111827]">
                  <Globe className="h-3.5 w-3.5 text-[#635BFF]" />
                  {selectedArticle.publisherName || selectedArticle.source}
                  {selectedArticle.publisherDomain ? ` (${selectedArticle.publisherDomain})` : ''}
                </span>
                {selectedArticle.author && (
                  <span className="inline-flex items-center gap-1">
                    <UserIcon className="h-3.5 w-3.5" />
                    {selectedArticle.author}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDateTime(selectedArticle.publishedAt)}
                </span>
              </div>
            </div>

            {/* Data Scope / Limitation Note */}
            {selectedArticle.analysisLimitation && (
              <div className="rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#64748B]">
                <Info className="h-4 w-4 text-[#635BFF] shrink-0 mt-0.5" />
                <span>{selectedArticle.analysisLimitation}</span>
              </div>
            )}

            {/* Failure State inside Drawer */}
            {selectedArticle.analysisStatus === 'failed' ||
            selectedArticle.analysisStatus === 'pending' ? (
              <div className="rounded-2xl bg-[#FFFBEB] border border-[#D97706]/25 p-4 space-y-3 text-xs">
                <p className="font-bold text-[#92400E]">
                  {selectedArticle.analysisStatus === 'failed'
                    ? 'Gemini analysis did not complete for this article.'
                    : 'Gemini analysis is pending for this article.'}
                </p>
                {selectedArticle.analysisError && (
                  <p className="text-[#92400E]">{selectedArticle.analysisError}</p>
                )}
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={retryingArticleId === selectedArticle._id}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => handleRetryArticleAnalysis(selectedArticle)}
                >
                  Retry Gemini Analysis
                </Button>
              </div>
            ) : (
              <>
                {/* AI Summary */}
                <div className="rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] p-4 space-y-1.5">
                  <span className="text-xs font-bold text-[#635BFF] uppercase tracking-wider block">
                    AI News Summary
                  </span>
                  <p className="text-sm text-[#111827] leading-relaxed">
                    {selectedArticle.aiSummary ||
                      selectedArticle.description ||
                      selectedArticle.title}
                  </p>
                </div>

                {/* Impact & Recommended Action */}
                <div className="grid grid-cols-1 gap-3.5">
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1.5">
                    <span className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                      <TrendingUp className="h-4 w-4 text-[#635BFF]" />
                      Potential Reputation Impact
                    </span>
                    <p className="text-xs text-[#64748B] leading-relaxed">
                      {selectedArticle.brandImpact ||
                        'Routine coverage with low immediate reputation volatility.'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#EDE9FE]/35 border border-[#DDD6FE] p-4 space-y-1.5">
                    <span className="text-xs font-bold text-[#4F46E5] flex items-center gap-1.5">
                      <Target className="h-4 w-4 text-[#635BFF]" />
                      Recommended Action
                    </span>
                    <p className="text-xs text-[#111827] leading-relaxed font-medium">
                      {selectedArticle.recommendedAction ||
                        'Continue monitoring follow-up coverage across news channels.'}
                    </p>
                  </div>
                </div>

                {/* Key Topics */}
                {selectedArticle.topics && selectedArticle.topics.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#111827] block">Important Topics</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedArticle.topics.map((topic) => (
                        <Badge key={topic} variant="purple" size="sm">
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Metadata & Original Source Link */}
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div className="text-[11px] text-[#64748B]">
                Retrieved via <strong className="text-[#111827]">{selectedArticle.retrievalProvider || 'NewsAPI'}</strong>
                {selectedArticle.fetchedAt
                  ? ` · Stored ${formatDateTime(selectedArticle.fetchedAt)}`
                  : ''}
              </div>

              <a
                href={selectedArticle.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#635BFF] hover:bg-[#4F46E5] text-white text-xs font-semibold transition-colors shadow-xs"
              >
                <span>Read Original Article</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default NewsMedia;
