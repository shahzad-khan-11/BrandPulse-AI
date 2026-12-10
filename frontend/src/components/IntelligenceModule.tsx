import React, { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../services/api';
import {
  MapPin,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  Hash,
  ShieldAlert,
  MessageSquare,
  Send,
  Copy,
  RotateCcw,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  SearchableSelect,
  Textarea,
  useToast,
} from './ui';

interface Brand {
  _id: string;
  name: string;
}

interface Mention {
  _id: string;
  source: string;
  content: string;
  author: string;
  publishedAt: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  priority?: 'critical' | 'high' | 'medium' | 'low';
  priorityReason?: string;
  aiClassification?: 'GENUINE' | 'POTENTIALLY_FAKE' | 'SPAM';
  aiConfidence?: number;
  aiReason?: string;
  userClassification?: 'GENUINE' | 'POTENTIALLY_FAKE' | 'SPAM' | 'UNSET';
  userClassificationReason?: string;
  location?: {
    city?: string;
    state?: string;
    country?: string;
  };
  brand?: {
    name: string;
  };
  hashtags?: string[];
}

interface ResponseRecord {
  _id: string;
  mention: string | Mention;
  content: string;
  status: 'DRAFT' | 'APPROVED' | 'SENT' | 'FAILED';
  createdAt: string;
  error?: string;
}

interface LocationMetrics {
  location: string;
  totalMentions: number;
  positiveMentions: number;
  neutralMentions: number;
  negativeMentions: number;
  spamFakeCount: number;
  sentimentScore: number;
  criticalCount?: number;
  highCount?: number;
  mediumCount?: number;
  lowCount?: number;
  spamCount?: number;
  potentiallyFakeCount?: number;
}

interface ComparisonData {
  summary?: string;
  locA: LocationMetrics;
  locB: LocationMetrics;
}

interface HashtagTrend {
  hashtag: string;
  trendDirection: string;
  count: number;
  topLocation?: string;
  sentiment?: string;
}

interface TopicTrend {
  topic: string;
  priority: string;
  count: number;
  sentiment?: string;
  location?: string;
}

type ModuleTab = 'comparison' | 'topics' | 'hashtags' | 'priority' | 'spam' | 'replies';

const TAB_ITEMS: Array<{ key: ModuleTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'comparison', label: 'Location Comparison', icon: MapPin },
  { key: 'topics', label: 'Trending Topics', icon: TrendingUp },
  { key: 'hashtags', label: 'Hashtag Trends', icon: Hash },
  { key: 'priority', label: 'Priority Queue', icon: ShieldAlert },
  { key: 'spam', label: 'Spam & Fake Review', icon: AlertTriangle },
  { key: 'replies', label: 'Reply Log', icon: MessageSquare },
];

