import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Scale,
  Plus,
  RefreshCw,
  Trash2,
  Star,
  Info,
  AlertCircle,
  ExternalLink,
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
  SkeletonChart,
  useToast,
} from '../components/ui';
import { PlaceLookupBox, type PlaceCandidate } from '../components/brands/PlaceLookupBox';

const getErrMsg = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

interface BrandOption {
  _id: string;
  name: string;
}

interface CompetitorRow {
  brandId: string;
  name: string;
  isCompetitor: boolean;
  industry?: string;
  website?: string;
  placeId?: string;
  lastSyncedAt?: string | null;
  mentionCount: number;
  newsCount: number;
  collectedTotal: number;
  collectedMentionSharePct: number | null;
  sentimentCounts: { positive: number; neutral: number; negative: number };
  positiveSharePct: number | null;
  firstPartyAverageRating: number | null;
  googlePlacesRating: number | null;
  googlePlacesReviewCount: number | null;
  googlePlacesUrl?: string;
  topTopics: Array<{ topic: string; count: number }>;
  commonComplaints: Array<{ category: string; count: number }>;
}

interface CompetitorsProps {
  setActiveTab?: (tab: string) => void;
}

export const Competitors: React.FC<CompetitorsProps> = () => {
  const { success: toastSuccess, error: toastError } = useToast();
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [windowRange, setWindowRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [loading, setLoading] = useState<boolean>(true);
  const [rows, setRows] = useState<CompetitorRow[]>([]);
  const [disclaimer, setDisclaimer] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // Add competitor modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [compName, setCompName] = useState('');
  const [compWebsite, setCompWebsite] = useState('');
  const [compIndustry, setCompIndustry] = useState('');
  const [compPlace, setCompPlace] = useState<PlaceCandidate | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const loadBrands = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
          const list: BrandOption[] = res.data.data;
          setBrands(list);
          const saved = localStorage.getItem('active-brand-id');
          const match = list.find((b) => b._id === saved);
          setSelectedBrandId(match ? match._id : list[0]._id);
        } else {
          setLoading(false);
        }
      } catch {
        setErrorMsg('Unable to load workspace brands.');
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

  const loadComparison = useCallback(async () => {
    if (!selectedBrandId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.get(`/competitors/brand/${selectedBrandId}`, {
        params: { range: windowRange },
      });
      if (res.data?.success) {
        setRows(res.data.comparison || []);
        setDisclaimer(res.data.coverageDisclaimer || '');
      }
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Unable to compute competitor comparison.'));
    } finally {
      setLoading(false);
    }
  }, [selectedBrandId, windowRange]);

  useEffect(() => {
    loadComparison();
  }, [loadComparison]);

  const handleAddCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrandId || compName.trim().length < 2) {
      toastError('Enter a competitor brand name.');
      return;
    }
    setCreating(true);
    try {
      const res = await api.post(`/competitors/brand/${selectedBrandId}`, {
        name: compName.trim(),
        website: compWebsite.trim(),
        industry: compIndustry.trim(),
        placeId: compPlace?.placeId || '',
      });
      if (res.data?.success) {
        toastSuccess(res.data.message || 'Competitor added and synced.');
        setShowAddModal(false);
        setCompName('');
        setCompWebsite('');
        setCompIndustry('');
        setCompPlace(null);
        loadComparison();
      }
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'Failed to add competitor.'));
    } finally {
      setCreating(false);
    }
  };

  const handleSyncCompetitor = async (competitorId: string) => {
    setSyncingId(competitorId);
    try {
      const res = await api.post(`/competitors/${competitorId}/sync`);
      toastSuccess(res.data?.message || 'Competitor synced.');
      loadComparison();
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'Competitor sync failed.'));
    } finally {
      setSyncingId(null);
    }
  };

  const handleDeleteCompetitor = async (competitorId: string, name: string) => {
    try {
      await api.delete(`/competitors/${competitorId}`);
      toastSuccess(`Removed competitor "${name}".`);
      loadComparison();
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'Failed to remove competitor.'));
    }
  };

  const handleBrandSelect = (brandId: string) => {
    setSelectedBrandId(brandId);
    localStorage.setItem('active-brand-id', brandId);
    window.dispatchEvent(new CustomEvent('brand-changed', { detail: brandId }));
  };

  const chartData = rows.map((r) => ({
    name: r.name,
    collectedVolume: r.collectedTotal,
    positivePct: r.positiveSharePct ?? 0,
  }));

  const primaryRow = rows.find((r) => !r.isCompetitor) || null;
  const competitorRows = rows.filter((r) => r.isCompetitor);

  return (
    <div className="space-y-6 text-[#111827]">
      <PageHeader
        title="Competitor Intelligence"
        description="Persistent MongoDB competitor benchmarks using equivalent news, rating, and sentiment collection windows."
        badge={
          <Badge variant="purple" dot>
            {competitorRows.length} {competitorRows.length === 1 ? 'Competitor Tracked' : 'Competitors Tracked'}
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
                  placeholder="Primary Brand"
                />
              </div>
            )}
            <select
              value={windowRange}
              onChange={(e) => setWindowRange(e.target.value as '7d' | '30d' | '90d')}
              className="px-3 py-2 text-xs font-semibold border border-[#E2E8F0] rounded-lg bg-white"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setShowAddModal(true)}
              disabled={!selectedBrandId}
            >
              Add Competitor
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div className="rounded-xl border border-[#FFE4E6] bg-[#FFE4E6]/60 px-4 py-3 text-xs font-semibold text-[#E11D48] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
          <SkeletonChart />
        </div>
      ) : !selectedBrandId ? (
        <EmptyState
          icon={<Scale className="h-6 w-6" />}
          title="No primary brand selected"
          description="Select or create a primary brand first to benchmark competitors."
        />
      ) : (
        <>
          {disclaimer && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#64748B] flex items-start gap-2">
              <Info className="h-4 w-4 text-[#635BFF] shrink-0 mt-0.5" />
              <span>{disclaimer}</span>
            </div>
          )}

          {competitorRows.length === 0 ? (
            <EmptyState
              icon={<Scale className="h-6 w-6" />}
              title={`No competitors persisted yet for ${primaryRow?.name || 'this brand'}`}
              description="Add a real competitor brand to run equivalent news and Google Places collection and compare sentiment side-by-side."
              action={
                <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setShowAddModal(true)}>
                  Add First Competitor
                </Button>
              }
            />
          ) : (
            <>
              {/* Comparison Chart */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-[#111827] mb-1">Collected Volume & Positivity ({windowRange})</h3>
                <p className="text-xs text-[#64748B] mb-4">
                  Real mentions + analyzed news articles collected inside BrandPulse AI across the identical date window.
                </p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <RechartsTooltip />
                      <Bar dataKey="collectedVolume" name="Collected Items" fill="#635BFF" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="positivePct" name="Positive %" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Comparison Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {rows.map((item) => (
                  <Card
                    key={item.brandId}
                    className={`p-5 flex flex-col justify-between gap-4 ${
                      !item.isCompetitor ? 'border-[#635BFF]/50 bg-gradient-to-br from-white to-[#EEF2FF]/45' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-[#111827] font-display">{item.name}</h3>
                            <Badge variant={item.isCompetitor ? 'muted' : 'indigo'}>
                              {item.isCompetitor ? 'Competitor' : 'Primary Brand'}
                            </Badge>
                          </div>
                          {item.industry && <p className="text-xs text-[#64748B] mt-0.5">{item.industry}</p>}
                        </div>
                        {item.isCompetitor && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              title="Sync Competitor Data"
                              onClick={() => handleSyncCompetitor(item.brandId)}
                              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#635BFF] hover:bg-[#EEF2FF]"
                            >
                              <RefreshCw className={`h-3.5 w-3.5 ${syncingId === item.brandId ? 'animate-spin' : ''}`} />
                            </button>
                            <button
                              type="button"
                              title="Remove Competitor"
                              onClick={() => handleDeleteCompetitor(item.brandId, item.name)}
                              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#E11D48] hover:bg-[#FFE4E6]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                        <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                          <span className="text-[#64748B] block">Collected Items</span>
                          <span className="text-base font-bold text-[#111827] tabular-nums">
                            {item.collectedTotal}
                          </span>
                          <span className="text-[10px] text-[#64748B] block">
                            {item.newsCount} news · {item.mentionCount} mentions
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                          <span className="text-[#64748B] block">Positive Share</span>
                          <span className="text-base font-bold text-[#059669] tabular-nums">
                            {item.positiveSharePct !== null ? `${item.positiveSharePct}%` : 'Insufficient'}
                          </span>
                          <span className="text-[10px] text-[#64748B] block">
                            {item.collectedMentionSharePct !== null
                              ? `${item.collectedMentionSharePct}% of tracked pool`
                              : 'No pool baseline'}
                          </span>
                        </div>
                      </div>

                      {item.googlePlacesRating !== null && (
                        <div className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
                          <span className="font-semibold text-[#92400E] flex items-center gap-1">
                            <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                            Google Places: {item.googlePlacesRating}/5
                          </span>
                          <span className="text-[#92400E]">
                            {item.googlePlacesReviewCount?.toLocaleString() || 0} reviews
                          </span>
                        </div>
                      )}

                      {item.topTopics.length > 0 && (
                        <div>
                          <p className="text-[11px] font-semibold text-[#64748B] mb-1">Top Themes</p>
                          <div className="flex flex-wrap gap-1.5">
                            {item.topTopics.map((t) => (
                              <Badge key={t.topic} variant="neutral">
                                {t.topic} ({t.count})
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#94A3B8] pt-2 border-t border-[#F1F5F9]">
                      <span>
                        {item.lastSyncedAt ? `Synced ${new Date(item.lastSyncedAt).toLocaleDateString()}` : 'Not synced yet'}
                      </span>
                      {item.website && (
                        <a
                          href={item.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#635BFF] hover:underline"
                        >
                          Website <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* Add Competitor Modal */}
      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Track Real Competitor" size="lg">
        <form onSubmit={handleAddCompetitor} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Competitor Name *</label>
              <input
                type="text"
                required
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                placeholder="e.g. Mother Dairy, Microsoft"
                className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Website (optional)</label>
              <input
                type="url"
                value={compWebsite}
                onChange={(e) => setCompWebsite(e.target.value)}
                placeholder="https://competitor.com"
                className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Industry (optional)</label>
            <input
              type="text"
              value={compIndustry}
              onChange={(e) => setCompIndustry(e.target.value)}
              placeholder="e.g. Dairy, Enterprise Cloud, Automotive"
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <PlaceLookupBox
            brandName={compName}
            locationHint=""
            selectedPlaceId={compPlace?.placeId || ''}
            selectedPlaceName={compPlace?.name || ''}
            selectedAddress={compPlace?.formattedAddress || ''}
            onSelectPlace={(p) => setCompPlace(p)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Save Competitor & Sync Coverage
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Competitors;
