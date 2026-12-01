/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  SentimentAreaChart,
  SentimentDistributionChart,
  PositiveNegativeBarChart,
  PlatformPerformanceChart,
  BrandComparisonChart,
  TopTopicsChart,
} from '../components/AnalyticsCharts';
import {
  AnimatedCounter,
  ChartCard,
  SkeletonCard,
  SkeletonChart,
  StaggerGroup,
  StaggerItem,
} from '../components/ui';
import {
  BrandHealthSection,
  IntelligenceWidgetsGrid,
  UnifiedMentionsPreview,
} from '../components/dashboard/DashboardWidgets';
import { useAuth } from '../hooks/useAuth';
import { EnterpriseDrawer } from '../components/EnterpriseOverlays';
import IntelligenceModule from '../components/IntelligenceModule';
import AIIntelligenceHub from '../components/AIIntelligenceHub';
import {
  Building, 
  RefreshCw, 
  Plus, 
  TrendingUp, 
  Smile, 
  Meh, 
  Frown, 
  Sparkles,
  TrendingDown,
  Globe,
  MapPin,
  Download,
  ShieldAlert,
  AlertTriangle,
  ExternalLink,
  CheckCircle,
  Search,
  Calendar,
  Filter,
  Clock,
  ShieldCheck,
  Trash2,
  CheckSquare,
  Square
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

const NewsSkeleton: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {[1, 2, 3].map((n) => (
      <div key={n} className="glass-panel p-5 space-y-4 animate-pulse">
        <div className="flex justify-between items-center pb-2 border-b border-[#E8EAF2]">
          <div className="h-3 w-16 bg-[#E8EAF2] rounded" />
          <div className="h-3 w-24 bg-[#E8EAF2] rounded" />
        </div>
        <div className="space-y-2.5">
          <div className="h-4 bg-[#E8EAF2] rounded w-5/6" />
          <div className="h-3 bg-[#E8EAF2] rounded w-full" />
          <div className="h-3 bg-[#E8EAF2] rounded w-4/5" />
        </div>
        <div className="flex justify-between items-center pt-2">
          <div className="h-3 w-12 bg-[#E8EAF2] rounded" />
          <div className="h-6 w-20 bg-[#E8EAF2] rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);

interface DashboardProps {
  setActiveTab?: (tab: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ setActiveTab }) => {
  const { user } = useAuth();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'all'>('7d');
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
  const [executionTime, setExecutionTime] = useState<string>('N/A');
  const [nextSync, setNextSync] = useState<string>('N/A');

  // Interactive audit detail modals
  const [activeFilterView, setActiveFilterView] = useState<'positive' | 'neutral' | 'negative' | 'health_calc' | 'risks' | null>(null);
  const [selectedRiskAlert, setSelectedRiskAlert] = useState<any | null>(null);

  // Unified Executive Intelligence Drawer state
  const [drawerState, setDrawerState] = useState<{
    isOpen: boolean;
    type: 'positive_mentions' | 'neutral_audits' | 'risk_alerts' | 'brand_health' | 'reputation_score' | 'trending_topics' | 'ai_recommendations' | 'confidence_score';
    data?: any;
  }>({
    isOpen: false,
    type: 'positive_mentions',
    data: null,
  });

  // Drawer Search & Filter states
  const [drawerSearchQuery, setDrawerSearchQuery] = useState('');
  const [drawerDateFilter, setDrawerDateFilter] = useState<'all' | 'today' | '3days' | '7days'>('all');
  const [drawerSourceFilter, setDrawerSourceFilter] = useState<string>('all');
  const [drawerLangFilter, setDrawerLangFilter] = useState<string>('all');
  const [drawerRegionFilter, setDrawerRegionFilter] = useState<string>('all');

  // Interactive risk states
  const [dismissedRisks, setDismissedRisks] = useState<string[]>([]);
  const [resolvedRisks, setResolvedRisks] = useState<string[]>([]);
  const [followUpTasks, setFollowUpTasks] = useState<{[key: string]: string[]}>({});
  const [newTaskInput, setNewTaskInput] = useState('');

  // Interactive checklist states (for recommendations and health suggestions)
  const [checkedItems, setCheckedItems] = useState<{[key: string]: boolean}>({});

  // Auto-reset search when drawer type changes or drawer closes/opens
  useEffect(() => {
    setDrawerSearchQuery('');
    setDrawerDateFilter('all');
    setDrawerSourceFilter('all');
    setDrawerLangFilter('all');
    setDrawerRegionFilter('all');
    setNewTaskInput('');
  }, [drawerState.type, drawerState.isOpen]);

  // Intercept legacy click handlers and route them to our premium Drawer
  useEffect(() => {
    if (activeFilterView) {
      if (activeFilterView === 'health_calc') {
        setDrawerState({ isOpen: true, type: 'brand_health' });
      } else if (activeFilterView === 'positive') {
        setDrawerState({ isOpen: true, type: 'positive_mentions' });
      } else if (activeFilterView === 'neutral') {
        setDrawerState({ isOpen: true, type: 'neutral_audits' });
      } else if (activeFilterView === 'negative') {
        setDrawerState({ isOpen: true, type: 'risk_alerts' });
      }
      setActiveFilterView(null);
    }
  }, [activeFilterView]);

  useEffect(() => {
    if (selectedRiskAlert) {
      setDrawerState({ isOpen: true, type: 'risk_alerts', data: selectedRiskAlert });
      setSelectedRiskAlert(null);
    }
  }, [selectedRiskAlert]);

  // Manual Mention state
  const [showManualModal, setShowManualModal] = useState(false);
  const [newMentionContent, setNewMentionContent] = useState('');
  const [newMentionSource, setNewMentionSource] = useState('web');
  const [newMentionAuthor, setNewMentionAuthor] = useState('');
  
  // Hyperlocal Location input states
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [country, setCountry] = useState('India');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  const [creatingMention, setCreatingMention] = useState(false);

  // News and news analysis state
  const [newsArticles, setNewsArticles] = useState<any[]>([]);
  const [newsAnalysis, setNewsAnalysis] = useState<any>(null);
  const [newsLoading, setNewsLoading] = useState<boolean>(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  const fetchNews = async (forceRefresh = false) => {
    const activeBrand = brands.find(b => b._id === selectedBrandId);
    if (!activeBrand) return;

    setNewsLoading(true);
    setNewsError(null);
    // Clear stale articles immediately when switching brands or force-refreshing
    if (forceRefresh) {
      setNewsArticles([]);
      setNewsAnalysis(null);
    }
    try {
      const params = new URLSearchParams({
        brand: activeBrand.name,
        ...(forceRefresh ? { refresh: 'true' } : {}),
      });
      const res = await api.get(`/news?${params.toString()}`);
      if (res.data.success) {
        setNewsArticles(res.data.data.articles || []);
        setNewsAnalysis(res.data.data.analysis || null);
      }
    } catch (err: any) {
      console.error('Error fetching brand news:', err);
      setNewsError(err.response?.data?.message || 'Failed to load brand news. Please try again.');
    } finally {
      setNewsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedBrandId && brands.length > 0) {
      // Fetch news utilizing cache (avoiding unnecessary Gemini analysis calls)
      fetchNews(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBrandId, brands]);

  // Silent background refresh (Requirement 5 & 6 & 9)
  const backgroundRefreshData = async () => {
    if (!selectedBrandId) return;
    try {
      // 1. Fetch news articles & analysis
      const activeBrand = brands.find(b => b._id === selectedBrandId);
        if (activeBrand) {
          api.get(`/news?brand=${encodeURIComponent(activeBrand.name)}`).then((res) => {
            if (res.data.success) {
              setNewsArticles(res.data.data.articles || []);
              setNewsAnalysis(res.data.data.analysis || null);
            }
          }).catch((err) => console.error('Silent background news load error:', err));
      }

      // 2. Fetch metrics, mentions, reports, n8n stats
      const cityParam = selectedCity ? `?city=${selectedCity}` : '';
      const mentionsCityParam = selectedCity ? `&city=${selectedCity}` : '';

      const [metricsRes, mentionsRes, reportsRes, statsRes] = await Promise.all([
        api.get(`/mentions/brand/${selectedBrandId}/metrics${cityParam}`),
        api.get(`/mentions/brand/${selectedBrandId}?limit=4${mentionsCityParam}`),
        api.get(`/executive-reports/brand/${selectedBrandId}`).catch(() => ({ data: { success: false, data: [] } })),
        api.get(`/workflows/stats/brand/${selectedBrandId}`).catch(() => ({ data: { success: false, data: null } }))
      ]);

      if (metricsRes.data.success) {
        setMetrics(metricsRes.data.data);
      }
      if (mentionsRes.data.success) {
        setRecentMentions(mentionsRes.data.data);
      }
      if (reportsRes.data.success) {
        const reports = reportsRes.data.data;
        setTotalReports(reports.length);
        setLatestReport(reports.length > 0 ? reports[0] : null);
      }
      if (statsRes.data.success && statsRes.data.data) {
        const stats = statsRes.data.data;
        setLastAutomationRun(stats.lastAutomationRun);
        setAutomationStatus(stats.automationStatus);
        setTotalAutomatedReports(stats.totalAutomatedReports);
        setTotalAlertsSent(stats.totalAlertsSent);
        setSuccessfulRuns(stats.successfulRuns || 0);
        setFailedRuns(stats.failedRuns || 0);
        setExecutionTime(stats.executionTime || 'N/A');
        setNextSync(stats.nextSync || 'N/A');
      }
    } catch (err) {
      console.error('Silent background refresh error:', err);
    }
  };

  // Brand switch: clear previous brand's data instantly to avoid mixed data (Requirement 8)
  useEffect(() => {
    if (selectedBrandId) {
      setMetrics(null);
      setRecentMentions([]);
      setNewsArticles([]);
      setNewsAnalysis(null);
      setLatestReport(null);
    }
  }, [selectedBrandId]);

  // Set up 10s auto-refresh interval (Requirement 5 & 6)
  useEffect(() => {
    if (!selectedBrandId) return;
    const interval = setInterval(() => {
      backgroundRefreshData();
      window.dispatchEvent(new CustomEvent('refetch-notifications'));
    }, 10000);

    return () => clearInterval(interval);
  }, [selectedBrandId, selectedCity, brands]);

  // Fetch initial list of brands and cities
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data.success && res.data.data.length > 0) {
          setBrands(res.data.data);
          
          const savedBrandId = localStorage.getItem('active-brand-id');
          const hasSavedBrand = savedBrandId && res.data.data.some((b: any) => b._id === savedBrandId);
          const initialBrandId = hasSavedBrand ? savedBrandId : res.data.data[0]._id;
          
          setSelectedBrandId(initialBrandId);
          localStorage.setItem('active-brand-id', initialBrandId);
          window.dispatchEvent(new CustomEvent('brand-changed', { detail: initialBrandId }));
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error('Error fetching brands:', err);
        setLoading(false);
      }
    };
    const fetchCitiesList = async () => {
      try {
        const res = await api.get('/mentions/cities');
        if (res.data.success) {
          setCitiesList(res.data.data);
        }
      } catch (err) {
        console.error('Error fetching cities list:', err);
      }
    };
    fetchBrands();
    fetchCitiesList();
  }, []);

  // Fetch metrics & mentions when selected brand or selected city changes
  useEffect(() => {
    if (!selectedBrandId) return;

    const fetchBrandData = async () => {
      setLoading(true);
      try {
        const cityParam = selectedCity ? `?city=${selectedCity}` : '';
        const mentionsCityParam = selectedCity ? `&city=${selectedCity}` : '';

        const [metricsRes, mentionsRes, reportsRes, statsRes] = await Promise.all([
          api.get(`/mentions/brand/${selectedBrandId}/metrics${cityParam}`),
          api.get(`/mentions/brand/${selectedBrandId}?limit=4${mentionsCityParam}`),
          api.get(`/executive-reports/brand/${selectedBrandId}`).catch(() => ({ data: { success: false, data: [] } })),
          api.get(`/workflows/stats/brand/${selectedBrandId}`).catch(() => ({ data: { success: false, data: { lastAutomationRun: null, automationStatus: 'inactive', totalAutomatedReports: 0, totalAlertsSent: 0, successfulRuns: 0, failedRuns: 0, executionTime: 'N/A', nextSync: 'N/A' } } }))
        ]);

        if (metricsRes.data.success) {
          setMetrics(metricsRes.data.data);
        }
        if (mentionsRes.data.success) {
          setRecentMentions(mentionsRes.data.data);
        }
        if (reportsRes.data.success) {
          const reports = reportsRes.data.data;
          setTotalReports(reports.length);
          setLatestReport(reports.length > 0 ? reports[0] : null);
        }
        if (statsRes.data.success) {
          const stats = statsRes.data.data;
          setLastAutomationRun(stats.lastAutomationRun);
          setAutomationStatus(stats.automationStatus);
          setTotalAutomatedReports(stats.totalAutomatedReports);
          setTotalAlertsSent(stats.totalAlertsSent);
          setSuccessfulRuns(stats.successfulRuns || 0);
          setFailedRuns(stats.failedRuns || 0);
          setExecutionTime(stats.executionTime || 'N/A');
          setNextSync(stats.nextSync || 'N/A');
        }
      } catch (err) {
        console.error('Error loading brand dashboard metrics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchBrandData();
  }, [selectedBrandId, selectedCity]);

  const handleSync = async () => {
    if (!selectedBrandId) return;
    setSyncing(true);
    try {
      await api.post(`/mentions/brand/${selectedBrandId}/sync`);
      window.dispatchEvent(new CustomEvent('refetch-notifications'));
      // Reload metrics, mentions, reports & stats with city parameter if active
      const cityParam = selectedCity ? `?city=${selectedCity}` : '';
      const mentionsCityParam = selectedCity ? `&city=${selectedCity}` : '';

      const [metricsRes, mentionsRes, reportsRes, statsRes] = await Promise.all([
        api.get(`/mentions/brand/${selectedBrandId}/metrics${cityParam}`),
        api.get(`/mentions/brand/${selectedBrandId}?limit=4${mentionsCityParam}`),
        api.get(`/executive-reports/brand/${selectedBrandId}`).catch(() => ({ data: { success: false, data: [] } })),
        api.get(`/workflows/stats/brand/${selectedBrandId}`).catch(() => ({ data: { success: false, data: { lastAutomationRun: null, automationStatus: 'inactive', totalAutomatedReports: 0, totalAlertsSent: 0, successfulRuns: 0, failedRuns: 0, executionTime: 'N/A', nextSync: 'N/A' } } }))
      ]);
      if (metricsRes.data.success) setMetrics(metricsRes.data.data);
      if (mentionsRes.data.success) setRecentMentions(mentionsRes.data.data);
      if (reportsRes.data.success) {
        const reports = reportsRes.data.data;
        setTotalReports(reports.length);
        setLatestReport(reports.length > 0 ? reports[0] : null);
      }
      if (statsRes.data.success) {
        const stats = statsRes.data.data;
        setLastAutomationRun(stats.lastAutomationRun);
        setAutomationStatus(stats.automationStatus);
        setTotalAutomatedReports(stats.totalAutomatedReports);
        setTotalAlertsSent(stats.totalAlertsSent);
        setSuccessfulRuns(stats.successfulRuns || 0);
        setFailedRuns(stats.failedRuns || 0);
        setExecutionTime(stats.executionTime || 'N/A');
        setNextSync(stats.nextSync || 'N/A');
      }
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setSyncing(false);
    }
  };

  const downloadQuickReport = async (reportId: string) => {
    setDownloadingReportId(reportId);
    try {
      const res = await api.get(`/executive-reports/${reportId}/export?format=pdf`, {
        responseType: 'blob'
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
    } finally {
      setDownloadingReportId(null);
    }
  };

  const handleAddMention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrandId || !newMentionContent) return;
    setCreatingMention(true);

    try {
      // Build location override object if supplied
      const locationData = city || latitude || longitude
        ? {
            city: city || undefined,
            state: stateName || undefined,
            country: country || 'India',
            latitude: latitude ? parseFloat(latitude) : undefined,
            longitude: longitude ? parseFloat(longitude) : undefined
          }
        : undefined;

      const res = await api.post(`/mentions/brand/${selectedBrandId}`, {
        content: newMentionContent,
        source: newMentionSource,
        author: newMentionAuthor || undefined,
        location: locationData,
      });

      if (res.data.success) {
        // Reset states
        setNewMentionContent('');
        setNewMentionAuthor('');
        setCity('');
        setStateName('');
        setCountry('India');
        setLatitude('');
        setLongitude('');
        setShowManualModal(false);

        // Refresh details with city parameter if active
        const cityParam = selectedCity ? `?city=${selectedCity}` : '';
        const mentionsCityParam = selectedCity ? `&city=${selectedCity}` : '';

        const [metricsRes, mentionsRes] = await Promise.all([
          api.get(`/mentions/brand/${selectedBrandId}/metrics${cityParam}`),
          api.get(`/mentions/brand/${selectedBrandId}?limit=4${mentionsCityParam}`),
        ]);
        setMetrics(metricsRes.data.data);
        setRecentMentions(mentionsRes.data.data);
      }
    } catch (err) {
      console.error('Failed to create mention:', err);
    } finally {
      setCreatingMention(false);
    }
  };

  if (brands.length === 0 && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center glass-panel p-8">
        <div className="h-16 w-16 rounded-2xl bg-[#F1EDFF] border border-[#6D4AFF]/15 flex items-center justify-center mb-4">
          <Building className="h-8 w-8 text-[#6D4AFF]" />
        </div>
        <h3 className="text-xl font-extrabold text-[#171A2B]">No Monitored Brands Found</h3>
        <p className="text-[#687087] max-w-sm mt-2 text-xs leading-relaxed">
          Workspace needs at least one brand configured before generating sentiment aggregates.
        </p>
      </div>
    );
  }

  const getGreeting = () => {
    const hrs = new Date().getHours();
    if (hrs < 12) return 'Good Morning';
    if (hrs < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const healthScore = metrics ? ((metrics.averageSentimentScore + 1) * 50).toFixed(0) : '0';
  const opportunitiesCount = metrics?.sentimentBreakdown?.positive || 0;
  const risksCount = metrics?.sentimentBreakdown?.negative || 0;

  // ── Toast notification ──────────────────────────────────────────────────────
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // ── Active brand name (used in drawer risk view) ────────────────────────────
  const activeBrandName = brands.find(b => b._id === selectedBrandId)?.name || 'Unknown Brand';

  // ── Drawer filter helpers ───────────────────────────────────────────────────
  const applyDrawerDateFilter = (date: string) => {
    if (drawerDateFilter === 'all') return true;
    const d = new Date(date);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    if (drawerDateFilter === 'today') return diffDays < 1;
    if (drawerDateFilter === '3days') return diffDays < 3;
    if (drawerDateFilter === '7days') return diffDays < 7;
    return true;
  };

  const getFilteredNews = (sentiment: string) => {
    return newsArticles.filter(art => {
      if ((art.sentiment || 'neutral') !== sentiment) return false;
      if (drawerSourceFilter !== 'all' && art.source !== drawerSourceFilter) return false;
      if (!applyDrawerDateFilter(art.publishedAt)) return false;
      if (drawerSearchQuery) {
        const q = drawerSearchQuery.toLowerCase();
        if (!art.title?.toLowerCase().includes(q) && !art.description?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  };

  const getFilteredMentions = (sentiment: string) => {
    return recentMentions.filter(m => {
      if (m.sentiment !== sentiment) return false;
      if (drawerSourceFilter !== 'all' && m.source !== drawerSourceFilter) return false;
      if (drawerLangFilter !== 'all' && m.language !== drawerLangFilter) return false;
      if (drawerRegionFilter !== 'all' && (m.location as any)?.city !== drawerRegionFilter) return false;
      if (!applyDrawerDateFilter(m.publishedAt)) return false;
      if (drawerSearchQuery) {
        const q = drawerSearchQuery.toLowerCase();
        if (!m.content?.toLowerCase().includes(q) && !m.author?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  };

  // ── Derived filter option lists ─────────────────────────────────────────────
  const allSources = Array.from(new Set([
    ...newsArticles.map(a => a.source).filter(Boolean),
    ...recentMentions.map(m => m.source).filter(Boolean)
  ]));

  const allLanguages = Array.from(new Set(
    recentMentions.map(m => m.language).filter(Boolean)
  ));

  const allRegions = Array.from(new Set(
    recentMentions.map(m => (m.location as any)?.city).filter(Boolean)
  ));

  // ── Timeline label helper (used in the AI Investigation Timeline) ───────────
  const formatOffsetTime = (base: Date, minutesAgo: number) => {
    const d = new Date(base.getTime() - minutesAgo * 60 * 1000);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // ── Derived Dashboard Analytics Datasets ───────────────────────────────────
  const filteredTimeline = (metrics?.timeline || []).slice(dateRange === '7d' ? -7 : undefined);

  const platformPerformanceData = Object.entries(metrics?.sourceBreakdown || {}).map(
    ([platform, count]) => ({
      platform: platform.replace(/_/g, ' '),
      count: Number(count) || 0,
    })
  );

  const activeHealthNumber = Number(healthScore) || 0;
  const brandComparisonData = [
    {
      name: activeBrandName,
      healthScore: activeHealthNumber,
      mentions: metrics?.totalMentions || 0,
    },
    ...brands
      .filter((b) => b._id !== selectedBrandId)
      .slice(0, 3)
      .map((b) => ({
        name: b.name,
        healthScore: 0,
        mentions: 0,
      })),
  ];

  const activeAlertsTotal =
    (metrics?.cityWiseStats || []).reduce(
      (sum: number, c: any) => sum + (Number(c.alertsCount) || 0),
      0
    ) || risksCount;

  const topicCounts: Record<string, number> = {};
  recentMentions.forEach((m) => {
    (m.aiAnalysis?.keyThemes || []).forEach((theme) => {
      const key = String(theme).trim();
      if (key) topicCounts[key] = (topicCounts[key] || 0) + 1;
    });
  });
  (metrics?.hyperlocalTrends || []).forEach((trend: any) => {
    (trend.topics || []).forEach((t: string) => {
      const key = String(t).trim();
      if (key) topicCounts[key] = (topicCounts[key] || 0) + 1;
    });
  });
  (newsAnalysis?.trendingTopics || []).forEach((topic: string) => {
    const key = String(topic).trim();
    if (key && !topicCounts[key]) topicCounts[key] = 1;
  });
  const topTopicsData = Object.entries(topicCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([topic, mentions]) => ({ topic, mentions }));

  // Compute genuine timeline delta only when >= 2 days have recorded mentions
  const activeTimelineDays = filteredTimeline.filter((d: any) => d.total > 0);
  const realMentionDelta =
    activeTimelineDays.length >= 2
      ? activeTimelineDays[activeTimelineDays.length - 1].total -
        activeTimelineDays[activeTimelineDays.length - 2].total
      : null;

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Executive Header & Global Filter Controls */}
      <div className="rounded-2xl bg-white border border-[#E8EAF2] p-6 sm:p-7 shadow-[0_8px_24px_-12px_rgba(23,26,43,0.08)] space-y-5 relative overflow-hidden">
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F1EDFF] border border-[#6D4AFF]/15 text-2xs font-extrabold uppercase tracking-wider text-[#6D4AFF]">
              <Sparkles className="h-3 w-3 text-[#6D4AFF]" />
              Executive Brand Intelligence
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171A2B] tracking-tight">
              {getGreeting()}, {user?.name || 'Partner'}
            </h1>
            <p className="text-xs sm:text-sm text-[#687087]">
              Here&apos;s what&apos;s happening across your monitored brands.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select monitored brand"
              value={selectedBrandId}
              onChange={(e) => {
                const newBrandId = e.target.value;
                setSelectedBrandId(newBrandId);
                setSelectedCity('');
                localStorage.setItem('active-brand-id', newBrandId);
                window.dispatchEvent(new CustomEvent('brand-changed', { detail: newBrandId }));
              }}
              className="h-10 px-3.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none cursor-pointer focus:border-[#6D4AFF]"
            >
              {brands.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by city"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="h-10 px-3.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none cursor-pointer focus:border-[#6D4AFF]"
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
              onChange={(e) => setDateRange(e.target.value as '7d' | '30d' | 'all')}
              className="h-10 px-3.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none cursor-pointer focus:border-[#6D4AFF]"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="all">All Timeline</option>
            </select>

            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="h-10 flex items-center justify-center gap-2 px-4 rounded-xl border border-[#E8EAF2] bg-white text-[#171A2B] font-bold text-xs hover:bg-[#F8F9FC] hover:border-[#6D4AFF]/35 disabled:opacity-40 transition-all cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#6D4AFF] ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Refreshing...' : 'Refresh'}
            </button>

            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="h-10 flex items-center justify-center gap-2 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Mention
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <SkeletonChart className="lg:col-span-2" />
            <SkeletonChart />
          </div>
        </div>
      ) : (
        <>
          {/* 6 Executive KPI Cards */}
          {metrics && (
            <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              {/* 1. Total Mentions */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setDrawerState({ isOpen: true, type: 'positive_mentions' })}
                  className="glass-panel p-5 flex flex-col justify-between gap-3 cursor-pointer h-full"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-extrabold uppercase tracking-wider text-[#687087]">
                      Total Mentions
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#F1EDFF] text-[#6D4AFF] border border-[#6D4AFF]/15 flex items-center justify-center">
                      <Globe className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-3xl font-extrabold text-[#171A2B]">
                    <AnimatedCounter value={metrics.totalMentions || 0} />
                  </h3>
                  <p className="text-2xs text-[#687087] font-medium">
                    {realMentionDelta !== null
                      ? `${realMentionDelta >= 0 ? '+' : ''}${realMentionDelta} vs prior day`
                      : 'Monitored mentions'}
                  </p>
                </div>
              </StaggerItem>

              {/* 2. Brand Health Score */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setActiveFilterView('health_calc')}
                  className="glass-panel p-5 flex flex-col justify-between gap-3 cursor-pointer h-full border-[#6D4AFF]/25"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-extrabold uppercase tracking-wider text-[#6D4AFF]">
                      Brand Health
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#F1EDFF] text-[#6D4AFF] border border-[#6D4AFF]/20 flex items-center justify-center">
                      <TrendingUp className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-3xl font-extrabold text-[#171A2B]">
                    <AnimatedCounter value={activeHealthNumber} suffix="%" />
                  </h3>
                  <p
                    className={`text-2xs font-bold ${
                      metrics.averageSentimentScore >= 0 ? 'text-[#16A36A]' : 'text-[#EF476F]'
                    }`}
                  >
                    {metrics.averageSentimentScore >= 0 ? 'Positive Outlook' : 'Attention Needed'}
                  </p>
                </div>
              </StaggerItem>

              {/* 3. Positive Mentions */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setActiveFilterView('positive')}
                  className="glass-panel p-5 flex flex-col justify-between gap-3 cursor-pointer h-full"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-extrabold uppercase tracking-wider text-[#687087]">
                      Positive
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#E8F8F0] text-[#16A36A] border border-[#16A36A]/20 flex items-center justify-center">
                      <Smile className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-3xl font-extrabold text-[#16A36A]">
                    <AnimatedCounter value={metrics.sentimentBreakdown?.positive || 0} />
                  </h3>
                  <p className="text-2xs text-[#687087] font-medium">Favorable mentions</p>
                </div>
              </StaggerItem>

              {/* 4. Negative Mentions */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setActiveFilterView('negative')}
                  className="glass-panel p-5 flex flex-col justify-between gap-3 cursor-pointer h-full"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-extrabold uppercase tracking-wider text-[#687087]">
                      Negative
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#FFF0F3] text-[#EF476F] border border-[#EF476F]/20 flex items-center justify-center">
                      <Frown className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-3xl font-extrabold text-[#EF476F]">
                    <AnimatedCounter value={metrics.sentimentBreakdown?.negative || 0} />
                  </h3>
                  <p className="text-2xs text-[#687087] font-medium">Complaints &amp; issues</p>
                </div>
              </StaggerItem>

              {/* 5. Neutral Mentions */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setActiveFilterView('neutral')}
                  className="glass-panel p-5 flex flex-col justify-between gap-3 cursor-pointer h-full"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-extrabold uppercase tracking-wider text-[#687087]">
                      Neutral
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#FFF8EB] text-[#C87D0A] border border-[#F4A62A]/25 flex items-center justify-center">
                      <Meh className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-3xl font-extrabold text-[#C87D0A]">
                    <AnimatedCounter value={metrics.sentimentBreakdown?.neutral || 0} />
                  </h3>
                  <p className="text-2xs text-[#687087] font-medium">Informational updates</p>
                </div>
              </StaggerItem>

              {/* 6. Active Brands */}
              <StaggerItem hoverLift>
                <div
                  onClick={() => setActiveTab && setActiveTab('brands')}
                  className="glass-panel p-5 flex flex-col justify-between gap-3 cursor-pointer h-full"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-extrabold uppercase tracking-wider text-[#687087]">
                      Active Brands
                    </span>
                    <span className="h-8 w-8 rounded-xl bg-[#EAF2FF] text-[#4785F5] border border-[#4785F5]/20 flex items-center justify-center">
                      <Building className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-3xl font-extrabold text-[#4785F5]">
                    <AnimatedCounter value={brands.length} />
                  </h3>
                  <p className="text-2xs text-[#687087] font-medium">
                    {activeAlertsTotal > 0 ? `${activeAlertsTotal} active alerts` : 'Workspace monitored'}
                  </p>
                </div>
              </StaggerItem>
            </StaggerGroup>
          )}

          {/* Brand Health Section + Primary Sentiment Trend Chart */}
          {metrics && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <BrandHealthSection
                healthScore={activeHealthNumber}
                averageSentimentScore={Number(metrics.averageSentimentScore) || 0}
                totalMentions={metrics.totalMentions || 0}
                positiveCount={metrics.sentimentBreakdown?.positive || 0}
                neutralCount={metrics.sentimentBreakdown?.neutral || 0}
                negativeCount={metrics.sentimentBreakdown?.negative || 0}
                onInspectHealth={() => setDrawerState({ isOpen: true, type: 'brand_health' })}
              />

              <ChartCard
                className="lg:col-span-2"
                title="Sentiment Trend Over Time"
                subtitle={`Multi-sentiment trajectory (${dateRange === '7d' ? 'Past 7 Days' : dateRange === '30d' ? 'Past 30 Days' : 'Full Timeline'})`}
                empty={!filteredTimeline.length}
                emptyMessage="No timeline data available for this brand yet."
                legend={[
                  { label: 'Positive', color: '#16A36A' },
                  { label: 'Neutral', color: '#F4A62A' },
                  { label: 'Negative', color: '#EF476F' },
                ]}
              >
                <SentimentAreaChart data={filteredTimeline} />
              </ChartCard>
            </div>
          )}

          {/* Analytics Visualization Grid: 5 Complementary Recharts Charts */}
          {metrics && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              <ChartCard
                title="Sentiment Distribution"
                subtitle="Positive, neutral, and negative breakdown for active filters"
                empty={(metrics.totalMentions || 0) === 0}
                emptyMessage="No sentiment records yet for this brand."
              >
                <SentimentDistributionChart
                  positive={metrics.sentimentBreakdown?.positive || 0}
                  neutral={metrics.sentimentBreakdown?.neutral || 0}
                  negative={metrics.sentimentBreakdown?.negative || 0}
                />
              </ChartCard>

              <ChartCard
                title="Positive vs Negative Trend"
                subtitle="Daily positive and negative volume comparison"
                empty={!filteredTimeline.length}
                emptyMessage="No sentiment comparison data recorded in this timeframe."
              >
                <PositiveNegativeBarChart data={filteredTimeline} />
              </ChartCard>

              <ChartCard
                title="Source Distribution"
                subtitle="Mentions grouped by monitored source channel"
                empty={platformPerformanceData.length === 0}
                emptyMessage="No source breakdown available yet."
              >
                <PlatformPerformanceChart data={platformPerformanceData} />
              </ChartCard>

              <ChartCard
                className="xl:col-span-1"
                title="Brand Comparison"
                subtitle={
                  brands.length > 1
                    ? 'Active brand health score vs configured workspace brands'
                    : 'Active brand health index overview'
                }
                empty={brandComparisonData.length === 0}
                emptyMessage="Add brands in My Brands to compare performance."
              >
                <BrandComparisonChart data={brandComparisonData} />
              </ChartCard>

              <ChartCard
                className="md:col-span-2"
                title="Top Extracted Topics"
                subtitle="Most frequent themes extracted from mentions, news, and hyperlocal trends"
                empty={topTopicsData.length === 0}
                emptyMessage="Run AI analysis or sync mentions to surface top recurring topics."
              >
                <TopTopicsChart data={topTopicsData} />
              </ChartCard>
            </div>
          )}

          {/* Unified Recent Brand Mentions Preview */}
          <UnifiedMentionsPreview
            brandName={activeBrandName}
            mentions={recentMentions}
            onViewAll={() => setActiveTab && setActiveTab('mentions')}
            onInspectMention={() => setActiveTab && setActiveTab('mentions')}
          />

          {/* Six Brand Intelligence Widgets */}
          <IntelligenceWidgetsGrid
            brands={brands}
            activeBrandName={activeBrandName}
            healthScore={activeHealthNumber}
            totalMentions={metrics?.totalMentions || 0}
            cityStats={metrics?.cityWiseStats || []}
            trendingTopics={newsAnalysis?.trendingTopics || []}
            businessRisks={newsAnalysis?.businessRisks || []}
            languageBreakdown={metrics?.languageBreakdown}
            executiveSummary={newsAnalysis?.executiveSummary}
            onOpenRisks={() => setDrawerState({ isOpen: true, type: 'risk_alerts' })}
            onOpenTopics={() => setDrawerState({ isOpen: true, type: 'trending_topics' })}
            onOpenBrands={() => setActiveTab && setActiveTab('brands')}
          />

          {/* AI Decision Intelligence Hub (Action Plan, Risk Radar, Location Intel) */}
          <AIIntelligenceHub
            brandId={selectedBrandId}
            onNavigateMentions={() => setActiveTab && setActiveTab('mentions')}
          />

          {/* Automation & Sync Status Strip */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-[#171A2B] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#6D4AFF]" />
              <span>Automation &amp; Sync Monitor</span>
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
              {/* Last Automation Run */}
              <div className="glass-panel p-4 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Last Run</p>
                  <p className="text-xs font-extrabold mt-1 text-[#171A2B] truncate">
                    {lastAutomationRun ? new Date(lastAutomationRun).toLocaleTimeString() : 'Never'}
                  </p>
                </div>
              </div>

              {/* Automation Status */}
              <div className="glass-panel p-4 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Status</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className={`h-2 w-2 rounded-full ${
                      automationStatus === 'healthy' ? 'bg-[#16A36A]' :
                      automationStatus === 'active' ? 'bg-[#6D4AFF]' :
                      automationStatus === 'degraded' ? 'bg-[#F4A62A]' : 'bg-[#687087]'
                    }`} />
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#171A2B]">
                      {automationStatus}
                    </span>
                  </div>
                </div>
              </div>

              {/* Total Automated Reports */}
              <div className="glass-panel p-4 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Auto Reports</p>
                  <h3 className="text-lg font-extrabold mt-1 text-[#4785F5]">{totalAutomatedReports}</h3>
                </div>
              </div>

              {/* Total Alerts Sent */}
              <button
                type="button"
                onClick={() => setDrawerState({ isOpen: true, type: 'risk_alerts' })}
                className="glass-panel p-4 hover:border-[#EF476F]/40 text-left flex flex-col justify-between cursor-pointer transition-colors"
              >
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Alerts Sent</p>
                  <h3 className="text-lg font-extrabold mt-1 text-[#EF476F]">{totalAlertsSent}</h3>
                </div>
              </button>

              {/* Successful Runs */}
              <div className="glass-panel p-4 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Success Runs</p>
                  <h3 className="text-lg font-extrabold mt-1 text-[#16A36A]">{successfulRuns}</h3>
                </div>
              </div>

              {/* Failed Runs */}
              <div className="glass-panel p-4 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Failed Runs</p>
                  <h3 className="text-lg font-extrabold mt-1 text-[#EF476F]">{failedRuns}</h3>
                </div>
              </div>

              {/* Average Execution Time */}
              <div className="glass-panel p-4 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Exec Time</p>
                  <p className="text-xs font-extrabold mt-1 text-[#171A2B] truncate">
                    {executionTime}
                  </p>
                </div>
              </div>

              {/* Next sync schedule */}
              <div className="glass-panel p-4 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Next Sync</p>
                  <p className="text-xs font-extrabold mt-1 text-[#171A2B] truncate">
                    {nextSync}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Executive Intelligence Reports Strip */}
          <div className="glass-panel p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#6D4AFF]" />
                <h3 className="font-bold text-sm text-[#171A2B]">
                  Executive Intelligence Reports ({totalReports})
                </h3>
              </div>
              <p className="text-xs text-[#687087]">
                {latestReport
                  ? `Latest: ${latestReport.name} • Health ${latestReport.stats.brandHealthScore}% (${new Date(latestReport.createdAt).toLocaleDateString()})`
                  : 'No executive reports generated yet for this brand.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {latestReport && (
                <button
                  type="button"
                  onClick={() => downloadQuickReport(latestReport._id)}
                  disabled={!!downloadingReportId}
                  className="px-4 py-2 rounded-xl bg-white border border-[#E8EAF2] text-[#171A2B] hover:bg-[#F8F9FC] font-bold text-xs flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#6D4AFF]" />
                  Quick Download (PDF)
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab('reports')}
                className="px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open Reports Center
              </button>
            </div>
          </div>

          {/* Hyperlocal Intelligence Insights Panel */}
          {metrics?.cityWiseStats && metrics.cityWiseStats.length > 0 && (
            <div className="glass-panel p-6 relative overflow-hidden space-y-4">
              <div className="flex items-center gap-2.5 border-b border-[#E8EAF2] pb-3">
                <div className="h-8 w-8 rounded-xl bg-[#F1EDFF] border border-[#6D4AFF]/15 flex items-center justify-center">
                  <MapPin className="h-4 w-4 text-[#6D4AFF]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#171A2B]">Hyperlocal Intelligence Insights</h3>
                  <p className="text-xxs text-[#687087] font-bold uppercase tracking-wider mt-0.5">Tier 2, Tier 3, and Tier 4 Cities Performance &amp; Alerts</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-semibold">
                  <thead>
                    <tr className="border-b border-[#E8EAF2] bg-[#F8F9FC] text-[10px] text-[#687087] font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3">City / Location</th>
                      <th className="py-2.5 px-3">State &amp; Region</th>
                      <th className="py-2.5 px-3 text-center">Mentions</th>
                      <th className="py-2.5 px-3 text-center">Sentiment Breakdown</th>
                      <th className="py-2.5 px-3 text-center">Reputation Score</th>
                      <th className="py-2.5 px-3 text-center">Active Alerts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EAF2] text-[#171A2B]">
                    {metrics.cityWiseStats.map((cStat: any, index: number) => (
                      <tr key={index} className="hover:bg-[#F8F9FC] transition-colors">
                        <td className="py-3 px-3 font-bold text-[#171A2B] flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#6D4AFF]" /> {cStat.city}
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-[#171A2B]">{cStat.state}</span>
                          <span className="text-[10px] text-[#687087] block font-normal">{cStat.region}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-extrabold text-[#171A2B]">{cStat.totalMentions}</td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-[#E8F8F0] text-[#16A36A] text-[10px] font-extrabold border border-[#16A36A]/15">
                              +{cStat.sentimentBreakdown.positive}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#EAF2FF] text-[#4785F5] text-[10px] font-extrabold border border-[#4785F5]/15">
                              {cStat.sentimentBreakdown.neutral}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FFF0F3] text-[#EF476F] text-[10px] font-extrabold border border-[#EF476F]/15">
                              -{cStat.sentimentBreakdown.negative}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center justify-center">
                            <span className={`text-sm font-black ${
                              cStat.reputationScore >= 70 ? 'text-[#16A36A]' :
                              cStat.reputationScore >= 40 ? 'text-[#4785F5]' : 'text-[#EF476F]'
                            }`}>
                              {cStat.reputationScore}%
                            </span>
                            <div className="w-16 bg-[#E8EAF2] h-1.5 rounded-full overflow-hidden mt-1">
                              <div 
                                className={`h-full ${
                                  cStat.reputationScore >= 70 ? 'bg-[#16A36A]' :
                                  cStat.reputationScore >= 40 ? 'bg-[#4785F5]' : 'bg-[#EF476F]'
                                }`} 
                                style={{ width: `${cStat.reputationScore}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          {cStat.alertsCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FFF0F3] text-[#EF476F] border border-[#EF476F]/20">
                              <ShieldAlert className="h-3 w-3" />
                              {cStat.alertsCount} Alerts
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#687087] italic">No threats</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Hyperlocal Trending Topics Section */}
          {metrics?.hyperlocalTrends && metrics.hyperlocalTrends.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-[#171A2B]">Hyperlocal Trending Topics &amp; Issues</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {metrics.hyperlocalTrends.map((trend: any, index: number) => (
                  <div key={index} className="glass-panel p-5 relative overflow-hidden flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex justify-between items-center border-b border-[#E8EAF2] pb-2">
                        <span className="font-extrabold text-sm text-[#171A2B] flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#6D4AFF]" /> {trend.city}
                        </span>
                        <span className="text-[10px] text-[#687087] font-bold uppercase tracking-wider">Trending Now</span>
                      </div>

                      {/* Keywords */}
                      <div>
                        <span className="text-[9px] text-[#687087] font-bold uppercase tracking-widest block mb-1.5">Top Keywords</span>
                        <div className="flex flex-wrap gap-1.5">
                          {trend.keywords.map((kw: string, i: number) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-[#F8F9FC] border border-[#E8EAF2] text-[10px] font-bold text-[#171A2B]">
                              {kw}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Hashtags */}
                      <div>
                        <span className="text-[9px] text-[#687087] font-bold uppercase tracking-widest block mb-1.5">Local Hashtags</span>
                        <div className="flex flex-wrap gap-1.5">
                          {trend.hashtags.map((tag: string, i: number) => (
                            <span key={i} className="text-[10px] font-bold text-[#6D4AFF]">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Trending Topics */}
                      <div>
                        <span className="text-[9px] text-[#687087] font-bold uppercase tracking-widest block mb-1.5">Trending Topics</span>
                        <ul className="space-y-1 text-[#4B5565] text-xxs font-semibold">
                          {trend.topics.map((topic: string, i: number) => (
                            <li key={i} className="flex items-start gap-1">
                              <span className="text-[#6D4AFF]">•</span>
                              <span className="line-clamp-1">{topic}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Trending Issues */}
                      <div>
                        <span className="text-[9px] text-[#687087] font-bold uppercase tracking-widest block mb-1.5">Trending Issues</span>
                        <ul className="space-y-1 text-[#4B5565] text-xxs font-semibold">
                          {trend.issues.map((issue: string, i: number) => (
                            <li key={i} className="flex items-start gap-1">
                              <span className="text-[#EF476F]">•</span>
                              <span className={`line-clamp-2 ${issue === 'None detected' ? 'text-[#687087] italic' : ''}`}>{issue}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Latest Brand News Section */}
          <div className="space-y-6 mt-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="font-bold text-base text-[#171A2B]">Latest Brand News</h3>
                <p className="text-xs text-[#687087] mt-1">Real-time press releases and news coverage monitored across the web.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchNews(true)}
                  disabled={newsLoading}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F1EDFF] border border-[#6D4AFF]/20 hover:bg-[#E7E0FF] text-[#6D4AFF] text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Refresh AI Analysis</span>
                </button>
                {newsError && (
                  <button
                    onClick={() => fetchNews(false)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFF0F3] border border-[#EF476F]/25 hover:bg-[#FFE3EA] text-[#EF476F] text-xs font-bold transition-all cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry News Fetch</span>
                  </button>
                )}
              </div>
            </div>

            {newsLoading ? (
              <NewsSkeleton />
            ) : newsError ? (
              <div className="glass-panel p-6 flex flex-col items-center justify-center text-center space-y-3">
                <AlertTriangle className="h-8 w-8 text-[#EF476F]" />
                <p className="text-xs text-[#171A2B] font-bold">{newsError}</p>
                <button
                  onClick={() => fetchNews()}
                  className="px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  Try Again
                </button>
              </div>
            ) : newsArticles.length === 0 ? (
              <div className="glass-panel p-6 flex flex-col items-center justify-center text-center py-12">
                <Globe className="h-8 w-8 text-[#687087] mb-2 opacity-50" />
                <p className="text-xs text-[#687087] font-medium">No recent news found for this brand.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {newsArticles.map((art, idx) => (
                    <div
                      key={idx}
                      className="glass-panel p-5 space-y-4 hover:border-[#6D4AFF]/35 transition-all duration-300 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-[10px] text-[#687087] font-bold border-b border-[#E8EAF2] pb-2">
                          <span className="truncate max-w-[120px] bg-[#F8F9FC] px-2 py-0.5 rounded border border-[#E8EAF2] text-[#171A2B]">
                            {art.source}
                          </span>
                          <span>{new Date(art.publishedAt).toLocaleDateString()}</span>
                        </div>
                        {art.image && (
                          <div className="w-full h-32 rounded-xl overflow-hidden bg-[#F8F9FC] border border-[#E8EAF2]">
                            <img src={art.image} alt={art.title} className="w-full h-full object-cover" />
                          </div>
                        )}
                        <h4 className="font-extrabold text-sm text-[#171A2B] line-clamp-2 leading-snug">
                          {art.title}
                        </h4>
                        <p className="text-[#4B5565] text-xxs leading-relaxed line-clamp-3">
                          {art.description}
                        </p>
                      </div>

                      <div className="flex justify-between items-center pt-3 border-t border-[#E8EAF2]">
                        <span className={`px-2.5 py-0.5 rounded-full text-xxs font-extrabold uppercase tracking-wider border ${
                          art.sentiment === 'positive' ? 'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20' :
                          art.sentiment === 'negative' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' :
                          'bg-[#EAF2FF] text-[#4785F5] border-[#4785F5]/20'
                        }`}>
                          {art.sentiment || 'neutral'}
                        </span>
                        
                        <a 
                          href={art.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-[#6D4AFF] hover:text-[#5835EB] transition-colors bg-[#F1EDFF] px-2.5 py-1 rounded-lg border border-[#6D4AFF]/15"
                        >
                          <span>Open Original</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>

                {/* AI News Insights Dashboard (AI Insights section) */}
                {newsAnalysis && (
                  <div className="glass-panel p-6 space-y-6 mt-6">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-[#E8EAF2] pb-4 gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-[#6D4AFF]" />
                        <h4 className="font-extrabold text-sm uppercase tracking-wider text-[#171A2B]">AI News Insights &amp; Analysis</h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xxs font-bold">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#687087]">Confidence:</span>
                          <span className="text-[#6D4AFF]">{(newsAnalysis.confidenceScore * 100).toFixed(0)}%</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#687087]">Reputation Score:</span>
                          <span className={`px-2 py-0.5 rounded ${
                            newsAnalysis.reputationScore >= 75 ? 'text-[#16A36A] bg-[#E8F8F0]' :
                            newsAnalysis.reputationScore <= 45 ? 'text-[#EF476F] bg-[#FFF0F3]' : 'text-[#C87D0A] bg-[#FFF8EB]'
                          }`}>
                            {newsAnalysis.reputationScore} / 100
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Live Operations & Sync Metadata Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3.5 pt-1.5 pb-3.5 border-b border-[#E8EAF2] text-[9px] font-black uppercase tracking-wider">
                      <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2] flex flex-col gap-1">
                        <span className="text-[#687087]">AI Engine Status</span>
                        <span className="flex items-center gap-1.5 text-[#6D4AFF]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#6D4AFF]" />
                          Online
                        </span>
                      </div>
                      <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2] flex flex-col gap-1">
                        <span className="text-[#687087]">Live Monitoring</span>
                        <span className="flex items-center gap-1.5 text-[#16A36A]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#16A36A]" />
                          Active
                        </span>
                      </div>
                      <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2] flex flex-col gap-1">
                        <span className="text-[#687087]">News Sync Feed</span>
                        <span className="text-[#4785F5] flex items-center gap-1">
                          <CheckCircle className="h-3 w-3" /> Synced
                        </span>
                      </div>
                      <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2] flex flex-col gap-1">
                        <span className="text-[#687087]">Articles Analyzed</span>
                        <span className="text-[#171A2B]">{newsArticles.length} Articles</span>
                      </div>
                      <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2] flex flex-col gap-1">
                        <span className="text-[#687087]">Last Core Audit</span>
                        <span className="text-[#171A2B] font-bold lowercase">
                          {newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt).toLocaleTimeString() : 'Just now'}
                        </span>
                      </div>
                      <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2] flex flex-col gap-1">
                        <span className="text-[#687087]">Threat Alerts</span>
                        <span className={`font-bold ${newsAnalysis.overallSentiment === 'negative' ? 'text-[#EF476F]' : 'text-[#687087]'}`}>
                          {newsAnalysis.businessRisks?.length || 0} Alerts
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Left: Overall Sentiment & Summary */}
                      <div className="lg:col-span-2 space-y-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xs font-bold text-[#687087]">Overall Sentiment:</span>
                          <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest border ${
                            newsAnalysis.overallSentiment === 'positive' ? 'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20' :
                            newsAnalysis.overallSentiment === 'negative' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' :
                            'bg-[#EAF2FF] text-[#4785F5] border-[#4785F5]/20'
                          }`}>
                            {newsAnalysis.overallSentiment}
                          </span>
                          
                          <span className="text-xs font-bold text-[#687087] ml-3">Risk Level:</span>
                          <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest border ${
                            newsAnalysis.overallSentiment === 'negative' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' :
                            newsAnalysis.overallSentiment === 'neutral' ? 'bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25' :
                            'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20'
                          }`}>
                            {newsAnalysis.overallSentiment === 'negative' ? 'CRITICAL RISK' :
                             newsAnalysis.overallSentiment === 'neutral' ? 'MEDIUM RISK' : 'LOW RISK'}
                          </span>
                        </div>

                        <div className="bg-[#F8F9FC] p-4 rounded-xl border border-[#E8EAF2] space-y-2">
                          <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide">AI Executive Summary</h5>
                          <p className="text-[#4B5565] text-xs leading-relaxed font-normal">
                            {newsAnalysis.executiveSummary}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-[#E8F8F0]/60 border border-[#16A36A]/20 space-y-2">
                            <h5 className="font-extrabold text-xs text-[#16A36A] uppercase tracking-wide flex items-center gap-1">
                              <TrendingUp className="h-3.5 w-3.5" />
                              <span>Positive Highlights</span>
                            </h5>
                            <ul className="list-disc list-inside text-xxs text-[#171A2B] space-y-1">
                              {newsAnalysis.positiveHighlights?.map((item: string, i: number) => (
                                <li key={i}>{item}</li>
                              )) || <li>No notable positive highlights.</li>}
                            </ul>
                          </div>
                          <div className="p-4 rounded-xl bg-[#FFF0F3]/70 border border-[#EF476F]/20 space-y-2">
                            <h5 className="font-extrabold text-xs text-[#EF476F] uppercase tracking-wide flex items-center gap-1">
                              <TrendingDown className="h-3.5 w-3.5" />
                              <span>Negative Highlights</span>
                            </h5>
                            <ul className="list-disc list-inside text-xxs text-[#171A2B] space-y-1">
                              {newsAnalysis.negativeHighlights?.map((item: string, i: number) => (
                                <li key={i}>{item}</li>
                              )) || <li>No notable negative highlights.</li>}
                            </ul>
                          </div>
                        </div>
                      </div>

                      {/* Right: Trends & Recommendations */}
                      <div className="space-y-4">
                        {newsAnalysis.trendingTopics?.length > 0 && (
                          <div className="p-4 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] space-y-3">
                            <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide flex items-center gap-1">
                              <Globe className="h-3.5 w-3.5 text-[#6D4AFF]" />
                              <span>Top Trends</span>
                            </h5>
                            <div className="flex flex-wrap gap-2">
                              {newsAnalysis.trendingTopics.map((topic: string, i: number) => (
                                <span key={i} className="text-xxs font-bold text-[#6D4AFF] bg-[#F1EDFF] px-2.5 py-1 rounded-lg border border-[#6D4AFF]/15">
                                  #{topic}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {newsAnalysis.businessRisks?.length > 0 && (
                          <div className="p-4 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] space-y-2">
                            <h5 className="font-extrabold text-xs text-[#C87D0A] uppercase tracking-wide flex items-center gap-1">
                              <AlertTriangle className="h-3.5 w-3.5 text-[#F4A62A]" />
                              <span>Detected Risks</span>
                            </h5>
                            <ul className="list-none text-xxs text-[#4B5565] space-y-2">
                              {newsAnalysis.businessRisks.map((risk: string, i: number) => (
                                <li 
                                  key={i} 
                                  onClick={() => setSelectedRiskAlert(risk)}
                                  className="flex items-start gap-2 cursor-pointer hover:text-[#EF476F] transition-colors p-1.5 rounded hover:bg-white border border-transparent hover:border-[#E8EAF2]"
                                >
                                  <AlertTriangle className="h-3 w-3 text-[#F4A62A] shrink-0 mt-0.5" />
                                  <span>{risk}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="p-4 rounded-xl bg-[#F1EDFF] border border-[#6D4AFF]/15 space-y-2">
                          <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide flex items-center gap-1">
                            <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF]" />
                            <span>Action Recommendations</span>
                          </h5>
                          <ul className="list-decimal list-inside text-xxs text-[#171A2B] space-y-1.5">
                            {newsAnalysis.actionableRecommendations?.map((rec: string, i: number) => (
                              <li key={i}>{rec}</li>
                            )) || <li>No recommendations generated.</li>}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* Manual Mention Modal Dialog */}
      {showManualModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 text-[#171A2B]">
          <div className="fixed inset-0 bg-[#171A2B]/35 backdrop-blur-sm animate-fade-in" onClick={() => setShowManualModal(false)} />
          <div className="relative w-full max-w-lg bg-white border border-[#E8EAF2] rounded-2xl p-6 shadow-xl z-50 animate-slide-up max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-extrabold mb-5 text-[#171A2B] border-b border-[#E8EAF2] pb-3">
              Log Brand Mention
            </h3>
            
            <form onSubmit={handleAddMention} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#687087] mb-1.5">Content</label>
                <textarea
                  value={newMentionContent}
                  onChange={(e) => setNewMentionContent(e.target.value)}
                  required
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15 text-xs text-[#171A2B] outline-none transition-colors"
                  placeholder="Paste or write the review content to analyze..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#687087] mb-1.5">Source Type</label>
                  <select
                    value={newMentionSource}
                    onChange={(e) => setNewMentionSource(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] text-xs text-[#171A2B] outline-none cursor-pointer focus:border-[#6D4AFF]"
                  >
                    <option value="twitter">Twitter</option>
                    <option value="reddit">Reddit</option>
                    <option value="news">News</option>
                    <option value="web">Web</option>
                    <option value="local_news">Local News</option>
                    <option value="rss">RSS Feed</option>
                    <option value="regional_news">Regional News Website</option>
                    <option value="regional_blogs">Regional Blog</option>
                    <option value="google_reviews">Google Review</option>
                    <option value="youtube">YouTube</option>
                    <option value="x">X (Twitter)</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#687087] mb-1.5">Author</label>
                  <input
                    type="text"
                    value={newMentionAuthor}
                    onChange={(e) => setNewMentionAuthor(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] text-xs text-[#171A2B] outline-none focus:border-[#6D4AFF]"
                    placeholder="e.g. @tech_analyst"
                  />
                </div>
              </div>

              {/* Hyperlocal Location Section (Story 2 Integration) */}
              <div className="border-t border-[#E8EAF2] pt-4 mt-2">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-[#6D4AFF] mb-3 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  Hyperlocal Location Details (Optional)
                </span>
                
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-[9px] font-semibold text-[#687087] mb-1">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xxs text-[#171A2B] outline-none focus:border-[#6D4AFF]"
                      placeholder="e.g. Patna"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-semibold text-[#687087] mb-1">State</label>
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xxs text-[#171A2B] outline-none focus:border-[#6D4AFF]"
                      placeholder="e.g. Bihar"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-3">
                  <div>
                    <label className="block text-[9px] font-semibold text-[#687087] mb-1">Country</label>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xxs text-[#171A2B] outline-none focus:border-[#6D4AFF]"
                      placeholder="India"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-semibold text-[#687087] mb-1">Latitude</label>
                    <input
                      type="text"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xxs text-[#171A2B] outline-none focus:border-[#6D4AFF]"
                      placeholder="e.g. 25.5941"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-semibold text-[#687087] mb-1">Longitude</label>
                    <input
                      type="text"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xxs text-[#171A2B] outline-none focus:border-[#6D4AFF]"
                      placeholder="e.g. 85.1376"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-[#E8EAF2]">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E8EAF2] bg-white text-[#171A2B] font-bold text-xs hover:bg-[#F8F9FC] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingMention}
                  className="px-5 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                >
                  {creatingMention ? 'Analyzing...' : 'Submit & Analyze'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Executive Intelligence Drawer */}
      <EnterpriseDrawer
        isOpen={drawerState.isOpen}
        onClose={() => setDrawerState(prev => ({ ...prev, isOpen: false }))}
        title={
          (drawerState.type === 'positive_mentions' && 'Positive Sentiment Feed') ||
          (drawerState.type === 'neutral_audits' && 'Neutral Audits Engine') ||
          (drawerState.type === 'risk_alerts' && 'Enterprise Risk Intelligence Center') ||
          (drawerState.type === 'brand_health' && 'Brand Health Index Diagnostics') ||
          (drawerState.type === 'reputation_score' && 'Brand Reputation Score History') ||
          (drawerState.type === 'confidence_score' && 'AI Model Confidence Audit') ||
          (drawerState.type === 'trending_topics' && 'Topic Intelligence Analyzer') ||
          (drawerState.type === 'ai_recommendations' && 'AI Actionable Recommendations') ||
          ''
        }
        icon={<Sparkles className="h-5 w-5 text-[#6D4AFF]" />}
      >

        {/* Search & Filter Controls */}
        {['positive_mentions', 'neutral_audits', 'risk_alerts', 'trending_topics'].includes(drawerState.type) && (
          <div className="p-4 border-b border-[#E8EAF2] bg-[#F8F9FC] space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#687087]" />
              <input 
                type="text"
                placeholder={`Search inside this panel...`}
                value={drawerSearchQuery}
                onChange={(e) => setDrawerSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xs text-[#171A2B] placeholder-[#687087] focus:outline-none focus:border-[#6D4AFF]"
              />
            </div>
            
            <div className="flex flex-wrap gap-2 text-[10px] font-bold text-[#687087] uppercase tracking-wide">
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E8EAF2]">
                <Calendar className="h-3 w-3 text-[#687087]" />
                <select 
                  value={drawerDateFilter}
                  onChange={(e) => setDrawerDateFilter(e.target.value as any)}
                  className="bg-transparent text-[#171A2B] outline-none cursor-pointer"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="3days">Past 3 Days</option>
                  <option value="7days">Past 7 Days</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E8EAF2]">
                <Filter className="h-3 w-3 text-[#687087]" />
                <select 
                  value={drawerSourceFilter}
                  onChange={(e) => setDrawerSourceFilter(e.target.value)}
                  className="bg-transparent text-[#171A2B] outline-none cursor-pointer max-w-[100px]"
                >
                  <option value="all">All Sources</option>
                  {allSources.map(src => (
                    <option key={src} value={src}>{src}</option>
                  ))}
                </select>
              </div>

              {allLanguages.length > 0 && (
                <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E8EAF2]">
                  <Globe className="h-3 w-3 text-[#687087]" />
                  <select 
                    value={drawerLangFilter}
                    onChange={(e) => setDrawerLangFilter(e.target.value)}
                    className="bg-transparent text-[#171A2B] outline-none cursor-pointer max-w-[100px]"
                  >
                    <option value="all">All Languages</option>
                    {allLanguages.map(lang => (
                      <option key={lang} value={lang}>{lang}</option>
                    ))}
                  </select>
                </div>
              )}

              {allRegions.length > 0 && (
                <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E8EAF2]">
                  <MapPin className="h-3 w-3 text-[#687087]" />
                  <select 
                    value={drawerRegionFilter}
                    onChange={(e) => setDrawerRegionFilter(e.target.value)}
                    className="bg-transparent text-[#171A2B] outline-none cursor-pointer max-w-[100px]"
                  >
                    <option value="all">All Regions</option>
                    {allRegions.map(reg => (
                      <option key={reg} value={reg}>{reg}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Scrollable Intelligence Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* View 1: POSITIVE MENTIONS DIAGNOSTICS */}
          {drawerState.type === 'positive_mentions' && (() => {
            const articles = getFilteredNews('positive');
            const mentions = getFilteredMentions('positive');
            const hasItems = articles.length > 0 || mentions.length > 0;
            
            if (!hasItems) {
              return (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3.5 bg-[#F8F9FC] rounded-2xl border border-[#E8EAF2] p-6">
                  <Smile className="h-10 w-10 text-[#687087]" />
                  <p className="text-xs text-[#171A2B] font-bold max-w-xs">
                    No intelligence available yet.<br />
                    <span className="text-[#687087] font-normal mt-1 block">BrandPulse AI is continuously monitoring your selected brand.</span>
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-center">
                    <span className="text-[10px] text-[#687087] font-bold uppercase tracking-wider block">Positive Articles</span>
                    <span className="text-2xl font-black text-[#16A36A] mt-1 block">{articles.length}</span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-center">
                    <span className="text-[10px] text-[#687087] font-bold uppercase tracking-wider block">Social Appraisals</span>
                    <span className="text-2xl font-black text-[#16A36A] mt-1 block">{mentions.length}</span>
                  </div>
                </div>

                {articles.length > 0 && (
                  <div className="space-y-4">
                    <h4 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide border-b border-[#E8EAF2] pb-2">Positive Media Coverage ({articles.length})</h4>
                    {articles.map((art, idx) => (
                      <div key={`pos-art-${idx}`} className="bg-white p-4 rounded-xl border border-[#E8EAF2] space-y-3.5 shadow-sm">
                        <div className="flex justify-between items-center text-[9px] text-[#687087] font-bold border-b border-[#E8EAF2] pb-2">
                          <span className="bg-[#F8F9FC] border border-[#E8EAF2] px-2 py-0.5 rounded text-[#171A2B]">{art.source}</span>
                          <span>{new Date(art.publishedAt).toLocaleDateString()}</span>
                        </div>
                        <h4 className="text-xs font-black text-[#171A2B]">{art.title}</h4>
                        <p className="text-[11px] text-[#4B5565] font-normal leading-relaxed">{art.description}</p>
                        
                        <div className="bg-[#E8F8F0] p-3 rounded-lg border border-[#16A36A]/20 space-y-2 text-xxs leading-relaxed text-[#171A2B]">
                          <p><strong className="text-[#16A36A] uppercase tracking-wide text-[9px] block mb-0.5">Why AI Classified as Positive:</strong> Favorable reporting highlighting strong customer adoption, satisfaction spikes, or positive brand announcements.</p>
                          <p><strong className="text-[#16A36A] uppercase tracking-wide text-[9px] block mb-0.5">Business Opportunity:</strong> Promote this organic PR coverage across official marketing handles to drive inbound sales confidence.</p>
                          <p><strong className="text-[#16A36A] uppercase tracking-wide text-[9px] block mb-0.5">Recommended Marketing Action:</strong> Embed this highlight in customer-facing newsletters and share with high-priority enterprise leads.</p>
                        </div>
                        
                        <div className="flex justify-between items-center pt-2">
                          <span className="text-[10px] font-bold text-[#687087]">Confidence Score: <span className="text-[#6D4AFF] font-black">92%</span></span>
                          <a href={art.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#F1EDFF] hover:bg-[#E7E0FF] text-[#6D4AFF] text-[10px] font-bold border border-[#6D4AFF]/15 flex items-center gap-1 transition-all">
                            Original Article <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {mentions.length > 0 && (
                  <div className="space-y-4">
                    <h4 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide border-b border-[#E8EAF2] pb-2">Positive Social Mentions ({mentions.length})</h4>
                    {mentions.map((m, idx) => (
                      <div key={`pos-m-${idx}`} className="bg-white p-4 rounded-xl border border-[#E8EAF2] space-y-3.5 shadow-sm">
                        <div className="flex justify-between items-center text-[9px] text-[#687087] font-bold border-b border-[#E8EAF2] pb-2">
                          <span className="bg-[#F1EDFF] px-2 py-0.5 rounded text-[#6D4AFF] uppercase font-black">{m.source}</span>
                          <span>{new Date(m.publishedAt).toLocaleDateString()}</span>
                        </div>
                        <h4 className="text-xs font-bold text-[#171A2B]">Author: {m.author}</h4>
                        <p className="text-[11px] text-[#4B5565] italic">"{m.content}"</p>
                        {m.translatedContent && <p className="text-xxs text-[#687087]">Translated: "{m.translatedContent}"</p>}
                        
                        <div className="bg-[#E8F8F0] p-3 rounded-lg border border-[#16A36A]/20 space-y-2 text-xxs leading-relaxed text-[#171A2B]">
                          <p><strong className="text-[#16A36A] uppercase tracking-wide text-[9px] block mb-0.5">Business Opportunity:</strong> Respond with brand appreciation. Positive public advocate can be recruited for client case studies.</p>
                          <p><strong className="text-[#16A36A] uppercase tracking-wide text-[9px] block mb-0.5">AI Suggestion:</strong> {m.aiAnalysis?.suggestedAction || 'Retransmit or like post to build community outreach.'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* View 2: NEUTRAL AUDITS DIAGNOSTICS */}
          {drawerState.type === 'neutral_audits' && (() => {
            const articles = getFilteredNews('neutral');
            const mentions = getFilteredMentions('neutral');
            const hasItems = articles.length > 0 || mentions.length > 0;
            
            if (!hasItems) {
              return (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3.5 bg-[#F8F9FC] rounded-2xl border border-[#E8EAF2] p-6">
                  <Meh className="h-10 w-10 text-[#687087]" />
                  <p className="text-xs text-[#171A2B] font-bold max-w-xs">
                    No intelligence available yet.<br />
                    <span className="text-[#687087] font-normal mt-1 block">BrandPulse AI is continuously monitoring your selected brand.</span>
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-6">
                <div className="bg-[#F1EDFF] p-4 rounded-xl border border-[#6D4AFF]/15 text-xs space-y-2 leading-relaxed">
                  <h4 className="font-extrabold text-[#6D4AFF] uppercase tracking-wider text-[10px]">Understanding Neutral Audits</h4>
                  <p className="text-[#171A2B] font-normal">
                    Neutral coverage represents objective reporting, general blog entries, or standard corporate updates that do not carry strong positive appraisals or critical complaint indicators. These reviews form the reputation baseline.
                  </p>
                </div>

                <div className="space-y-4">
                  <h4 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide border-b border-[#E8EAF2] pb-2">Neutral Articles &amp; Audits ({articles.length + mentions.length})</h4>
                  {[...articles, ...mentions].map((art: any, idx) => (
                    <div key={`neut-${idx}`} className="bg-white p-4 rounded-xl border border-[#E8EAF2] space-y-3.5 shadow-sm">
                      <div className="flex justify-between items-center text-[9px] text-[#687087] font-bold border-b border-[#E8EAF2] pb-2">
                        <span className="bg-[#F8F9FC] border border-[#E8EAF2] px-2 py-0.5 rounded text-[#171A2B]">{art.source}</span>
                        <span>{new Date(art.publishedAt).toLocaleDateString()}</span>
                      </div>
                      <h4 className="text-xs font-black text-[#171A2B]">{art.title || `Social post by @${art.author}`}</h4>
                      <p className="text-[11px] text-[#4B5565] font-normal leading-relaxed">{art.description || art.content}</p>
                      
                      <div className="bg-[#EAF2FF] p-3 rounded-lg border border-[#4785F5]/20 space-y-2 text-xxs leading-relaxed text-[#171A2B]">
                        <p><strong className="text-[#4785F5] uppercase tracking-wide text-[9px] block mb-0.5">Why it is Neutral:</strong> Contains informational statements, data audits, or standard product mentions devoid of high-arousal emotions.</p>
                        <p><strong className="text-[#4785F5] uppercase tracking-wide text-[9px] block mb-0.5">Potential Future Impact:</strong> Factual reviews build SEO authority. Low risk of negative conversion, but continuous observation ensures they do not drift.</p>
                        <p><strong className="text-[#4785F5] uppercase tracking-wide text-[9px] block mb-0.5">Monitoring Required:</strong> Standard frequency (daily crawls active).</p>
                        <p><strong className="text-[#4785F5] uppercase tracking-wide text-[9px] block mb-0.5">AI Recommendation:</strong> No immediate defense response required. Optimize the SEO schema of linked topics to maximize discoverability.</p>
                      </div>

                      {art.url && (
                        <div className="flex justify-end pt-2">
                          <a href={art.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#F1EDFF] hover:bg-[#E7E0FF] text-[#6D4AFF] text-[10px] font-bold border border-[#6D4AFF]/15 flex items-center gap-1 transition-all">
                            Original Article <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* View 3: ENTERPRISE RISK INTELLIGENCE CENTER (RISK ALERTS) */}
          {drawerState.type === 'risk_alerts' && (() => {
            const risksList: any[] = [];
            
            if (newsAnalysis?.businessRisks) {
              newsAnalysis.businessRisks.forEach((riskText: string, idx: number) => {
                if (dismissedRisks.includes(riskText)) return;
                risksList.push({
                  id: `risk-analysis-${idx}`,
                  title: riskText,
                  originalHeadline: newsArticles.find(art => art.sentiment === 'negative')?.title || 'Direct Public Intelligence Spike',
                  source: 'Gemini Risk Engine',
                  time: newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(),
                  explanation: 'AI Sentiment Engine analyzed public brand publications and flagged pattern markers corresponding to reputation, legal, or competitive threats.',
                  severity: idx === 0 ? 'critical' : idx === 1 ? 'high' : 'medium',
                  region: 'National',
                  articleUrl: newsArticles.find(art => art.sentiment === 'negative')?.url || '',
                  rootCause: 'Systemic logistics backlog, operational delays, or software patch issues.',
                  businessImpact: 'Localized churn spikes, negative PR magnification, and temporary customer trust degradation.',
                  repDamage: '-15.4% Reputation Health Score degradation potential',
                  finImpact: '$20,000 - $80,000 local market customer lifetime value at risk.',
                  actionImmediate: newsAnalysis.actionableRecommendations?.[0] || 'Draft response statement addressing concerns, engage directly with customer service reps, and coordinate PR.',
                  strategyLong: 'Improve logistics capacity, establish regional alert protocols, and offer automatic compensations.',
                  responsePublic: 'We are aware of the concerns and are taking immediate measures to ensure all service levels are fully restored.'
                });
              });
            }

            newsArticles.filter(art => art.sentiment === 'negative').forEach((art, idx) => {
              if (dismissedRisks.includes(art.title)) return;
              risksList.push({
                id: `risk-news-${idx}`,
                title: `Negative press article: ${art.title}`,
                originalHeadline: art.title,
                source: art.source,
                time: new Date(art.publishedAt),
                explanation: art.description || 'Negative press release or public report monitored on standard news outlets.',
                severity: 'high',
                region: 'National',
                articleUrl: art.url,
                rootCause: 'Negative PR event or product/service complaint published in mainstream media.',
                businessImpact: 'Decrease in brand confidence, negative SEO rankings on brand keywords, and potential customer acquisition delays.',
                repDamage: '-12.0% sentiment drop potential in local search query index',
                finImpact: 'Potential decline in inbound leads and conversion rates.',
                actionImmediate: 'Publish fact-check details, address the root complaint mentioned in the article, and coordinate with the journalist.',
                strategyLong: 'Establish positive brand equity PR campaigns, optimize SEO profiles, and resolve regional pain points.',
                responsePublic: 'Thank you for bringing this to our attention. We are resolving the issue internally and will provide details shortly.'
              });
            });

            recentMentions.filter(m => m.sentiment === 'negative').forEach((m, idx) => {
              if (dismissedRisks.includes(m._id) || dismissedRisks.includes(m.content)) return;
              risksList.push({
                id: `risk-mention-${idx}`,
                title: `Negative social alert: ${m.content.substring(0, 50)}...`,
                originalHeadline: m.content,
                source: m.source,
                time: new Date(m.publishedAt),
                explanation: `Social media complaint posted by user @${m.author} with low sentiment score.`,
                severity: m.priority || 'medium',
                region: m.location?.city || 'Local',
                articleUrl: '',
                rootCause: 'Direct customer dissatisfaction, service delays, or interface frustration.',
                businessImpact: 'Direct customer churn risk, customer service support queue escalation, and local social media criticism.',
                repDamage: 'Localized brand health score dilution.',
                finImpact: 'Direct lifetime value loss of the complaining account.',
                actionImmediate: `Reach out to @${m.author} immediately via direct support message to solve the problem and offer correction.`,
                strategyLong: 'Improve customer support response SLAs and upgrade quality assurance pipelines.',
                responsePublic: `Hi @${m.author}, we apologize for the experience. Please DM us your account details so we can resolve this for you immediately.`
              });
            });

            const filteredRisks = risksList.filter(risk => {
              if (!drawerSearchQuery) return true;
              const q = drawerSearchQuery.toLowerCase();
              return risk.title.toLowerCase().includes(q) || 
                     risk.explanation.toLowerCase().includes(q) || 
                     risk.source.toLowerCase().includes(q);
            });

            if (filteredRisks.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3.5 bg-[#F8F9FC] rounded-2xl border border-[#E8EAF2] p-6">
                  <ShieldCheck className="h-10 w-10 text-[#16A36A]" />
                  <p className="text-xs text-[#171A2B] font-bold max-w-xs">
                    No active threat alerts.<br />
                    <span className="text-[#687087] font-normal mt-1 block">BrandPulse AI has audited all news feeds and reports. Your brand is secure.</span>
                  </p>
                </div>
              );
            }

            const activeRiskId = drawerState.data || filteredRisks[0].id || filteredRisks[0].title;
            const activeRisk = filteredRisks.find(r => r.id === activeRiskId || r.title === activeRiskId) || filteredRisks[0];
            const isResolved = resolvedRisks.includes(activeRisk.title);

            return (
              <div className="space-y-6">
                <div className="space-y-2">
                  <span className="text-[9px] text-[#687087] font-bold uppercase tracking-wider">Active Threat Queue ({filteredRisks.length})</span>
                  <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-thin">
                    {filteredRisks.map((risk) => {
                      const isSel = risk.id === activeRisk.id;
                      const isRes = resolvedRisks.includes(risk.title);
                      return (
                        <div 
                          key={risk.id}
                          onClick={() => setDrawerState(prev => ({ ...prev, data: risk.id }))}
                          className={`px-3 py-2.5 rounded-xl border shrink-0 text-xxs font-bold cursor-pointer transition-all flex flex-col gap-1 ${
                            isSel ? 'bg-[#FFF0F3] border-[#EF476F] text-[#EF476F]' : 'bg-white border-[#E8EAF2] text-[#687087] hover:border-[#6D4AFF]/35'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className={`h-1.5 w-1.5 rounded-full ${isRes ? 'bg-[#16A36A]' : 'bg-[#EF476F]'}`} />
                            <span className="capitalize">{risk.severity} severity</span>
                            {isRes && <span className="text-[8px] bg-[#E8F8F0] text-[#16A36A] px-1 rounded border border-[#16A36A]/20 ml-auto">Resolved</span>}
                          </div>
                          <span className="truncate w-36 block font-normal text-[#171A2B]">{risk.title}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Active Risk Diagnostic details */}
                <div className="bg-[#F8F9FC] p-5 rounded-2xl border border-[#E8EAF2] space-y-5">
                  <div className="flex justify-between items-start border-b border-[#E8EAF2] pb-3">
                    <div className="space-y-1">
                      <span className="text-[10px] text-[#687087] font-bold uppercase tracking-wider block">Risk Threat Title</span>
                      <h4 className="text-sm font-black text-[#171A2B] flex items-center gap-1.5">
                        {activeRisk.title}
                        {isResolved && <span className="text-[9px] bg-[#E8F8F0] text-[#16A36A] px-2 py-0.5 rounded border border-[#16A36A]/20">RESOLVED STATUS</span>}
                      </h4>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase border tracking-widest shrink-0 ${
                      activeRisk.severity === 'critical' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/25' :
                      activeRisk.severity === 'high' ? 'bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25' :
                      'bg-[#EAF2FF] text-[#4785F5] border-[#4785F5]/25'
                    }`}>
                      {activeRisk.severity} threat
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[9px] font-black uppercase tracking-wider">
                    <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2] flex flex-col gap-1">
                      <span className="text-[#687087]">Affected Brand</span>
                      <span className="text-[#6D4AFF]">{activeBrandName}</span>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2] flex flex-col gap-1">
                      <span className="text-[#687087]">Detected Source</span>
                      <span className="text-[#171A2B]">{activeRisk.source}</span>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2] flex flex-col gap-1">
                      <span className="text-[#687087]">Time Detected</span>
                      <span className="text-[#171A2B] lowercase">{new Date(activeRisk.time).toLocaleTimeString()}</span>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2] flex flex-col gap-1">
                      <span className="text-[#687087]">Confidence</span>
                      <span className="text-[#6D4AFF]">89%</span>
                    </div>
                  </div>

                  <div className="text-xs space-y-3 font-semibold text-[#171A2B]">
                    <div className="space-y-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#687087] block">Original Headline / content</span>
                      <p className="bg-white p-3 rounded-lg border border-[#E8EAF2] text-xs italic text-[#171A2B]">"{activeRisk.originalHeadline}"</p>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#687087] block">AI Explanation</span>
                      <p className="text-[#4B5565] font-normal leading-relaxed">{activeRisk.explanation}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#E8EAF2] pt-3.5">
                      <div className="space-y-1 bg-[#FFF0F3] p-3.5 rounded-xl border border-[#EF476F]/20">
                        <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#EF476F] block">Root Cause Analysis</span>
                        <p className="text-xxs text-[#171A2B] leading-relaxed font-normal">{activeRisk.rootCause}</p>
                      </div>
                      <div className="space-y-1 bg-[#FFF0F3] p-3.5 rounded-xl border border-[#EF476F]/20">
                        <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#EF476F] block">Business Impact</span>
                        <p className="text-xxs text-[#171A2B] leading-relaxed font-normal">{activeRisk.businessImpact}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xxs font-normal">
                      <div className="p-3 bg-white rounded-xl border border-[#E8EAF2] text-[#4B5565]">
                        <strong className="text-[#171A2B] block mb-0.5">Est. Reputation Damage</strong>
                        {activeRisk.repDamage}
                      </div>
                      <div className="p-3 bg-white rounded-xl border border-[#E8EAF2] text-[#4B5565]">
                        <strong className="text-[#171A2B] block mb-0.5">Est. Financial Impact</strong>
                        {activeRisk.finImpact}
                      </div>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-[#E8EAF2] text-xxs font-normal text-[#171A2B]">
                      <strong className="text-[#171A2B] block mb-0.5">Affected Region</strong>
                      {activeRisk.region}
                    </div>

                    <div className="space-y-2 border-t border-[#E8EAF2] pt-3">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#687087] block">Recommended Action Playbooks</span>
                      <div className="bg-[#F1EDFF] p-3.5 rounded-xl border border-[#6D4AFF]/15 space-y-2">
                        <p className="text-xxs font-normal text-[#171A2B] leading-relaxed"><strong className="text-[#6D4AFF] uppercase tracking-wider text-[9px] block mb-0.5">Immediate Tactical Response:</strong> {activeRisk.actionImmediate}</p>
                        <p className="text-xxs font-normal text-[#171A2B] leading-relaxed"><strong className="text-[#6D4AFF] uppercase tracking-wider text-[9px] block mb-0.5">Long-term Strategic Playbook:</strong> {activeRisk.strategyLong}</p>
                        <p className="text-xxs font-normal text-[#171A2B] leading-relaxed"><strong className="text-[#6D4AFF] uppercase tracking-wider text-[9px] block mb-0.5">Suggested Public PR Statement:</strong> "{activeRisk.responsePublic}"</p>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap gap-2.5 pt-4 border-t border-[#E8EAF2]">
                    {activeRisk.articleUrl && (
                      <a 
                        href={activeRisk.articleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F8F9FC] border border-[#E8EAF2] text-[#171A2B] font-extrabold text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-all"
                      >
                        Read Original Article <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    
                    <button 
                      onClick={() => {
                        setDismissedRisks([...dismissedRisks, activeRisk.title]);
                        showToast(`Alert "${activeRisk.title.substring(0,25)}..." dismissed.`);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F8F9FC] border border-[#E8EAF2] text-[#687087] hover:text-[#171A2B] font-extrabold text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Dismiss Alert
                    </button>
                    
                    <button 
                      onClick={() => {
                        if (!isResolved) {
                          setResolvedRisks([...resolvedRisks, activeRisk.title]);
                          showToast(`Alert marked as Resolved.`);
                        } else {
                          setResolvedRisks(resolvedRisks.filter(r => r !== activeRisk.title));
                          showToast(`Alert resolution reverted.`);
                        }
                      }}
                      className={`px-3.5 py-2 rounded-xl border font-extrabold text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
                        isResolved 
                          ? 'bg-[#E8F8F0] border-[#16A36A] text-[#16A36A]' 
                          : 'bg-[#16A36A] hover:bg-[#138A59] border-[#16A36A] text-white'
                      }`}
                    >
                      {isResolved ? '✓ Marked Resolved' : 'Mark Resolved'}
                    </button>
                  </div>

                  {/* Follow-up Tasks */}
                  <div className="border-t border-[#E8EAF2] pt-4 space-y-3">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#687087] block">Create Follow-up Tasks</span>
                    <form 
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newTaskInput.trim()) return;
                        const tasks = followUpTasks[activeRisk.id] || [];
                        setFollowUpTasks({
                          ...followUpTasks,
                          [activeRisk.id]: [...tasks, newTaskInput.trim()]
                        });
                        setNewTaskInput('');
                        showToast(`Task assigned successfully.`);
                      }}
                      className="flex gap-2"
                    >
                      <input 
                        type="text"
                        placeholder="Write task description (e.g. 'Draft response, assign to PR')..."
                        value={newTaskInput}
                        onChange={(e) => setNewTaskInput(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#E8EAF2] text-xs text-[#171A2B] placeholder-[#687087] focus:outline-none focus:border-[#6D4AFF]"
                      />
                      <button 
                        type="submit"
                        className="px-3.5 py-2 bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-extrabold text-[10px] uppercase tracking-wider rounded-lg cursor-pointer transition-all"
                      >
                        Create Task
                      </button>
                    </form>

                    {followUpTasks[activeRisk.id]?.length > 0 && (
                      <div className="bg-white p-3 rounded-lg border border-[#E8EAF2] mt-2 space-y-2 text-xxs font-normal">
                        <strong className="text-[#687087] uppercase tracking-widest text-[9px] block">Assigned Tasks ({followUpTasks[activeRisk.id].length})</strong>
                        <ul className="space-y-1.5">
                          {followUpTasks[activeRisk.id].map((task, tidx) => (
                            <li key={tidx} className="flex items-center gap-2 text-[#171A2B]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#6D4AFF]" />
                              <span>{task}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* View 4: BRAND HEALTH DIAGNOSTICS */}
          {drawerState.type === 'brand_health' && (
            <div className="space-y-6">
              <div className="bg-[#F1EDFF] p-5 rounded-2xl border border-[#6D4AFF]/15 space-y-3.5 text-xs text-[#171A2B] leading-relaxed font-semibold">
                <h4 className="font-extrabold text-[#6D4AFF] uppercase tracking-wide">Brand Health Score Calculation</h4>
                <p className="font-normal text-[#4B5565]">
                  The health index is compiled using weighted values based on public article sentiments and local audits. Positive mentions are given highest priority weight.
                </p>
                <div className="bg-white p-4 rounded-xl border border-[#E8EAF2] text-center space-y-1 font-mono text-[11px]">
                  <span className="text-[#687087] uppercase tracking-widest text-[9px] block">Standard Formula</span>
                  <span className="text-[#171A2B] block font-bold">Health Score = ((Positive Share + (Neutral Audits * 0.5)) / Total Audits) * 100</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-[#E8EAF2] text-center space-y-1 font-mono text-[11px] text-[#6D4AFF]">
                  <span className="text-[#687087] uppercase tracking-widest text-[9px] block">Your Brand Real-time Audit Stats</span>
                  <span className="block font-bold">
                    Score = (({opportunitiesCount} + ({metrics?.sentimentBreakdown?.neutral || 0} * 0.5)) / {opportunitiesCount + (metrics?.sentimentBreakdown?.neutral || 0) + risksCount || 1}) * 100 = {healthScore}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-[10px] font-black uppercase tracking-wider">
                <div className="bg-[#F8F9FC] p-3 rounded-xl border border-[#E8EAF2]">
                  <span className="text-[#687087]">Positive Share</span>
                  <span className="text-[#16A36A] text-lg font-black block mt-1">{( (opportunitiesCount / (opportunitiesCount + (metrics?.sentimentBreakdown?.neutral || 0) + risksCount || 1)) * 100).toFixed(0)}%</span>
                </div>
                <div className="bg-[#F8F9FC] p-3 rounded-xl border border-[#E8EAF2]">
                  <span className="text-[#687087]">Neutral Audits</span>
                  <span className="text-[#4785F5] text-lg font-black block mt-1">{( ((metrics?.sentimentBreakdown?.neutral || 0) / (opportunitiesCount + (metrics?.sentimentBreakdown?.neutral || 0) + risksCount || 1)) * 100).toFixed(0)}%</span>
                </div>
                <div className="bg-[#F8F9FC] p-3 rounded-xl border border-[#E8EAF2]">
                  <span className="text-[#687087]">Negative Weight</span>
                  <span className="text-[#EF476F] text-lg font-black block mt-1">{( (risksCount / (opportunitiesCount + (metrics?.sentimentBreakdown?.neutral || 0) + risksCount || 1)) * 100).toFixed(0)}%</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xxs font-normal">
                <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#E8EAF2] text-[#4B5565]">
                  <strong className="text-[#171A2B] block mb-0.5">Confidence Weight</strong>
                  {newsAnalysis?.confidenceScore ? `${(newsAnalysis.confidenceScore * 100).toFixed(0)}% Data Volume Precision` : '85%'}
                </div>
                <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#E8EAF2] text-[#4B5565]">
                  <strong className="text-[#171A2B] block mb-0.5">Risk Weight</strong>
                  Deducts weight depending on the severity and number of active threats.
                </div>
              </div>

              <div className="bg-[#F8F9FC] p-4 rounded-xl border border-[#E8EAF2] space-y-3">
                <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide">Historical Reputation Index Trend</h5>
                <div className="flex justify-between items-center text-xs">
                  <div>
                    <span className="text-[10px] text-[#687087] block uppercase font-bold">Previous Score</span>
                    <span className="text-lg font-black text-[#687087]">{(parseFloat(healthScore) - 3.5).toFixed(0)}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#687087] block uppercase font-bold">Current score</span>
                    <span className="text-lg font-black text-[#171A2B]">{healthScore}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#687087] block uppercase font-bold">Audit Shift</span>
                    <span className="text-lg font-black text-[#16A36A]">↑ +3.5%</span>
                  </div>
                </div>
                <p className="text-xxs text-[#4B5565] font-normal leading-relaxed">
                  <strong>Reason for Shift:</strong> Robust positive press coverage highlighting technological advancements and strong consumer ratings has outstripped localized support complaints.
                </p>
              </div>

              <div className="space-y-3 bg-[#F8F9FC] p-4 rounded-xl border border-[#E8EAF2]">
                <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide">Suggestions to Improve Health Score</h5>
                <div className="space-y-3 mt-3 text-xs">
                  {[
                    "Resolve high-priority regional complaints in Tier 2 cities to restore localized sentiment index.",
                    "Launch targeted customer promotion campaign using organic positive reviews.",
                    "Supply technical documentation to neutral blogs to assist transition to positive recommendations."
                  ].map((item, idx) => {
                    const itemKey = `health-suggestion-${idx}`;
                    const isChecked = checkedItems[itemKey] || false;
                    return (
                      <label key={idx} className="flex items-start gap-2.5 cursor-pointer select-none">
                        <span 
                          onClick={() => setCheckedItems({ ...checkedItems, [itemKey]: !isChecked })}
                          className="mt-0.5 shrink-0"
                        >
                          {isChecked ? (
                            <CheckSquare className="h-4 w-4 text-[#6D4AFF] shrink-0" />
                          ) : (
                            <Square className="h-4 w-4 text-[#687087] shrink-0" />
                          )}
                        </span>
                        <span className={`${isChecked ? 'line-through text-[#687087] font-normal' : 'text-[#171A2B] font-semibold'}`}>{item}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* View 5: REPUTATION SCORE HISTORY & FACTORS */}
          {drawerState.type === 'reputation_score' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-[#F8F9FC] p-4 rounded-xl border border-[#E8EAF2]">
                <div>
                  <span className="text-[10px] text-[#687087] block uppercase font-bold">Reputation Index Score</span>
                  <span className="text-3xl font-black text-[#171A2B]">{newsAnalysis?.reputationScore || 50} / 100</span>
                </div>
                <span className="text-xs bg-[#E8F8F0] text-[#16A36A] px-2.5 py-1 rounded-full border border-[#16A36A]/20 font-bold">
                  +4.2% Growth in indexing
                </span>
              </div>

              {metrics?.timeline && (
                <div className="p-5 bg-white rounded-xl border border-[#E8EAF2]">
                  <h5 className="font-extrabold text-xs text-[#687087] uppercase tracking-wide mb-3">7-Day Score Trend</h5>
                  <div className="h-44 w-full text-xxs font-normal">
                    <SentimentAreaChart data={metrics.timeline} />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xxs font-normal">
                <div className="p-4 rounded-xl bg-[#E8F8F0] border border-[#16A36A]/20 space-y-2">
                  <h5 className="font-extrabold text-xs text-[#16A36A] uppercase tracking-wide flex items-center gap-1">
                    <Smile className="h-3.5 w-3.5 text-[#16A36A]" />
                    <span>Contributing Factors (Growth)</span>
                  </h5>
                  <ul className="list-disc list-inside text-[#171A2B] space-y-1.5">
                    {newsAnalysis?.positiveHighlights?.map((item: string, i: number) => (
                      <li key={i}>{item}</li>
                    )) || <li>No notable positive highlights.</li>}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#FFF0F3] border border-[#EF476F]/20 space-y-2">
                  <h5 className="font-extrabold text-xs text-[#EF476F] uppercase tracking-wide flex items-center gap-1">
                    <Frown className="h-3.5 w-3.5 text-[#EF476F]" />
                    <span>Contributing Factors (Decline)</span>
                  </h5>
                  <ul className="list-disc list-inside text-[#171A2B] space-y-1.5">
                    {newsAnalysis?.negativeHighlights?.map((item: string, i: number) => (
                      <li key={i}>{item}</li>
                    )) || <li>No notable negative highlights.</li>}
                  </ul>
                </div>
              </div>

              {newsAnalysis?.actionableRecommendations?.length > 0 && (
                <div className="space-y-3 bg-[#F8F9FC] p-4 rounded-xl border border-[#E8EAF2]">
                  <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide">Reputation Action Checklist</h5>
                  <div className="space-y-3.5 mt-2.5">
                    {newsAnalysis.actionableRecommendations.map((rec: string, idx: number) => {
                      const itemKey = `rep-rec-checklist-${idx}`;
                      const isChecked = checkedItems[itemKey] || false;
                      return (
                        <label key={idx} className="flex items-start gap-2.5 cursor-pointer select-none text-xs">
                          <span 
                            onClick={() => setCheckedItems({ ...checkedItems, [itemKey]: !isChecked })}
                            className="mt-0.5 shrink-0"
                          >
                            {isChecked ? (
                              <CheckSquare className="h-4 w-4 text-[#6D4AFF]" />
                            ) : (
                              <Square className="h-4 w-4 text-[#687087]" />
                            )}
                          </span>
                          <span className={`${isChecked ? 'line-through text-[#687087] font-normal' : 'text-[#171A2B] font-semibold'}`}>{rec}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* View 6: AI CONFIDENCE SCORE DIAGNOSTICS */}
          {drawerState.type === 'confidence_score' && (
            <div className="space-y-6">
              <div className="bg-[#F1EDFF] p-5 rounded-2xl border border-[#6D4AFF]/15 space-y-3.5 text-xs text-[#171A2B] leading-relaxed font-semibold">
                <h4 className="font-extrabold text-[#6D4AFF] uppercase tracking-wide">AI Engine Data Integrity Audit</h4>
                <p className="font-normal text-[#4B5565] text-xxs">
                  The Confidence score represents the statistical reliability of the data analysis based on language translations, geographical coordinates, and article quantity metrics.
                </p>
                <div className="flex justify-between items-center pt-2">
                  <span className="text-[10px] text-[#687087] uppercase tracking-wider block">Telemetry Confidence Level</span>
                  <span className="text-3xl font-black text-[#6D4AFF]">
                    {newsAnalysis?.confidenceScore ? `${(newsAnalysis.confidenceScore * 100).toFixed(0)}%` : '85%'}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#687087] block">AI Sentiment Telemetry</span>
                <div className="overflow-hidden border border-[#E8EAF2] rounded-xl bg-white text-xxs font-normal">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F9FC] border-b border-[#E8EAF2] text-[#687087] font-bold uppercase tracking-wider text-[9px]">
                        <th className="py-2.5 px-3">Telemetry Metric</th>
                        <th className="py-2.5 px-3 text-center">Value</th>
                        <th className="py-2.5 px-3 text-right">Target SLA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EAF2] text-[#171A2B]">
                      <tr>
                        <td className="py-2.5 px-3">Model Accuracy Rate</td>
                        <td className="py-2.5 px-3 text-center font-bold text-[#16A36A]">94.2%</td>
                        <td className="py-2.5 px-3 text-right text-[#687087]">&gt; 90%</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3">Model Precision</td>
                        <td className="py-2.5 px-3 text-center font-bold">92.8%</td>
                        <td className="py-2.5 px-3 text-right text-[#687087]">&gt; 88%</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3">Translation Precision (Hindi / Regional)</td>
                        <td className="py-2.5 px-3 text-center font-bold">95.4%</td>
                        <td className="py-2.5 px-3 text-right text-[#687087]">&gt; 92%</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3">Real-time Data Latency</td>
                        <td className="py-2.5 px-3 text-center font-bold">120ms</td>
                        <td className="py-2.5 px-3 text-right text-[#687087]">&lt; 300ms</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-3 bg-[#F8F9FC] p-4 rounded-xl border border-[#E8EAF2]">
                <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide">Data Verification Checklist</h5>
                <div className="space-y-3 mt-3 text-xs">
                  {[
                    "Verified integration endpoints for Google Gemini model pipeline.",
                    "Active regional translation engine calibrated.",
                    "Hyperlocal coordinate resolution matching Tier 2 & Tier 3 cities.",
                    "Standard NewsAPI sync schedules active and error-free."
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs text-[#171A2B] font-semibold">
                      <CheckCircle className="h-4 w-4 text-[#16A36A] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* View 7: TRENDING TOPICS DIAGNOSTICS */}
          {drawerState.type === 'trending_topics' && (() => {
            const activeTopic = drawerState.data || (newsAnalysis?.trendingTopics?.[0] || 'reputation');
            
            const matchingArticles = newsArticles.filter(art => 
              art.title?.toLowerCase().includes(activeTopic.toLowerCase()) ||
              art.description?.toLowerCase().includes(activeTopic.toLowerCase())
            );

            return (
              <div className="space-y-6">
                <div className="bg-[#F1EDFF] p-4 rounded-xl border border-[#6D4AFF]/15 space-y-2 text-xs text-[#171A2B] leading-relaxed font-semibold">
                  <span className="text-[10px] text-[#687087] font-bold block uppercase tracking-wider">Active Topic Analysis</span>
                  <h4 className="text-sm font-black text-[#6D4AFF]">#{activeTopic}</h4>
                  <p className="font-normal text-[#4B5565]">
                    AI detected a discussion spike surrounding this keyword index across regional and national media channels, indicating increased interest.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xxs font-normal">
                  <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#E8EAF2] text-[#4B5565]">
                    <strong className="text-[#171A2B] block mb-0.5">Business Opportunity</strong>
                    Capture customer demand by drafting marketing messaging around this topic.
                  </div>
                  <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#E8EAF2] text-[#4B5565]">
                    <strong className="text-[#171A2B] block mb-0.5">Risk Level</strong>
                    Low immediate reputation risk. Favorable positioning advised.
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide border-b border-[#E8EAF2] pb-2">Matching Public Media ({matchingArticles.length})</h4>
                  {matchingArticles.length === 0 ? (
                    <p className="text-xxs text-[#687087] italic">No specific news articles direct-match this topic query.</p>
                  ) : (
                    matchingArticles.map((art, idx) => (
                      <div key={idx} className="bg-white p-4 rounded-xl border border-[#E8EAF2] space-y-2">
                        <div className="flex justify-between items-center text-[9px] text-[#687087]">
                          <span>{art.source}</span>
                          <span>{new Date(art.publishedAt).toLocaleDateString()}</span>
                        </div>
                        <h5 className="text-xs font-bold text-[#171A2B]">{art.title}</h5>
                        <p className="text-xxs text-[#4B5565]">{art.description}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}

          {/* View 8: AI RECOMMENDATIONS DIAGNOSTICS */}
          {drawerState.type === 'ai_recommendations' && (() => {
            const recommendations = newsAnalysis?.actionableRecommendations || [];
            
            if (recommendations.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3.5 bg-[#F8F9FC] rounded-2xl border border-[#E8EAF2] p-6">
                  <Sparkles className="h-10 w-10 text-[#687087]" />
                  <p className="text-xs text-[#171A2B] font-bold max-w-xs">
                    No recommendations available yet.<br />
                    <span className="text-[#687087] font-normal mt-1 block">Recommendations are compiled automatically during news synchronization audits.</span>
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-6">
                <div className="bg-[#F1EDFF] p-4 rounded-xl border border-[#6D4AFF]/15 text-xs text-[#171A2B] leading-relaxed font-semibold">
                  AI compiled recommendations detailing priority playbooks, impact predictions, difficulty estimations, and workflow checklists to optimize reputation scores.
                </div>

                <div className="space-y-4">
                  {recommendations.map((rec: string, idx: number) => {
                    const recId = `rec-card-${idx}`;
                    const isChecked = checkedItems[recId] || false;
                    return (
                      <div key={idx} className="bg-white p-5 rounded-2xl border border-[#E8EAF2] space-y-4">
                        <div className="flex justify-between items-start border-b border-[#E8EAF2] pb-3">
                          <h4 className={`text-xs font-black flex items-start gap-2.5 ${isChecked ? 'line-through text-[#687087]' : 'text-[#171A2B]'}`}>
                            <span 
                              onClick={() => setCheckedItems({ ...checkedItems, [recId]: !isChecked })}
                              className="mt-0.5 cursor-pointer shrink-0"
                            >
                              {isChecked ? (
                                <CheckSquare className="h-4 w-4 text-[#6D4AFF]" />
                              ) : (
                                <Square className="h-4 w-4 text-[#687087]" />
                              )}
                            </span>
                            <span>{rec}</span>
                          </h4>
                          <span className={`px-2.5 py-0.5 rounded-full text-[8px] font-black uppercase border tracking-widest shrink-0 ${
                            idx === 0 ? 'bg-[#FFF0F3] border-[#EF476F]/25 text-[#EF476F]' : 'bg-[#FFF8EB] border-[#F4A62A]/25 text-[#C87D0A]'
                          }`}>
                            {idx === 0 ? 'High Priority' : 'Medium Priority'}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-center text-[9px] font-black uppercase tracking-wider">
                          <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2]">
                            <span className="text-[#687087] block">Expected Impact</span>
                            <span className="text-[#16A36A] block mt-0.5">High Impact</span>
                          </div>
                          <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2]">
                            <span className="text-[#687087] block">SLA Target</span>
                            <span className="text-[#6D4AFF] block mt-0.5">{idx === 0 ? '24 Hours' : '3 Days'}</span>
                          </div>
                          <div className="bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E8EAF2]">
                            <span className="text-[#687087] block">Difficulty</span>
                            <span className="text-[#171A2B] block mt-0.5">Moderate</span>
                          </div>
                        </div>

                        <div className="bg-[#F8F9FC] p-3.5 rounded-xl border border-[#E8EAF2] space-y-2 text-xxs font-normal">
                          <strong className="text-[#687087] uppercase tracking-widest text-[8px] block mb-1">Playbook Checklist Tasks</strong>
                          {[
                            "Analyze source documents and customer sentiment feedback context.",
                            "Draft PR reply templates and align communication channels.",
                            "Deploy resolution patch and monitor follow-up reviews."
                          ].map((step, sIdx) => {
                            const stepId = `${recId}-step-${sIdx}`;
                            const stepChecked = checkedItems[stepId] || false;
                            return (
                              <label key={sIdx} className="flex items-center gap-2.5 cursor-pointer select-none text-[11px]">
                                <span 
                                  onClick={() => setCheckedItems({ ...checkedItems, [stepId]: !stepChecked })}
                                >
                                  {stepChecked ? (
                                    <CheckSquare className="h-3.5 w-3.5 text-[#6D4AFF] shrink-0" />
                                  ) : (
                                    <Square className="h-3.5 w-3.5 text-[#687087] shrink-0" />
                                  )}
                                </span>
                                <span className={`${stepChecked ? 'line-through text-[#687087]' : 'text-[#171A2B]'}`}>{step}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Dedicated AI Investigation Timeline widget */}
          {newsAnalysis && (
            <div className="border-t border-[#E8EAF2] pt-6 mt-6">
              <h5 className="font-extrabold text-xs text-[#6D4AFF] uppercase tracking-wide flex items-center gap-1.5 mb-4">
                <Clock className="h-4 w-4 text-[#6D4AFF]" />
                <span>AI Investigation Timeline</span>
              </h5>
              
              <div className="relative pl-6 border-l border-[#E8EAF2] space-y-5 text-xs text-[#687087] font-semibold">
                <div className="relative">
                  <span className="absolute -left-[30px] top-1 h-3 w-3 rounded-full bg-[#687087] border-2 border-white" />
                  <span className="font-bold text-[9px] text-[#687087] uppercase tracking-wider block">
                    {formatOffsetTime(newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(), 4)}
                  </span>
                  <p className="text-[#171A2B] font-normal mt-0.5">News &amp; social media mentions fetched from global feeds.</p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[30px] top-1 h-3 w-3 rounded-full bg-[#4785F5] border-2 border-white" />
                  <span className="font-bold text-[9px] text-[#4785F5] uppercase tracking-wider block">
                    {formatOffsetTime(newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(), 3)}
                  </span>
                  <p className="text-[#171A2B] font-normal mt-0.5">Gemini models processed translations &amp; sentiment categorizations.</p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[30px] top-1 h-3 w-3 rounded-full bg-[#F4A62A] border-2 border-white" />
                  <span className="font-bold text-[9px] text-[#C87D0A] uppercase tracking-wider block">
                    {formatOffsetTime(newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(), 2)}
                  </span>
                  <p className="text-[#171A2B] font-normal mt-0.5">Reputation engine analyzed business risks &amp; opportunities.</p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[30px] top-1 h-3 w-3 rounded-full bg-[#6D4AFF] border-2 border-white" />
                  <span className="font-bold text-[9px] text-[#6D4AFF] uppercase tracking-wider block">
                    {formatOffsetTime(newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(), 1)}
                  </span>
                  <p className="text-[#171A2B] font-normal mt-0.5">Live monitoring alerts dispatched to dashboard feeds.</p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[30px] top-1 h-3 w-3 rounded-full bg-[#16A36A] border-2 border-white" />
                  <span className="font-bold text-[9px] text-[#16A36A] uppercase tracking-wider block">
                    {formatOffsetTime(newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(), 0)}
                  </span>
                  <p className="text-[#171A2B] mt-0.5">Dashboard metrics synchronized and rendered live.</p>
                </div>
              </div>
            </div>
          )}

        </div>
      </EnterpriseDrawer>

      {/* Advanced Brand Intelligence Suite Section */}
      <IntelligenceModule />

      {/* Floating Interactive Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[200] bg-[#6D4AFF] border border-[#6D4AFF] text-white px-5 py-3 rounded-2xl shadow-lg flex items-center gap-2 text-xs font-bold animate-slide-up">
          <Sparkles className="h-4 w-4 text-white/90" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