const IntelligenceModule: React.FC = () => {
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ModuleTab>('comparison');

  // Location Comparison
  const [compType, setCompType] = useState<'city' | 'state'>('city');
  const [locA, setLocA] = useState('Delhi');
  const [locB, setLocB] = useState('Patna');
  const [compData, setCompData] = useState<ComparisonData | null>(null);
  const [compLoading, setCompLoading] = useState(false);
  const [compError, setCompError] = useState<string | null>(null);

  // Hashtags & Topics
  const [hashtags, setHashtags] = useState<HashtagTrend[]>([]);
  const [hashtagsLoading, setHashtagsLoading] = useState(false);

  const [topics, setTopics] = useState<TopicTrend[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [selectedTopicMentions, setSelectedTopicMentions] = useState<Mention[] | null>(null);
  const [selectedTopicName, setSelectedTopicName] = useState<string | null>(null);

  // Priority & Spam Queues
  const [priorityMentions, setPriorityMentions] = useState<Mention[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [priorityLoading, setPriorityLoading] = useState(false);

  const [spamMentions, setSpamMentions] = useState<Mention[]>([]);
  const [spamFilter, setSpamFilter] = useState<string>('');
  const [spamLoading, setSpamLoading] = useState(false);

  // Reply Composer & Records
  const [selectedMentionForReply, setSelectedMentionForReply] = useState<Mention | null>(null);
  const [replyLanguage, setReplyLanguage] = useState<string>('English');
  const [replyTone, setReplyTone] = useState<string>('professional');
  const [generatedReplyText, setGeneratedReplyText] = useState<string>('');
  const [generatingReply, setGeneratingReply] = useState(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [responsesList, setResponsesList] = useState<ResponseRecord[]>([]);

  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data.success && res.data.data.length > 0) {
          const list: Brand[] = res.data.data;
          setBrands(list);
          const saved = localStorage.getItem('active-brand-id');
          const match = list.find((b) => b._id === saved);
          setSelectedBrandId(match ? match._id : list[0]._id);
        }
      } catch (err) {
        console.error('Failed to load brands:', err);
      }
    };
    fetchBrands();
  }, []);

  const brandOptions = useMemo(
    () => brands.map((b) => ({ value: b._id, label: b.name })),
    [brands]
  );

  const fetchComparison = useCallback(async () => {
    if (!selectedBrandId || !locA || !locB) return;
    setCompLoading(true);
    setCompError(null);
    try {
      const res = await api.get(
        `/analytics/location-comparison?brandId=${selectedBrandId}&type=${compType}&locA=${encodeURIComponent(locA)}&locB=${encodeURIComponent(locB)}`
      );
      if (res.data.success) {
        setCompData(res.data.data);
      }
    } catch (err) {
      console.error('Comparison fetch failed:', err);
      setCompError('Unable to load comparison metrics right now.');
    } finally {
      setCompLoading(false);
    }
  }, [selectedBrandId, compType, locA, locB]);

  const fetchHashtags = useCallback(async () => {
    if (!selectedBrandId) return;
    setHashtagsLoading(true);
    try {
      const res = await api.get(`/analytics/trending-hashtags?brandId=${selectedBrandId}`);
      if (res.data.success) setHashtags(res.data.data || []);
    } catch (err) {
      console.error('Hashtags fetch failed:', err);
    } finally {
      setHashtagsLoading(false);
    }
  }, [selectedBrandId]);

  const fetchTopics = useCallback(async () => {
    if (!selectedBrandId) return;
    setTopicsLoading(true);
    try {
      const res = await api.get(`/analytics/trending-topics?brandId=${selectedBrandId}`);
      if (res.data.success) setTopics(res.data.data || []);
    } catch (err) {
      console.error('Topics fetch failed:', err);
    } finally {
      setTopicsLoading(false);
    }
  }, [selectedBrandId]);

  const fetchPriorityMentions = useCallback(async () => {
    if (!selectedBrandId) return;
    setPriorityLoading(true);
    try {
      let query = `/mentions/priority?brandId=${selectedBrandId}`;
      if (priorityFilter) query += `&priority=${priorityFilter}`;
      const res = await api.get(query);
      if (res.data.success) setPriorityMentions(res.data.data || []);
    } catch (err) {
      console.error('Priority mentions fetch failed:', err);
    } finally {
      setPriorityLoading(false);
    }
  }, [selectedBrandId, priorityFilter]);

  const fetchSpamMentions = useCallback(async () => {
    if (!selectedBrandId) return;
    setSpamLoading(true);
    try {
      let query = `/mentions/spam-fake?brandId=${selectedBrandId}`;
      if (spamFilter) query += `&classification=${spamFilter}`;
      const res = await api.get(query);
      if (res.data.success) setSpamMentions(res.data.data || []);
    } catch (err) {
      console.error('Spam mentions fetch failed:', err);
    } finally {
      setSpamLoading(false);
    }
  }, [selectedBrandId, spamFilter]);

  const fetchResponses = useCallback(async () => {
    if (!selectedBrandId) return;
    try {
      const res = await api.get(`/responses?brandId=${selectedBrandId}`);
      if (res.data.success) setResponsesList(res.data.data || []);
    } catch (err) {
      console.error('Responses fetch failed:', err);
    }
  }, [selectedBrandId]);

  useEffect(() => {
    if (!selectedBrandId) return;
    if (activeTab === 'comparison') fetchComparison();
    if (activeTab === 'hashtags') fetchHashtags();
    if (activeTab === 'topics') fetchTopics();
    if (activeTab === 'priority') fetchPriorityMentions();
    if (activeTab === 'spam') fetchSpamMentions();
    if (activeTab === 'replies') fetchResponses();
  }, [
    selectedBrandId,
    activeTab,
    fetchComparison,
    fetchHashtags,
    fetchTopics,
    fetchPriorityMentions,
    fetchSpamMentions,
    fetchResponses,
  ]);

  const handleTopicClick = async (topicName: string) => {
    if (!selectedBrandId) return;
    setSelectedTopicName(topicName);
    try {
      const res = await api.get(`/mentions/brand/${selectedBrandId}?limit=10`);
      if (res.data.success) {
        const list: Mention[] = res.data.data || [];
        const filtered = list.filter(
          (m) => m.content && m.content.toLowerCase().includes(topicName.toLowerCase())
        );
        setSelectedTopicMentions(filtered.length > 0 ? filtered : list.slice(0, 3));
      }
    } catch (err) {
      console.error('Topic mention fetch failed:', err);
    }
  };

  const handleUpdateClassification = async (mentionId: string, userClassification: string) => {
    try {
      const res = await api.post(`/mentions/${mentionId}/classification`, {
        userClassification,
        userClassificationReason: `Reviewed and marked as ${userClassification} in workspace.`,
      });
      if (res.data.success) {
        toastSuccess('Classification updated', `Marked as ${userClassification}.`);
        fetchSpamMentions();
        fetchPriorityMentions();
      }
    } catch {
      toastError('Update failed', 'Could not update classification.');
    }
  };

  const handleGenerateReply = async (
    mention: Mention,
    selectedLang = replyLanguage,
    selectedT = replyTone
  ) => {
    setSelectedMentionForReply(mention);
    setActiveTab('replies');
    setGeneratingReply(true);
    try {
      const res = await api.post(`/mentions/${mention._id}/generate-reply`, {
        tone: selectedT,
        language: selectedLang,
      });
      if (res.data.success) {
        setGeneratedReplyText(res.data.data.reply || '');
      }
    } catch {
      toastError('Generation failed', 'Could not generate AI reply.');
    } finally {
      setGeneratingReply(false);
    }
  };

  const handleSendReply = async (status: 'DRAFT' | 'APPROVED' | 'SENT') => {
    if (!selectedMentionForReply || !generatedReplyText) return;
    setSendingReply(true);
    try {
      const res = await api.post(`/mentions/${selectedMentionForReply._id}/send-reply`, {
        content: generatedReplyText,
        status,
      });
      if (res.data.success) {
        if (status === 'SENT' && res.data.data.status === 'FAILED') {
          toastInfo(
            'Saved as draft',
            'Live platform dispatch is not connected yet. Copy the reply to post manually.'
          );
        } else {
          toastSuccess('Reply updated', res.data.message || `Saved with status ${status}.`);
        }
        setConfirmSendOpen(false);
        setSelectedMentionForReply(null);
        setGeneratedReplyText('');
        fetchResponses();
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError('Action failed', apiErr.response?.data?.message || 'Could not dispatch reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toastSuccess('Copied to clipboard');
  };

  const handleRetryResponse = async (responseId: string) => {
    try {
      const res = await api.post(`/responses/${responseId}/retry`);
      toastInfo('Retry response', res.data.message || 'Checked platform dispatch status.');
      fetchResponses();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Platform integration not connected',
        apiErr.response?.data?.message || 'Live channel integration is required to send directly.'
      );
    }
  };

  const renderComparisonBar = (valA: number, valB: number, label: string) => {
    const total = valA + valB;
    const pctA = total > 0 ? Math.round((valA / total) * 100) : 50;
    const pctB = total > 0 ? 100 - pctA : 50;

    return (
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold text-[#111827] tabular-nums">
          <span>
            {locA}: {valA} ({pctA}%)
          </span>
          <span className="text-[11px] uppercase tracking-wider text-[#64748B]">{label}</span>
          <span>
            {locB}: {valB} ({pctB}%)
          </span>
        </div>
        <div className="h-2.5 w-full bg-[#F1F5F9] rounded-full overflow-hidden flex border border-[#E2E8F0]">
          <div style={{ width: `${pctA}%` }} className="bg-[#635BFF] h-full transition-all duration-500" />
          <div style={{ width: `${pctB}%` }} className="bg-[#2563EB] h-full transition-all duration-500" />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 text-[#111827]">
      {/* Header */}
      <Card padding="md" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#111827]">
              Deep Intelligence &amp; Moderation Suite
            </h2>
            <p className="text-xs text-[#64748B]">
              Compare locations, review spam flags, explore trending topics, and manage AI reply logs.
            </p>
          </div>
        </div>

        {brands.length > 0 && (
          <div className="w-56">
            <SearchableSelect
              value={selectedBrandId}
              onChange={(id) => {
                setSelectedBrandId(id);
                localStorage.setItem('active-brand-id', id);
              }}
              options={brandOptions}
              placeholder="Select brand..."
            />
          </div>
        )}
      </Card>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TAB_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
                active
                  ? 'bg-[#635BFF] text-white border-[#635BFF] shadow-xs'
                  : 'bg-white text-[#64748B] border-[#E2E8F0] hover:border-[#C7D2FE] hover:text-[#111827]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. LOCATION COMPARISON */}
      {activeTab === 'comparison' && (
        <div className="space-y-5">
          <Card padding="md">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 bg-[#F7F8FC] p-1 rounded-xl border border-[#E2E8F0] self-start">
                <button
                  type="button"
                  onClick={() => {
                    setCompType('city');
                    setLocA('Delhi');
                    setLocB('Patna');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    compType === 'city' ? 'bg-white text-[#635BFF] shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  City vs City
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCompType('state');
                    setLocA('Bihar');
                    setLocB('Maharashtra');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    compType === 'state' ? 'bg-white text-[#635BFF] shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  State vs State
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={locA}
                  onChange={(e) => setLocA(e.target.value)}
                  placeholder={compType === 'city' ? 'City A' : 'State A'}
                  className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none w-36 focus:border-[#635BFF]"
                />
                <span className="text-xs font-bold text-[#635BFF]">VS</span>
                <input
                  type="text"
                  value={locB}
                  onChange={(e) => setLocB(e.target.value)}
                  placeholder={compType === 'city' ? 'City B' : 'State B'}
                  className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none w-36 focus:border-[#635BFF]"
                />
                <Button variant="primary" size="sm" loading={compLoading} onClick={fetchComparison}>
                  Compare
                </Button>
              </div>
            </div>
          </Card>

          {compLoading ? (
            <Card padding="lg" className="text-center text-xs text-[#64748B]">
              Loading regional comparison...
            </Card>
          ) : compError ? (
            <Card padding="lg" className="text-center text-xs text-[#E11D48] flex flex-col items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              <span>{compError}</span>
            </Card>
          ) : compData?.locA &&
            compData?.locB &&
            (compData.locA.totalMentions > 0 || compData.locB.totalMentions > 0) ? (
            <div className="space-y-5">
              {compData.summary && (
                <div className="rounded-2xl bg-[#EDE9FE]/55 border border-[#C7D2FE] px-4 py-3 flex items-center gap-3">
                  <Sparkles className="h-4.5 w-4.5 text-[#635BFF] shrink-0" />
                  <p className="text-xs text-[#111827] font-medium">{compData.summary}</p>
                </div>
              )}

              <Card padding="lg" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-bold text-[#111827]">
                    Side-by-Side Breakdown
                  </h4>
                  <div className="flex items-center gap-4 text-xs font-semibold">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#635BFF]" />
                      {locA}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                      {locB}
                    </span>
                  </div>
                </div>
                <div className="space-y-3">
                  {renderComparisonBar(compData.locA.totalMentions, compData.locB.totalMentions, 'Total Mentions')}
                  {renderComparisonBar(compData.locA.positiveMentions, compData.locB.positiveMentions, 'Positive')}
                  {renderComparisonBar(compData.locA.negativeMentions, compData.locB.negativeMentions, 'Negative')}
                  {renderComparisonBar(compData.locA.spamFakeCount, compData.locB.spamFakeCount, 'Flagged')}
                </div>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {[compData.locA, compData.locB].map((locItem, i) => (
                  <Card
                    key={locItem.location + i}
                    padding="lg"
                    className={`space-y-4 border-l-4 ${
                      i === 0 ? 'border-l-[#635BFF]' : 'border-l-[#2563EB]'
                    }`}
                  >
                    <div className="flex justify-between items-center pb-2.5 border-b border-[#E2E8F0]">
                      <h3 className="font-display text-base font-bold text-[#111827] flex items-center gap-2">
                        <MapPin className={`h-4 w-4 ${i === 0 ? 'text-[#635BFF]' : 'text-[#2563EB]'}`} />
                        {locItem.location}
                      </h3>
                      <Badge variant={i === 0 ? 'purple' : 'blue'} size="sm">
                        {locItem.totalMentions} mentions
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="bg-[#CCFBF1]/45 p-2.5 rounded-xl border border-[#CCFBF1]">
                        <span className="text-[11px] text-[#64748B] block">Positive</span>
                        <strong className="text-[#0D9488] text-sm tabular-nums">{locItem.positiveMentions}</strong>
                      </div>
                      <div className="bg-[#F7F8FC] p-2.5 rounded-xl border border-[#E2E8F0]">
                        <span className="text-[11px] text-[#64748B] block">Neutral</span>
                        <strong className="text-[#111827] text-sm tabular-nums">{locItem.neutralMentions}</strong>
                      </div>
                      <div className="bg-[#FFE4E6]/45 p-2.5 rounded-xl border border-[#FFE4E6]">
                        <span className="text-[11px] text-[#64748B] block">Negative</span>
                        <strong className="text-[#E11D48] text-sm tabular-nums">{locItem.negativeMentions}</strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-[#64748B] bg-[#F7F8FC] p-3 rounded-xl border border-[#E2E8F0]">
                      <p>
                        Avg Score:{' '}
                        <strong className={locItem.sentimentScore >= 0 ? 'text-[#0D9488]' : 'text-[#E11D48]'}>
                          {locItem.sentimentScore ?? 'N/A'}
                        </strong>
                      </p>
                      <p>Critical: <strong className="text-[#111827]">{locItem.criticalCount ?? 0}</strong></p>
                      <p>High: <strong className="text-[#111827]">{locItem.highCount ?? 0}</strong></p>
                      <p>Spam/Fake: <strong className="text-[#111827]">{(locItem.spamCount ?? 0) + (locItem.potentiallyFakeCount ?? 0)}</strong></p>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <Card padding="lg" className="text-center text-xs text-[#64748B]">
              No mentions recorded yet for {locA} or {locB}. Try different regions or sync more data.
            </Card>
          )}
        </div>
      )}

      {/* 2. HASHTAG TRENDS */}
      {activeTab === 'hashtags' && (
        <Card padding="lg" className="space-y-4">
          <h3 className="font-display text-sm font-bold text-[#111827] flex items-center gap-2">
            <Hash className="h-4.5 w-4.5 text-[#635BFF]" />
            Trending Hashtags
          </h3>

          {hashtagsLoading ? (
            <p className="py-8 text-center text-xs text-[#64748B]">Loading hashtags...</p>
          ) : hashtags.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">No hashtags extracted yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {hashtags.map((item, idx) => (
                <div
                  key={`${item.hashtag}-${idx}`}
                  className="rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] p-4 space-y-2"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-display text-sm font-bold text-[#635BFF] truncate">
                      {item.hashtag}
                    </span>
                    <Badge variant="positive" size="sm">
                      {item.trendDirection}
                    </Badge>
                  </div>
                  <div className="space-y-1 text-xs text-[#64748B]">
                    <p>Mentions: <strong className="text-[#111827]">{item.count ?? 0}</strong></p>
                    <p>Top Location: <strong className="text-[#111827]">{item.topLocation || '—'}</strong></p>
                    <p>Sentiment: <strong className="text-[#111827] uppercase">{item.sentiment || 'mixed'}</strong></p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* 3. TRENDING TOPICS */}
      {activeTab === 'topics' && (
        <div className="space-y-5">
          <Card padding="lg" className="space-y-4">
            <h3 className="font-display text-sm font-bold text-[#111827] flex items-center gap-2">
              <TrendingUp className="h-4.5 w-4.5 text-[#635BFF]" />
              Trending Conversation Topics
            </h3>

            {topicsLoading ? (
              <p className="py-8 text-center text-xs text-[#64748B]">Loading topics...</p>
            ) : topics.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">No topic clusters extracted yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topics.map((t, idx) => (
                  <button
                    key={`${t.topic}-${idx}`}
                    type="button"
                    onClick={() => handleTopicClick(t.topic)}
                    className="text-left rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] hover:border-[#635BFF]/45 hover:bg-white p-4 space-y-3 transition-all cursor-pointer"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="font-display text-sm font-bold text-[#111827]">{t.topic}</h4>
                      <Badge variant={t.priority === 'critical' ? 'negative' : 'muted'} size="sm">
                        {t.priority}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs text-center">
                      <div className="bg-white p-2 rounded-xl border border-[#E2E8F0]">
                        <span className="text-[10px] text-[#64748B] block">Mentions</span>
                        <strong className="text-[#635BFF] tabular-nums">{t.count ?? 0}</strong>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-[#E2E8F0]">
                        <span className="text-[10px] text-[#64748B] block">Sentiment</span>
                        <strong className="uppercase text-[#111827]">{t.sentiment || 'mixed'}</strong>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-[#E2E8F0]">
                        <span className="text-[10px] text-[#64748B] block">Location</span>
                        <strong className="text-[#111827] truncate block">{t.location || '—'}</strong>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {selectedTopicName && selectedTopicMentions && (
            <Card padding="lg" className="space-y-3 border-[#C7D2FE]">
              <div className="flex justify-between items-center pb-2 border-b border-[#E2E8F0]">
                <h4 className="font-display text-sm font-bold text-[#111827]">
                  Sample mentions for &ldquo;<span className="text-[#635BFF]">{selectedTopicName}</span>&rdquo;
                </h4>
                <button
                  type="button"
                  onClick={() => setSelectedTopicName(null)}
                  className="text-[#64748B] hover:text-[#111827] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2.5">
                {selectedTopicMentions.map((m) => (
                  <div key={m._id} className="p-3 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-xs space-y-1">
                    <div className="flex justify-between text-[#64748B]">
                      <span>@{m.author} ({m.source})</span>
                      <span>{new Date(m.publishedAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-[#111827]">{m.content}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* 4. PRIORITY QUEUE */}
      {activeTab === 'priority' && (
        <div className="space-y-4">
          <Card padding="sm" className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#111827] pl-2">Priority Filter:</span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="">All Priorities</option>
              <option value="critical">Critical Only</option>
              <option value="high">High Only</option>
              <option value="medium">Medium Only</option>
              <option value="low">Low Only</option>
            </select>
          </Card>

          {priorityLoading ? (
            <Card padding="lg" className="text-center text-xs text-[#64748B]">
              Loading priority mentions...
            </Card>
          ) : priorityMentions.length === 0 ? (
            <Card padding="lg" className="text-center text-xs text-[#64748B]">
              No priority mentions match this filter.
            </Card>
          ) : (
            <div className="space-y-3">
              {priorityMentions.map((m) => (
                <Card
                  key={m._id}
                  padding="md"
                  className={`space-y-3 border-l-4 ${
                    m.priority === 'critical'
                      ? 'border-l-[#E11D48]'
                      : m.priority === 'high'
                      ? 'border-l-[#D97706]'
                      : 'border-l-[#635BFF]'
                  }`}
                >
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          m.priority === 'critical'
                            ? 'negative'
                            : m.priority === 'high'
                            ? 'neutral'
                            : 'positive'
                        }
                        size="sm"
                      >
                        {m.priority || 'low'} Priority
                      </Badge>
                      <span className="text-xs text-[#64748B] font-medium">
                        {m.brand?.name || 'Brand'}
                      </span>
                    </div>
                    <span className="text-xs text-[#64748B]">
                      {new Date(m.publishedAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm text-[#111827] leading-relaxed">{m.content}</p>

                  {m.priorityReason && (
                    <p className="text-xs text-[#64748B] bg-[#F7F8FC] p-2.5 rounded-xl border border-[#E2E8F0]">
                      <strong className="text-[#111827]">Reason:</strong> {m.priorityReason}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-2 text-xs text-[#64748B]">
                      <span>Source: <strong className="text-[#111827]">{m.source}</strong></span>
                      <span>· Author: <strong className="text-[#111827]">@{m.author}</strong></span>
                      {m.location?.city && <span>· {m.location.city}</span>}
                    </div>
                    <Button
                      variant="primary"
                      size="xs"
                      leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                      onClick={() => handleGenerateReply(m)}
                    >
                      Draft AI Reply
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. SPAM / FAKE DETECTION */}
      {activeTab === 'spam' && (
        <div className="space-y-4">
          <Card padding="sm" className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#111827] pl-2">Classification Filter:</span>
            <select
              value={spamFilter}
              onChange={(e) => setSpamFilter(e.target.value)}
              className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
            >
              <option value="">All Flagged (Spam &amp; Suspicious)</option>
              <option value="SPAM">Spam Only</option>
              <option value="POTENTIALLY_FAKE">Potentially Fake Only</option>
              <option value="GENUINE">Genuine Only</option>
            </select>
          </Card>

          {spamLoading ? (
            <Card padding="lg" className="text-center text-xs text-[#64748B]">
              Loading authenticity records...
            </Card>
          ) : spamMentions.length === 0 ? (
            <Card padding="lg" className="text-center text-xs text-[#64748B]">
              No suspicious or spam mentions match this filter.
            </Card>
          ) : (
            <div className="space-y-3">
              {spamMentions.map((m) => (
                <Card key={m._id} padding="md" className="space-y-3">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="negative" size="sm">
                        AI: {m.aiClassification || 'GENUINE'} (
                        {((m.aiConfidence || 0.9) * 100).toFixed(0)}%)
                      </Badge>
                      {m.userClassification && m.userClassification !== 'UNSET' && (
                        <Badge variant="purple" size="sm">
                          Reviewed: {m.userClassification}
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-[#64748B]">
                      {new Date(m.publishedAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm text-[#111827] leading-relaxed">{m.content}</p>

                  <p className="text-xs text-[#64748B] bg-[#F7F8FC] p-2.5 rounded-xl border border-[#E2E8F0]">
                    <strong className="text-[#111827]">AI Signal:</strong>{' '}
                    {m.aiReason || 'Evaluated by automated authenticity checks.'}
                  </p>

                  <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#64748B]">Manual Review Override:</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => handleUpdateClassification(m._id, 'GENUINE')}
                      >
                        Mark Genuine
                      </Button>
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => handleUpdateClassification(m._id, 'POTENTIALLY_FAKE')}
                      >
                        Flag Unverified
                      </Button>
                      <Button
                        variant="danger"
                        size="xs"
                        onClick={() => handleUpdateClassification(m._id, 'SPAM')}
                      >
                        Mark Spam
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. REPLY LOG & GENERATOR */}
      {activeTab === 'replies' && (
        <div className="space-y-5">
          {selectedMentionForReply && (
            <Card padding="lg" className="space-y-4 border-[#C7D2FE]">
              <div className="flex justify-between items-center pb-2.5 border-b border-[#E2E8F0]">
                <h3 className="font-display text-sm font-bold text-[#111827] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#635BFF]" />
                  AI Response Draft
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedMentionForReply(null)}
                  className="text-[#64748B] hover:text-[#111827] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#F7F8FC] text-xs text-[#111827] border border-[#E2E8F0]">
                <strong>Conversation:</strong> &ldquo;{selectedMentionForReply.content}&rdquo;
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={replyLanguage}
                  onChange={(e) => {
                    setReplyLanguage(e.target.value);
                    handleGenerateReply(selectedMentionForReply, e.target.value, replyTone);
                  }}
                  className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Hinglish">Hinglish</option>
                </select>

                <select
                  value={replyTone}
                  onChange={(e) => {
                    setReplyTone(e.target.value);
                    handleGenerateReply(selectedMentionForReply, replyLanguage, e.target.value);
                  }}
                  className="h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none"
                >
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="apologetic">Apologetic</option>
                  <option value="short">Short</option>
                  <option value="detailed">Detailed</option>
                </select>

                <Button
                  variant="secondary"
                  size="sm"
                  loading={generatingReply}
                  onClick={() =>
                    handleGenerateReply(selectedMentionForReply, replyLanguage, replyTone)
                  }
                >
                  Regenerate
                </Button>
              </div>

              <Textarea
                label="Editable Reply"
                rows={4}
                value={generatedReplyText}
                onChange={(e) => setGeneratedReplyText(e.target.value)}
              />

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() => handleCopyText(generatedReplyText)}
                >
                  Copy
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleSendReply('DRAFT')}
                >
                  Save Draft
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                  onClick={() => setConfirmSendOpen(true)}
                >
                  Dispatch Reply
                </Button>
              </div>
            </Card>
          )}

          <Card padding="lg" className="space-y-4">
            <h3 className="font-display text-sm font-bold text-[#111827] flex items-center gap-2">
              <FileText className="h-4.5 w-4.5 text-[#635BFF]" />
              Saved &amp; Dispatched Replies
            </h3>

            {responsesList.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-8">
                No reply records created for this brand yet.
              </p>
            ) : (
              <div className="space-y-3">
                {responsesList.map((resItem) => (
                  <div
                    key={resItem._id}
                    className="rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] p-4 space-y-2"
                  >
                    <div className="flex justify-between items-center text-xs">
                      <Badge
                        variant={
                          resItem.status === 'SENT'
                            ? 'positive'
                            : resItem.status === 'FAILED'
                            ? 'negative'
                            : 'neutral'
                        }
                        size="sm"
                      >
                        {resItem.status}
                      </Badge>
                      <span className="text-[#64748B]">
                        {new Date(resItem.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <p className="text-sm text-[#111827]">{resItem.content}</p>

                    {resItem.error && (
                      <p className="text-xs text-[#E11D48] bg-[#FFE4E6]/60 px-3 py-2 rounded-xl border border-[#FFE4E6]">
                        {resItem.error}
                      </p>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="xs"
                        leftIcon={<Copy className="h-3 w-3" />}
                        onClick={() => handleCopyText(resItem.content)}
                      >
                        Copy
                      </Button>
                      {resItem.status === 'FAILED' && (
                        <Button
                          variant="outline-glow"
                          size="xs"
                          leftIcon={<RotateCcw className="h-3 w-3" />}
                          onClick={() => handleRetryResponse(resItem._id)}
                        >
                          Retry
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={confirmSendOpen}
        onClose={() => !sendingReply && setConfirmSendOpen(false)}
        onConfirm={() => handleSendReply('SENT')}
        loading={sendingReply}
        title="Dispatch this reply?"
        description="If a live social integration is connected for this channel, the reply will be dispatched; otherwise it is safely logged as a draft."
        confirmLabel="Confirm & Send"
        cancelLabel="Cancel"
      />
    </div>
  );
};

export default IntelligenceModule;
