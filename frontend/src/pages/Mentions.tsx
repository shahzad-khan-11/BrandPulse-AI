import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import axios from 'axios';
import api, { cachedGet } from '../services/api';
import {
  Search,
  Sparkles,
  Building2,
  SlidersHorizontal,
  MapPin,
  Globe,
  Calendar,
  MessageSquare,
  Reply,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Link2,
  Edit3,
  Trash2,
  ClipboardPlus,
  Bot,
} from 'lucide-react';
import ReplyComposer from '../components/ReplyComposer';
import { useCopilotContext } from '../context/CopilotContext';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SearchableSelect,
  Select,
  SkeletonCard,
  Textarea,
  Tooltip,
  useToast,
} from '../components/ui';
import { EASE_OUT_EXPO } from '../lib/motion';

interface Brand {
  _id: string;
  name: string;
}

interface CityItem {
  city: string;
  state: string;
  region?: string;
}

interface Mention {
  _id: string;
  brand?: { _id: string; name: string } | string;
  source: string;
  content: string;
  translatedContent?: string;
  author: string;
  url?: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
  confidence?: number;
  emotion?: string;
  summary?: string;
  publishedAt: string;
  language?: string;
  isDemo?: boolean;
  dataSource?: string;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  priorityReason?: string;
  aiClassification?: 'GENUINE' | 'POTENTIALLY_FAKE' | 'SPAM';
  aiConfidence?: number;
  aiReason?: string;
  userClassification?: string;
  threatAnalysis?: {
    detectedThreats: string[];
    explanation: string;
  };
  location?: {
    city: string;
    state: string;
    country: string;
    latitude: number;
    longitude: number;
    sourcePlatform: string;
  };
  aiAnalysis?: {
    keyThemes: string[];
    emotionalTone: string;
    suggestedAction: string;
    explanation: string;
    suggestedReplies?: {
      hindiReply?: string;
      englishReply?: string;
      friendlyReply?: string;
      professionalReply?: string;
    };
  };
  replyStats?: {
    total: number;
    dispatched: number;
    statusSummary?: string;
  };
}

interface MentionsProps {
  initialSource?: string;
  sectionTitle?: string;
}

type DateFilterKey = 'all' | 'today' | '7d' | '30d';
type InboxTabKey = '' | 'news' | 'social' | 'reviews' | 'manual';

const INBOX_TABS: Array<{ key: InboxTabKey; label: string }> = [
  { key: '', label: 'All Mentions' },
  { key: 'news', label: 'News' },
  { key: 'social', label: 'Social' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'manual', label: 'Manual' },
];

const SOURCE_OPTIONS = [
  { value: '', label: 'All Sources' },
  { value: 'news', label: 'News & Media' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'twitter', label: 'X / Twitter' },
  { value: 'web', label: 'Web & Blogs' },
  { value: 'custom', label: 'Manual / Direct' },
];

const MANUAL_SOURCE_OPTIONS = [
  { value: 'web', label: 'Web / Blog' },
  { value: 'news', label: 'News & Media' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'twitter', label: 'X / Twitter' },
  { value: 'custom', label: 'Direct Customer Feedback' },
];

const getSentimentBadge = (sentiment: 'positive' | 'neutral' | 'negative') => {
  switch (sentiment) {
    case 'positive':
      return (
        <Badge variant="positive" dot size="sm">
          Positive
        </Badge>
      );
    case 'negative':
      return (
        <Badge variant="negative" dot size="sm">
          Negative
        </Badge>
      );
    default:
      return (
        <Badge variant="neutral" dot size="sm">
          Neutral
        </Badge>
      );
  }
};

const getPriorityBadge = (priority?: string) => {
  if (!priority || priority === 'low') return null;
  if (priority === 'critical') {
    return (
      <Badge variant="negative" size="sm">
        Critical
      </Badge>
    );
  }
  if (priority === 'high') {
    return (
      <Badge variant="neutral" size="sm">
        High Priority
      </Badge>
    );
  }
  return (
    <Badge variant="muted" size="sm">
      Medium
    </Badge>
  );
};

const formatDateShort = (isoDate: string) => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const EDITABLE_MANUAL_SOURCES = new Set(['custom', 'manual', 'web', 'twitter', 'reddit', 'x', 'facebook', 'instagram']);

