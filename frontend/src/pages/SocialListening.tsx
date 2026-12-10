import React, { useState, useEffect, useCallback } from 'react';
import {
  Radio,
  RefreshCw,
  Plus,
  Search,
  ExternalLink,
  Sparkles,
  MessageSquare,
  ThumbsUp,
  Share2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import api from '../services/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  SearchableSelect,
  SkeletonCard,
  useToast,
} from '../components/ui';

const getErrMsg = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

interface BrandSummary {
  _id: string;
  name: string;
}

interface SocialMentionDoc {
  _id: string;
  source: string;
  author: string;
  content: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  complaintCategory?: string;
  customerEmotion?: string;
  aiSummary?: string;
  recommendedAction?: string;
  sourceUrl?: string;
  provenance?: string;
  engagement?: {
    likes: number | null;
    comments: number | null;
    shares: number | null;
  };
  publishedAt: string;
  analysisStatus?: string;
}

interface ProviderCap {
  id: string;
  name: string;
  status: string;
  label: string;
  description: string;
  missingEnv?: string[];
}

export const SocialListening: React.FC = () => {
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast();
  const [brands, setBrands] = useState<BrandSummary[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);

  const [mentions, setMentions] = useState<SocialMentionDoc[]>([]);
  const [providers, setProviders] = useState<ProviderCap[]>([]);
  const [summary, setSummary] = useState<{
    totalMentions: number;
    byChannel: Record<string, number>;
    sentimentCounts: { positive: number; neutral: number; negative: number };
    engagement: { likes: number; comments: number; shares: number; recordsWithMetrics: number } | null;
  } | null>(null);

  const [channelFilter, setChannelFilter] = useState('all');
  const [sentimentFilter, setSentimentFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Manual capture modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualSource, setManualSource] = useState('x');
  const [manualAuthor, setManualAuthor] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [manualLikes, setManualLikes] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  useEffect(() => {
    const loadBrands = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
          const list: BrandSummary[] = res.data.data;
          setBrands(list);
          const saved = localStorage.getItem('active-brand-id');
          const match = list.find((b) => b._id === saved);
          setSelectedBrandId(match ? match._id : list[0]._id);
        } else {
          setLoading(false);
        }
      } catch {
        setLoading(false);
      }
    };
    loadBrands();
  }, []);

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

  const loadSocialFeed = useCallback(async () => {
    if (!selectedBrandId) return;
    setLoading(true);
    try {
      const res = await api.get(`/social/brand/${selectedBrandId}`, {
        params: {
          source: channelFilter !== 'all' ? channelFilter : undefined,
          sentiment: sentimentFilter !== 'all' ? sentimentFilter : undefined,
          search: searchQuery.trim() || undefined,
        },
      });
      if (res.data?.success) {
        setMentions(res.data.mentions || []);
        setSummary(res.data.summary || null);
        setProviders(res.data.providers || []);
      }
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'Unable to load social stream.'));
    } finally {
      setLoading(false);
    }
  }, [selectedBrandId, channelFilter, sentimentFilter, searchQuery, toastError]);

  useEffect(() => {
    loadSocialFeed();
  }, [loadSocialFeed]);

  const handleSyncChannels = async () => {
    if (!selectedBrandId) return;
    setSyncing(true);
    try {
      const res = await api.post(`/social/brand/${selectedBrandId}/sync`);
      if (res.data?.totalSaved > 0) {
        toastSuccess(res.data?.message || 'Social sync check finished.');
      } else {
        toastInfo(res.data?.message || 'Social sync check finished.');
      }
      loadSocialFeed();
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'Social channel sync failed.'));
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrandId || manualContent.trim().length < 5) {
      toastError('Enter at least 5 characters of post/mention content.');
      return;
    }
    setSavingManual(true);
    try {
      const res = await api.post(`/social/brand/${selectedBrandId}/manual`, {
        source: manualSource,
        author: manualAuthor.trim(),
        sourceUrl: manualUrl.trim(),
        content: manualContent.trim(),
        likes: manualLikes !== '' ? Number(manualLikes) : null,
      });
      if (res.data?.success) {
        toastSuccess('Social mention logged & analyzed.');
        setShowManualModal(false);
        setManualAuthor('');
        setManualUrl('');
        setManualContent('');
        setManualLikes('');
        loadSocialFeed();
      }
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'Failed to save mention.'));
    } finally {
      setSavingManual(false);
    }
  };

  const handleBrandSelect = (brandId: string) => {
    setSelectedBrandId(brandId);
    localStorage.setItem('active-brand-id', brandId);
    window.dispatchEvent(new CustomEvent('brand-changed', { detail: brandId }));
  };

  return (
    <div className="space-y-6 text-[#111827]">
      <PageHeader
        title="Social Listening Feed"
        description="Official YouTube & Reddit monitoring connectors alongside authorized social capture and honest channel readiness."
        badge={
          <Badge variant="indigo" dot>
            API-Backed Channels
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {brands.length > 0 && (
              <div className="w-48">
                <SearchableSelect
                  value={selectedBrandId}
                  onChange={handleBrandSelect}
                  options={brands.map((b) => ({ value: b._id, label: b.name }))}
                  placeholder="Select Brand"
                />
              </div>
            )}
            <Button
              variant="secondary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setShowManualModal(true)}
              disabled={!selectedBrandId}
            >
              Log Verified Mention
            </Button>
            <Button
              variant="primary"
              size="md"
              loading={syncing}
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={handleSyncChannels}
              disabled={!selectedBrandId}
            >
              Sync Configured Channels
            </Button>
          </div>
        }
      />

      {/* Channel Configuration Honesty Matrix */}
      {providers.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {providers.map((p) => (
            <Card key={p.id} className="p-3.5 flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-bold text-[#111827] leading-snug">{p.name}</span>
                <Badge
                  variant={
                    p.status === 'connected'
                      ? 'positive'
                      : p.status === 'not_configured'
                      ? 'muted'
                      : 'warning'
                  }
                >
                  {p.label}
                </Badge>
              </div>
              <p className="text-[11px] text-[#64748B] leading-relaxed">{p.description}</p>
            </Card>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : !selectedBrandId ? (
        <EmptyState
          icon={<Radio className="h-6 w-6" />}
          title="No brand selected"
          description="Select or create a brand to monitor authorized social channels."
        />
      ) : (
        <>
          {/* Real KPI Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs font-semibold text-[#64748B]">Collected Social Mentions</p>
              <p className="text-2xl font-bold text-[#111827] mt-1.5 tabular-nums font-display">
                {summary?.totalMentions ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold text-[#64748B]">Positive</p>
              <p className="text-2xl font-bold text-[#059669] mt-1.5 tabular-nums font-display">
                {summary?.sentimentCounts.positive ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold text-[#64748B]">Negative</p>
              <p className="text-2xl font-bold text-[#E11D48] mt-1.5 tabular-nums font-display">
                {summary?.sentimentCounts.negative ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold text-[#64748B]">Measured Engagement</p>
              {summary?.engagement ? (
                <p className="text-sm font-bold text-[#111827] mt-2 tabular-nums">
                  {summary.engagement.likes.toLocaleString()} likes · {summary.engagement.comments.toLocaleString()} comments
                </p>
              ) : (
                <p className="text-xs text-[#94A3B8] mt-2">Unavailable (no API metrics recorded)</p>
              )}
            </Card>
          </div>

          {/* Search & Filters */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter social discussions or authors..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
                />
              </div>
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
              >
                <option value="all">All Channels</option>
                <option value="youtube">YouTube</option>
                <option value="reddit">Reddit</option>
                <option value="x">X / Twitter</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="manual">Manual / Authorized</option>
              </select>
              <select
                value={sentimentFilter}
                onChange={(e) => setSentimentFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
              >
                <option value="all">All Sentiments</option>
                <option value="positive">Positive</option>
                <option value="neutral">Neutral</option>
                <option value="negative">Negative</option>
              </select>
            </div>
          </Card>

          {/* Feed */}
          {mentions.length === 0 ? (
            <EmptyState
              icon={<Radio className="h-6 w-6" />}
              title="No social discussions collected yet"
              description="Unconfigured social connectors (YouTube, Reddit, Meta, X) are clearly marked above. You can log verified social mentions manually or connect API credentials in backend/.env."
              action={
                <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setShowManualModal(true)}>
                  Log Verified Mention
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {mentions.map((item) => (
                <Card key={item._id} className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="indigo">{item.source}</Badge>
                      <span className="text-sm font-bold text-[#111827]">{item.author || 'Social User'}</span>
                      <Badge
                        variant={
                          item.sentiment === 'positive'
                            ? 'positive'
                            : item.sentiment === 'negative'
                            ? 'negative'
                            : 'muted'
                        }
                      >
                        {item.sentiment}
                      </Badge>
                      {item.complaintCategory && item.complaintCategory !== 'None' && (
                        <Badge variant="purple">{item.complaintCategory}</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                      <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
                      {item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#635BFF] hover:underline"
                        >
                          Source
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-[#334155] mt-2 leading-relaxed">{item.content}</p>
                  {item.engagement &&
                    (item.engagement.likes !== null ||
                      item.engagement.comments !== null ||
                      item.engagement.shares !== null) && (
                      <div className="mt-2.5 flex items-center gap-4 text-xs text-[#64748B]">
                        {item.engagement.likes !== null && (
                          <span className="inline-flex items-center gap-1">
                            <ThumbsUp className="h-3.5 w-3.5" /> {item.engagement.likes}
                          </span>
                        )}
                        {item.engagement.comments !== null && (
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3.5 w-3.5" /> {item.engagement.comments}
                          </span>
                        )}
                        {item.engagement.shares !== null && (
                          <span className="inline-flex items-center gap-1">
                            <Share2 className="h-3.5 w-3.5" /> {item.engagement.shares}
                          </span>
                        )}
                      </div>
                    )}
                  {item.aiSummary && (
                    <div className="mt-3 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[#4F46E5]">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Summary
                      </div>
                      <p className="text-[#334155]">{item.aiSummary}</p>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Manual Capture Modal */}
      <Modal
        open={showManualModal}
        onClose={() => setShowManualModal(false)}
        title="Log Verified Social Mention"
        size="md"
      >
        <form onSubmit={handleCreateManual} className="space-y-4">
          <div className="rounded-lg bg-[#EEF2FF]/60 border border-[#C7D2FE] p-3 text-xs text-[#334155] flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-[#635BFF] shrink-0 mt-0.5" />
            <span>
              Use this for verified public posts, customer escalation links, or inbound partner mentions. Never invent engagement numbers.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Channel</label>
              <select
                value={manualSource}
                onChange={(e) => setManualSource(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
              >
                <option value="x">X / Twitter</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="linkedin">LinkedIn</option>
                <option value="reddit">Reddit</option>
                <option value="youtube">YouTube</option>
                <option value="manual">Other Authorized Source</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Author / Handle</label>
              <input
                type="text"
                value={manualAuthor}
                onChange={(e) => setManualAuthor(e.target.value)}
                placeholder="@username or channel"
                className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-[#475569] mb-1">Source URL (optional)</label>
              <input
                type="url"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Observed Likes</label>
              <input
                type="number"
                min="0"
                value={manualLikes}
                onChange={(e) => setManualLikes(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Post Content *</label>
            <textarea
              rows={4}
              required
              value={manualContent}
              onChange={(e) => setManualContent(e.target.value)}
              placeholder="Paste exact public mention text..."
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowManualModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingManual} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Save & Analyze
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default SocialListening;