const getAuthorInitials = (author?: string) => {
  const clean = (author || 'U').replace(/^@/, '').trim();
  if (!clean) return 'U';
  return clean.slice(0, 2).toUpperCase();
};

const Mentions: React.FC<MentionsProps> = ({ initialSource = '', sectionTitle }) => {
  const shouldReduceMotion = useReducedMotion();
  const { success: toastSuccess, error: toastError } = useToast();
  const { setSelectedMentionId, askCopilot } = useCopilotContext();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [totalMentionsCount, setTotalMentionsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Primary Inbox Filters & Tabs
  const [activeInboxTab, setActiveInboxTab] = useState<InboxTabKey>('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [source, setSource] = useState(initialSource);
  const [sentiment, setSentiment] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterKey>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'highest_risk'>('newest');

  // Detail & Action states
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [priority, setPriority] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [city, setCity] = useState('');
  const [citiesList, setCitiesList] = useState<CityItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [activeMention, setActiveMention] = useState<Mention | null>(null);
  const [drawerReplyOpen, setDrawerReplyOpen] = useState(false);
  const [classifyingBusy, setClassifyingBusy] = useState(false);
  const [retryingMentionId, setRetryingMentionId] = useState<string | null>(null);
  const [creatingTaskId, setCreatingTaskId] = useState<string | null>(null);

  // Edit Mention modal state
  const [editMention, setEditMention] = useState<Mention | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Simplified Manual Mention Modal State
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [manualBrandId, setManualBrandId] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [manualSource, setManualSource] = useState<'web' | 'news' | 'reddit' | 'twitter' | 'custom'>('web');
  const [manualUrl, setManualUrl] = useState('');
  const [manualDate, setManualDate] = useState('');
  const [manualAuthor, setManualAuthor] = useState('');
  const [manualError, setManualError] = useState('');
  const [manualSaving, setManualSaving] = useState(false);

  useEffect(() => {
    setSource(initialSource);
    setPage(1);
  }, [initialSource]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const fetchInitialData = async () => {
      try {
        const [brandsRes, citiesRes] = await Promise.all([
          cachedGet('/brands', { signal: controller.signal }, 8000),
          cachedGet('/mentions/cities', { signal: controller.signal }, 60000).catch(() => ({
            data: { success: false, data: [] },
          })),
        ]);

        if (brandsRes.data.success && brandsRes.data.data.length > 0) {
          const list: Brand[] = brandsRes.data.data;
          setBrands(list);

          const urlParams = new URLSearchParams(window.location.search);
          const urlBrandId = urlParams.get('brandId');
          const savedBrandId = localStorage.getItem('active-brand-id');
          const validBrandId = [urlBrandId, savedBrandId].find(
            (id) => id && list.some((b) => b._id === id)
          );
          const initialId = validBrandId || list[0]._id;
          setSelectedBrandId(initialId);
          setManualBrandId(initialId);

          const searchParam = urlParams.get('search') || urlParams.get('hashtag') || urlParams.get('topic');
          if (searchParam) setSearch(searchParam);
          const sourceParam = urlParams.get('source');
          if (sourceParam) setSource(sourceParam);
          const sentimentParam = urlParams.get('sentiment');
          if (sentimentParam) setSentiment(sentimentParam);
          const cityParam = urlParams.get('city');
          if (cityParam) setCity(cityParam);
        } else {
          setLoading(false);
        }

        if (citiesRes.data.success) {
          setCitiesList(citiesRes.data.data || []);
        }
      } catch (err) {
        console.error('Failed to load initial data:', err);
        setLoading(false);
      }
    };
    fetchInitialData();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setSelectedMentionId(activeMention?._id || null);
  }, [activeMention, setSelectedMentionId]);

  const fetchMentions = useCallback(
    async (signal?: AbortSignal) => {
      if (!selectedBrandId) return;
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '15',
          sort: sortOrder,
        });
        if (activeInboxTab) params.set('sourceGroup', activeInboxTab);
        if (source) params.set('source', source);
        if (sentiment) params.set('sentiment', sentiment);
        if (dateFilter !== 'all') params.set('dateRange', dateFilter);
        if (priority) params.set('priority', priority);
        if (languageFilter) params.set('language', languageFilter);
        if (city) params.set('city', city);
        if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());

        const res = await api.get(`/mentions/brand/${selectedBrandId}?${params.toString()}`, {
          signal,
        });
        if (res.data.success) {
          setMentions(res.data.data || []);
          setTotalPages(res.data.pagination?.pages || 1);
          setTotalMentionsCount(res.data.pagination?.total ?? (res.data.data || []).length);
        }
      } catch (err) {
        if (axios.isCancel(err)) return;
        console.error('Failed to load mentions:', err);
        toastError('Unable to load mentions', 'Please refresh or check your connection.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [
      selectedBrandId,
      page,
      sortOrder,
      activeInboxTab,
      dateFilter,
      source,
      sentiment,
      priority,
      languageFilter,
      city,
      debouncedSearch,
      toastError,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchMentions(controller.signal);
    return () => controller.abort();
  }, [fetchMentions]);

  useEffect(() => {
    const onBrandChanged = (e: Event) => {
      const nextId = (e as CustomEvent<string>).detail;
      if (nextId && nextId !== selectedBrandId) {
        setSelectedBrandId(nextId);
        setManualBrandId(nextId);
        setPage(1);
      }
    };
    window.addEventListener('brand-changed', onBrandChanged);
    return () => window.removeEventListener('brand-changed', onBrandChanged);
  }, [selectedBrandId]);

  const filteredByDateMentions = mentions;

  const brandOptions = useMemo(
    () => brands.map((b) => ({ value: b._id, label: b.name })),
    [brands]
  );

  const activeBrand = useMemo(
    () => brands.find((b) => b._id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  const handleBrandChange = (nextId: string) => {
    setSelectedBrandId(nextId);
    setManualBrandId(nextId);
    setPage(1);
    localStorage.setItem('active-brand-id', nextId);
    window.dispatchEvent(new CustomEvent('brand-changed', { detail: nextId }));
  };

  const handleSyncLiveMentions = async () => {
    if (!selectedBrandId) return;
    setSyncing(true);
    try {
      const res = await api.post(`/mentions/brand/${selectedBrandId}/sync`);
      if (res.data.success) {
        const newlyFetched = res.data.newlyFetched ?? res.data.inserted ?? 0;
        const skipped = res.data.duplicatesSkipped ?? 0;
        toastSuccess(
          'News & feed check complete',
          res.data.message || `${newlyFetched} new article(s) ingested (${skipped} duplicates skipped).`
        );
        fetchMentions();
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Sync unavailable',
        apiErr.response?.data?.message || 'Could not sync external feeds right now.'
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateManualMention = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');
    const targetBrandId = manualBrandId || selectedBrandId;
    if (!targetBrandId) {
      setManualError('Please choose a brand workspace.');
      return;
    }
    if (!manualContent.trim()) {
      setManualError('Please paste or enter the conversation text.');
      return;
    }

    const payload: Record<string, unknown> = {
      source: manualSource,
      content: manualContent.trim(),
      author: manualAuthor.trim() || 'Customer',
    };
    if (manualUrl.trim()) payload.url = manualUrl.trim();
    if (manualDate) payload.publishedAt = manualDate;

    setManualSaving(true);
    try {
      const res = await api.post(`/mentions/brand/${targetBrandId}`, payload);
      if (res.data.success) {
        toastSuccess(
          'Conversation logged',
          'AI analyzed sentiment, emotion, and urgency automatically.'
        );
        setLogModalOpen(false);
        setManualContent('');
        setManualUrl('');
        setManualDate('');
        setManualAuthor('');
        if (targetBrandId !== selectedBrandId) {
          handleBrandChange(targetBrandId);
        } else {
          setPage(1);
          fetchMentions();
        }
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setManualError(
        apiErr.response?.data?.message || 'Unable to log mention. Check your inputs and try again.'
      );
    } finally {
      setManualSaving(false);
    }
  };

  const handleUpdateClassification = async (
    mention: Mention,
    nextClassification: 'GENUINE' | 'POTENTIALLY_FAKE' | 'SPAM'
  ) => {
    setClassifyingBusy(true);
    try {
      const res = await api.post(`/mentions/${mention._id}/classification`, {
        userClassification: nextClassification,
        userClassificationReason: `Reviewed in Mentions Inbox and marked as ${nextClassification}.`,
      });
      if (res.data.success) {
        toastSuccess('Classification updated', `Marked conversation as ${nextClassification}.`);
        setActiveMention((prev) =>
          prev && prev._id === mention._id
            ? { ...prev, userClassification: nextClassification }
            : prev
        );
        fetchMentions();
      }
    } catch {
      toastError('Update failed', 'Could not update authenticity classification.');
    } finally {
      setClassifyingBusy(false);
    }
  };

  const handleRetryAnalysis = async (m: Mention) => {
    setRetryingMentionId(m._id);
    try {
      const res = await api.post(`/mentions/${m._id}/retry-analysis`);
      if (res.data?.success && res.data.data) {
        toastSuccess('AI analysis refreshed', 'Sentiment and threat assessment updated.');
        setMentions((prev) => prev.map((x) => (x._id === m._id ? { ...x, ...res.data.data } : x)));
        if (activeMention?._id === m._id) {
          setActiveMention((prev) => (prev ? { ...prev, ...res.data.data } : prev));
        }
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toastError('AI Retry Failed', msg || 'Could not re-analyze this mention right now.');
    } finally {
      setRetryingMentionId(null);
    }
  };

  const handleAddToActionCenter = async (m: Mention) => {
    if (!selectedBrandId) return;
    setCreatingTaskId(m._id);
    try {
      const res = await api.post(`/actions/brand/${selectedBrandId}/tasks`, {
        title: `Follow up: ${m.content.slice(0, 80)}${m.content.length > 80 ? '…' : ''}`,
        description: `Source: ${m.source} (${m.author || 'Anonymous'})\n${m.content}`,
        priority: m.priority === 'critical' || m.priority === 'high' ? m.priority : 'medium',
        linkedMention: m._id,
        sourceUrl: m.url || '',
      });
      if (res.data?.success) {
        toastSuccess('Added to Action Center', 'Saved persistent follow-up task cleanly.');
      }
    } catch {
      toastError('Action failed', 'Could not create Action Center task.');
    } finally {
      setCreatingTaskId(null);
    }
  };

  const handleSaveMentionEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMention || editContent.trim().length < 3) return;
    setEditSaving(true);
    try {
      const res = await api.put(`/mentions/${editMention._id}`, {
        content: editContent.trim(),
        author: editAuthor.trim(),
        url: editUrl.trim(),
      });
      if (res.data?.success) {
        toastSuccess('Mention updated', 'Saved changes cleanly.');
        setEditMention(null);
        fetchMentions();
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toastError('Update failed', msg || 'Unable to edit mention.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteMention = async (m: Mention) => {
    try {
      await api.delete(`/mentions/${m._id}`);
      toastSuccess('Mention deleted', 'Removed from active workspace.');
      if (activeMention?._id === m._id) setActiveMention(null);
      fetchMentions();
    } catch {
      toastError('Delete failed', 'Could not remove mention.');
    }
  };

  const resetAllFilters = () => {
    setActiveInboxTab('');
    setSource(initialSource || '');
    setSentiment('');
    setDateFilter('all');
    setSortOrder('newest');
    setPriority('');
    setLanguageFilter('');
    setCity('');
    setSearch('');
    setPage(1);
  };

  const activeSecondaryCount = [priority, languageFilter, city].filter(Boolean).length;

  if (brands.length === 0 && !loading) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="No active brand found"
        description="Create a brand workspace first to collect and manage conversations in this inbox."
      />
    );
  }

  return (
    <div className="space-y-6 text-[#111827]">
      <PageHeader
        title={sectionTitle || 'Conversation Inbox'}
        description={
          activeBrand
            ? `Unified mentions, sentiment checks, and AI replies for ${activeBrand.name}.`
            : 'Track brand conversations, filter by sentiment or source, and respond with AI assistance.'
        }
        badge={
          <Badge variant="purple" dot>
            {totalMentionsCount} total
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {brands.length > 0 && (
              <div className="w-48">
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
              variant="secondary"
              size="md"
              leftIcon={<RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />}
              loading={syncing}
              onClick={handleSyncLiveMentions}
            >
              Sync Feeds
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setManualBrandId(selectedBrandId);
                setManualError('');
                setLogModalOpen(true);
              }}
            >
              Log Mention
            </Button>
          </div>
        }
      />

      {/* Unified Channel Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-[#FFFFFF] p-1 rounded-xl border border-[#E2E8F0]">
          {INBOX_TABS.map((t) => {
            const active = activeInboxTab === t.key;
            return (
              <button
                key={t.key || 'all'}
                type="button"
                onClick={() => {
                  setActiveInboxTab(t.key);
                  setSource('');
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#635BFF] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Sort conversations"
          value={sortOrder}
          onChange={(e) => {
            setSortOrder(e.target.value as 'newest' | 'oldest' | 'highest_risk');
            setPage(1);
          }}
          className="h-9 px-3 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="highest_risk">Highest Priority</option>
        </select>
      </div>

      {/* Unified Filter Bar */}
      <Card padding="md" className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search */}
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search conversations, authors, keywords..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-sm text-[#111827] placeholder-[#94A3B8] outline-none transition-all focus:bg-white focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/15"
            />
          </div>

          {/* Source Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              {SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sentiment Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by sentiment"
              value={sentiment}
              onChange={(e) => {
                setSentiment(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="">All Sentiments</option>
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
              <option value="negative">Negative</option>
            </select>
          </div>

          {/* Date Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilterKey)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="all">All Dates</option>
              <option value="today">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>

          {/* More Filters Toggle */}
          <div className="md:col-span-1 flex justify-end">
            <Tooltip content="Priority, location, language & dataset filters">
              <Button
                type="button"
                variant={showMoreFilters || activeSecondaryCount > 0 ? 'outline-glow' : 'secondary'}
                size="md"
                onClick={() => setShowMoreFilters((prev) => !prev)}
                className="w-full md:w-auto px-3"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {activeSecondaryCount > 0 && (
                  <span className="ml-1 text-[11px] font-bold">{activeSecondaryCount}</span>
                )}
              </Button>
            </Tooltip>
          </div>
        </div>

        {/* Secondary Expandable Filters */}
        {showMoreFilters && (
          <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
              >
                <option value="">All Priorities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
              >
                <option value="">All Locations</option>
                {citiesList.map((c) => (
                  <option key={c.city} value={c.city}>
                    {c.city} ({c.state})
                  </option>
                ))}
              </select>

              <select
                value={languageFilter}
                onChange={(e) => {
                  setLanguageFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
              >
                <option value="">All Languages</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Tamil">Tamil</option>
                <option value="Bengali">Bengali</option>
                <option value="Hinglish">Hinglish</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" size="xs" onClick={resetAllFilters}>
                Reset All
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Conversation List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : filteredByDateMentions.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="No conversations match these filters"
          description="Try widening your date window, resetting filters, or syncing fresh mentions from live sources."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="secondary" size="sm" onClick={resetAllFilters}>
                Clear Filters
              </Button>
              <Button variant="primary" size="sm" onClick={() => setLogModalOpen(true)}>
                Log Mention
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredByDateMentions.map((m, idx) => {
            const effClass = m.userClassification || m.aiClassification;
            const isFlagged = effClass === 'SPAM' || effClass === 'POTENTIALLY_FAKE';

            return (
              <motion.div
                key={m._id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.25,
                  delay: shouldReduceMotion ? 0 : Math.min(idx * 0.03, 0.2),
                  ease: EASE_OUT_EXPO,
                }}
              >
                <Card
                  hoverable
                  padding="md"
                  className="transition-colors hover:border-[#C7D2FE]"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Left: Conversation Body */}
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className="h-10 w-10 rounded-xl bg-[#EDE9FE] text-[#635BFF] font-bold text-xs flex items-center justify-center shrink-0">
                        {getAuthorInitials(m.author)}
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        {/* Meta Header */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#111827]">
                            @{m.author || 'Anonymous'}
                          </span>
                          <Badge variant="indigo" size="sm">
                            {m.source}
                          </Badge>
                          {getSentimentBadge(m.sentiment)}
                          {getPriorityBadge(m.priority)}
                          {isFlagged && (
                            <Badge variant="neutral" size="sm">
                              {effClass}
                            </Badge>
                          )}
                          {m.isDemo && (
                            <Badge variant="muted" size="sm">
                              Sample
                            </Badge>
                          )}
                        </div>

                        {/* Content */}
                        <p className="text-sm text-[#111827] leading-relaxed">{m.content}</p>

                        {m.translatedContent && m.translatedContent !== m.content && (
                          <div className="rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] px-3 py-2 text-xs text-[#64748B]">
                            <span className="font-semibold text-[#111827] mr-1.5">Translation:</span>
                            {m.translatedContent}
                          </div>
                        )}

                        {/* Sub-metadata strip */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDateShort(m.publishedAt)}
                          </span>
                          {m.location?.city && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {m.location.city}
                              {m.location.state ? `, ${m.location.state}` : ''}
                            </span>
                          )}
                          {m.language && (
                            <span className="inline-flex items-center gap-1">
                              <Globe className="h-3.5 w-3.5" />
                              {m.language}
                            </span>
                          )}
                          {m.replyStats?.statusSummary && (
                            <span className="text-[#635BFF] font-medium">
                              {m.replyStats.statusSummary}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex flex-wrap lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E2E8F0]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {m.url && (
                          <a
                            href={m.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#64748B] hover:text-[#635BFF] hover:border-[#C7D2FE] transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Source</span>
                          </a>
                        )}
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          leftIcon={<Sparkles className="h-3.5 w-3.5 text-[#635BFF]" />}
                          onClick={() => {
                            setActiveMention(m);
                            setDrawerReplyOpen(false);
                          }}
                        >
                          Details
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          loading={retryingMentionId === m._id}
                          leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#0D9488]" />}
                          onClick={() => handleRetryAnalysis(m)}
                        >
                          Analyze
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          loading={creatingTaskId === m._id}
                          leftIcon={<ClipboardPlus className="h-3.5 w-3.5 text-[#635BFF]" />}
                          onClick={() => handleAddToActionCenter(m)}
                        >
                          Action
                        </Button>
                        {m.source !== 'news' && (
                          <Button
                            type="button"
                            variant="primary"
                            size="xs"
                            leftIcon={<Reply className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setActiveMention(m);
                              setDrawerReplyOpen(true);
                            }}
                          >
                            Draft Reply
                          </Button>
                        )}
                        {EDITABLE_MANUAL_SOURCES.has(m.source) && (
                          <>
                            <button
                              type="button"
                              title="Edit mention"
                              onClick={() => {
                                setEditMention(m);
                                setEditContent(m.content);
                                setEditAuthor(m.author || '');
                                setEditUrl(m.url || '');
                              }}
                              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#635BFF] hover:bg-[#EDE9FE] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete mention"
                              onClick={() => handleDeleteMention(m)}
                              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#E11D48] hover:bg-[#FFE4E6] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-[#64748B] font-medium">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              leftIcon={<ChevronLeft className="h-4 w-4" />}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              rightIcon={<ChevronRight className="h-4 w-4" />}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Mention Detail & AI Analysis Drawer */}
      <Drawer
        open={Boolean(activeMention)}
        onClose={() => {
          setActiveMention(null);
          setDrawerReplyOpen(false);
        }}
        title={activeMention ? `Mention from @${activeMention.author || 'Anonymous'}` : 'Mention Details'}
        subtitle={
          activeMention
            ? `${activeMention.source} · ${formatDateShort(activeMention.publishedAt)}`
            : undefined
        }
        icon={<MessageSquare className="h-4.5 w-4.5" />}
        size="lg"
      >
        {activeMention && (
          <div className="space-y-5">
            {/* Status & Source Link Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-2">
                {getSentimentBadge(activeMention.sentiment)}
                {getPriorityBadge(activeMention.priority)}
                <Badge variant="indigo" size="sm">
                  {activeMention.source}
                </Badge>
                {activeMention.language && (
                  <Badge variant="muted" size="sm">
                    {activeMention.language}
                  </Badge>
                )}
              </div>

              {activeMention.url ? (
                <a
                  href={activeMention.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#635BFF] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Original Source
                </a>
              ) : (
                <span className="text-xs text-[#64748B]">No external URL provided</span>
              )}
            </div>

            {/* Original Facts & Source Evidence */}
            <div className="rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] p-4 space-y-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                Original Content &amp; Source Attribution
              </span>
              <p className="text-sm text-[#111827] leading-relaxed">{activeMention.content}</p>
              {activeMention.translatedContent &&
                activeMention.translatedContent !== activeMention.content && (
                  <div className="pt-2.5 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                    <span className="font-semibold text-[#111827]">English Translation: </span>
                    {activeMention.translatedContent}
                  </div>
                )}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#64748B]">
                {activeMention.location?.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {activeMention.location.city}, {activeMention.location.state}
                  </span>
                )}
                {typeof activeMention.confidence === 'number' && (
                  <span>AI confidence: {Math.round(activeMention.confidence * 100)}%</span>
                )}
              </div>
            </div>

            {/* Drawer Action Bar: Retry AI, Create Action, Ask Copilot, and Draft Reply (non-news only) */}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={retryingMentionId === activeMention._id}
                leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#0D9488]" />}
                onClick={() => handleRetryAnalysis(activeMention)}
              >
                Retry AI Analysis
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={creatingTaskId === activeMention._id}
                leftIcon={<ClipboardPlus className="h-3.5 w-3.5 text-[#635BFF]" />}
                onClick={() => handleAddToActionCenter(activeMention)}
              >
                Create Action Task
              </Button>
              <Button
                type="button"
                variant="outline-glow"
                size="sm"
                leftIcon={<Bot className="h-3.5 w-3.5" />}
                onClick={() =>
                  askCopilot(
                    `Analyze this ${activeMention.source} mention by ${activeMention.author || 'Anonymous'} and suggest risk assessment & next steps.`
                  )
                }
              >
                Ask Copilot
              </Button>
            </div>

            {/* AI Interpretation Card */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[#111827] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#635BFF]" />
                  AI Interpretation &amp; Risk Signals
                </h4>
                <Badge
                  variant={
                    (activeMention.userClassification || activeMention.aiClassification) === 'GENUINE'
                      ? 'positive'
                      : 'neutral'
                  }
                  size="sm"
                >
                  {activeMention.userClassification || activeMention.aiClassification || 'GENUINE'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#F7F8FC] p-3 border border-[#E2E8F0]">
                  <span className="text-[11px] font-semibold text-[#64748B] block">Emotional Tone</span>
                  <span className="font-semibold text-[#111827] mt-0.5 block">
                    {activeMention.aiAnalysis?.emotionalTone || activeMention.emotion || 'Neutral / Informative'}
                  </span>
                </div>
                <div className="rounded-xl bg-[#F7F8FC] p-3 border border-[#E2E8F0]">
                  <span className="text-[11px] font-semibold text-[#64748B] block">Recommended Action</span>
                  <span className="font-semibold text-[#111827] mt-0.5 block">
                    {activeMention.aiAnalysis?.suggestedAction || 'Monitor and respond if appropriate'}
                  </span>
                </div>
              </div>

              {activeMention.aiAnalysis?.explanation && (
                <p className="text-xs text-[#64748B] leading-relaxed">
                  {activeMention.aiAnalysis.explanation}
                </p>
              )}

              {activeMention.threatAnalysis?.detectedThreats &&
                activeMention.threatAnalysis.detectedThreats.length > 0 && (
                  <div className="rounded-xl bg-[#FFE4E6]/50 border border-[#FFE4E6] p-3 text-xs text-[#E11D48] flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Brand Safety Signals</span>
                      <span>{activeMention.threatAnalysis.detectedThreats.join(', ')}</span>
                    </div>
                  </div>
                )}

              {activeMention.aiAnalysis?.keyThemes &&
                activeMention.aiAnalysis.keyThemes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {activeMention.aiAnalysis.keyThemes.map((theme) => (
                      <Badge key={theme} variant="purple" size="sm">
                        {theme}
                      </Badge>
                    ))}
                  </div>
                )}

              {/* Quick Review / Classification Actions */}
              <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#64748B]">Verify authenticity:</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={classifyingBusy}
                    leftIcon={<ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />}
                    onClick={() => handleUpdateClassification(activeMention, 'GENUINE')}
                  >
                    Mark Genuine
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={classifyingBusy}
                    leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" />}
                    onClick={() => handleUpdateClassification(activeMention, 'SPAM')}
                  >
                    Flag Spam
                  </Button>
                </div>
              </div>
            </div>

            {/* AI Draft Reply Action (Hidden for press/news articles) */}
            {activeMention.source === 'news' ? (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#64748B]">
                Social-media reply drafting is hidden for press &amp; news coverage. Use <strong>Create Action Task</strong> or open the original publisher article above.
              </div>
            ) : !drawerReplyOpen ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                className="w-full"
                leftIcon={<Reply className="h-4 w-4" />}
                onClick={() => setDrawerReplyOpen(true)}
              >
                Prepare Draft Reply
              </Button>
            ) : (
              <ReplyComposer
                mentionId={activeMention._id}
                brandId={selectedBrandId}
                platform={activeMention.source}
                author={activeMention.author || 'Anonymous'}
                content={activeMention.content}
                sentiment={activeMention.sentiment}
                priority={activeMention.priority}
                classification={activeMention.userClassification || activeMention.aiClassification}
                language={activeMention.language}
                locationStr={
                  activeMention.location
                    ? `${activeMention.location.city}, ${activeMention.location.state}`
                    : ''
                }
                onClose={() => setDrawerReplyOpen(false)}
                onResponseUpdated={() => fetchMentions()}
              />
            )}
          </div>
        )}
      </Drawer>

      {/* Edit Mention Modal */}
      <Modal
        open={Boolean(editMention)}
        onClose={() => !editSaving && setEditMention(null)}
        title="Edit Logged Conversation"
        size="md"
      >
        <form onSubmit={handleSaveMentionEdit} className="space-y-4">
          <Textarea
            label="Conversation Text *"
            rows={4}
            required
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Author / Handle"
              type="text"
              value={editAuthor}
              onChange={(e) => setEditAuthor(e.target.value)}
            />
            <Input
              label="Source URL"
              type="url"
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditMention(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={editSaving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Simplified Manual Mention Modal (AI computes sentiment automatically) */}
      <Modal
        open={logModalOpen}
        onClose={() => !manualSaving && setLogModalOpen(false)}
        title="Log a conversation"
        subtitle="Add feedback from any channel. Sentiment, emotion, and priority are detected automatically."
        icon={<Plus className="h-4.5 w-4.5" />}
        size="md"
      >
        <form onSubmit={handleCreateManualMention} className="space-y-4">
          {manualError && (
            <div className="rounded-xl bg-[#FFE4E6]/60 border border-[#FFE4E6] px-3.5 py-2.5 text-xs font-semibold text-[#E11D48]">
              {manualError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="Brand *"
              value={manualBrandId}
              onChange={(e) => setManualBrandId(e.target.value)}
              required
            >
              {brands.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </Select>

            <Select
              label="Source *"
              value={manualSource}
              onChange={(e) =>
                setManualSource(e.target.value as 'web' | 'news' | 'reddit' | 'twitter' | 'custom')
              }
            >
              {MANUAL_SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <Textarea
            label="Conversation Text *"
            rows={4}
            required
            value={manualContent}
            onChange={(e) => {
              setManualContent(e.target.value);
              if (manualError) setManualError('');
            }}
            placeholder="Paste the customer review, social post, or article excerpt..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Source URL (Optional)"
              type="url"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="https://..."
              leftIcon={<Link2 className="h-4 w-4" />}
            />

            <Input
              label="Date (Optional)"
              type="date"
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
            />
          </div>

          <Input
            label="Author / Handle (Optional)"
            type="text"
            value={manualAuthor}
            onChange={(e) => setManualAuthor(e.target.value)}
            placeholder="e.g. @alex_m (defaults to Customer)"
          />

          <div className="rounded-xl bg-[#EDE9FE]/45 border border-[#635BFF]/15 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#111827]">
            <Sparkles className="h-4 w-4 text-[#635BFF] shrink-0" />
            <span>BrandPulse AI automatically classifies sentiment, emotion, and risk on save.</span>
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setLogModalOpen(false)}
              disabled={manualSaving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={manualSaving}>
              Save &amp; Analyze
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Mentions;
