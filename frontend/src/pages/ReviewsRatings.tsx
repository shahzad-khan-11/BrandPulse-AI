import React, { useState, useEffect, useCallback } from 'react';
import {
  Star,
  MapPin,
  Upload,
  RefreshCw,
  Search,
  Sparkles,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Clock,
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
import { PlaceLookupBox, type PlaceCandidate } from '../components/brands/PlaceLookupBox';

const getErrMsg = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

interface BrandSummary {
  _id: string;
  name: string;
  placeId?: string;
  placeName?: string;
  formattedAddress?: string;
  placeUrl?: string;
  city?: string;
}

interface PlacesSampleReview {
  authorName: string;
  rating: number | null;
  text: string;
  relativePublishTimeDescription?: string;
  googleMapsReviewUri?: string;
}

interface PlacesPayload {
  ok: boolean;
  providerStatus: string;
  message?: string;
  place: {
    placeId: string;
    name: string;
    formattedAddress: string;
    rating: number | null;
    userRatingCount: number | null;
    googleMapsUri: string;
    attribution: string;
    coverageLimitation: string;
    reviews: PlacesSampleReview[];
  } | null;
}

interface ReviewDoc {
  _id: string;
  author: string;
  content: string;
  rating: number | null;
  sentiment: 'positive' | 'neutral' | 'negative';
  complaintCategory?: string;
  customerEmotion?: string;
  aiSummary?: string;
  recommendedAction?: string;
  severity?: string;
  source: string;
  sourceUrl?: string;
  location?: { city?: string; state?: string; country?: string };
  publishedAt: string;
  analysisStatus?: 'pending' | 'completed' | 'failed' | 'skipped_policy';
  analysisError?: string;
}

interface ProviderCap {
  id: string;
  name: string;
  status: string;
  label: string;
  description: string;
}

const SAMPLE_CSV_TEMPLATE = `review,rating,date,location,author
"Delivery was delayed by two days and packaging arrived torn.",2,2026-12-01,Mumbai,Aarav Sharma
"Customer support resolved my refund within 20 minutes. Very helpful team.",5,2026-12-02,Bengaluru,Priya Nair
"Product works fine overall, though the mobile app occasionally freezes on checkout.",3,2026-12-03,Delhi,Rohan Mehta`;

export const ReviewsRatings: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();
  const [brands, setBrands] = useState<BrandSummary[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [placesData, setPlacesData] = useState<PlacesPayload | null>(null);
  const [reviews, setReviews] = useState<ReviewDoc[]>([]);
  const [providers, setProviders] = useState<ProviderCap[]>([]);
  const [summary, setSummary] = useState<{
    authorizedReviewCount: number;
    ratedCount: number;
    averageRating: number | null;
    starDistribution: Record<string, number>;
    sentimentCounts: { positive: number; neutral: number; negative: number };
    complaintBreakdown: Array<{ category: string; count: number }>;
    unanalyzedCount: number;
    coverageLimitation: string | null;
  } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [sentimentFilter, setSentimentFilter] = useState('all');

  // Modals & Actions
  const [showPlaceModal, setShowPlaceModal] = useState(false);
  const [pendingPlace, setPendingPlace] = useState<PlaceCandidate | null>(null);
  const [linkingPlace, setLinkingPlace] = useState(false);

  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);
  const [retryingAi, setRetryingAi] = useState(false);

  const activeBrand = brands.find((b) => b._id === selectedBrandId) || null;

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

  const fetchReviewsData = useCallback(
    async (forceRefresh = false) => {
      if (!selectedBrandId) return;
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await api.get(`/reviews/brand/${selectedBrandId}`, {
          params: {
            refresh: forceRefresh ? 'true' : undefined,
            rating: ratingFilter !== 'all' ? ratingFilter : undefined,
            sentiment: sentimentFilter !== 'all' ? sentimentFilter : undefined,
            search: searchQuery.trim() || undefined,
          },
        });
        if (res.data?.success) {
          setPlacesData(res.data.placesData || null);
          setReviews(res.data.reviews || []);
          setSummary(res.data.summary || null);
          setProviders(res.data.providers || []);
        }
      } catch (err: unknown) {
        toastError(getErrMsg(err, 'Unable to load reviews data.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedBrandId, ratingFilter, sentimentFilter, searchQuery, toastError]
  );

  useEffect(() => {
    fetchReviewsData(false);
  }, [fetchReviewsData]);

  const handleLinkPlace = async () => {
    if (!selectedBrandId || !pendingPlace) return;
    setLinkingPlace(true);
    try {
      const res = await api.post(`/reviews/brand/${selectedBrandId}/places-link`, {
        placeId: pendingPlace.placeId,
      });
      if (res.data?.success) {
        toastSuccess(res.data.message || 'Google Place linked cleanly.');
        setShowPlaceModal(false);
        setPendingPlace(null);
        fetchReviewsData(true);
      }
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'Failed to link Google Place ID.'));
    } finally {
      setLinkingPlace(false);
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handleImportCsv = async () => {
    if (!selectedBrandId || !csvText.trim()) {
      toastError('Paste or upload a valid CSV file first.');
      return;
    }
    setImportingCsv(true);
    try {
      const res = await api.post(`/reviews/brand/${selectedBrandId}/import-csv`, {
        csvText,
      });
      if (res.data?.success) {
        toastSuccess(res.data.message || 'CSV feedback imported.');
        setShowCsvModal(false);
        setCsvText('');
        fetchReviewsData(false);
      }
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'CSV import failed validation.'));
    } finally {
      setImportingCsv(false);
    }
  };

  const handleRetryAi = async () => {
    if (!selectedBrandId) return;
    setRetryingAi(true);
    try {
      const res = await api.post(`/reviews/brand/${selectedBrandId}/retry-analysis`);
      toastSuccess(res.data?.message || 'AI analysis updated.');
      fetchReviewsData(false);
    } catch (err: unknown) {
      toastError(getErrMsg(err, 'AI analysis retry failed.'));
    } finally {
      setRetryingAi(false);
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
        title="Reviews & Ratings Monitor"
        description="Official Google Places rating snapshots combined with verified first-party CSV customer feedback intelligence."
        badge={
          <Badge variant="indigo" dot>
            Real Reviews Only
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
              leftIcon={<MapPin className="h-4 w-4" />}
              onClick={() => setShowPlaceModal(true)}
              disabled={!selectedBrandId}
            >
              {placesData?.place ? 'Change Google Place' : 'Link Google Place'}
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => setShowCsvModal(true)}
              disabled={!selectedBrandId}
            >
              Import Feedback CSV
            </Button>
            <Button
              variant="ghost"
              size="md"
              leftIcon={<RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />}
              onClick={() => fetchReviewsData(true)}
              disabled={refreshing || !selectedBrandId}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : !selectedBrandId ? (
        <EmptyState
          icon={<Star className="h-6 w-6" />}
          title="No brand workspace selected"
          description="Create or select a brand first to track Google Places ratings and first-party customer reviews."
        />
      ) : (
        <>
          {/* Provider Transparency Strip */}
          {providers.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {providers.map((p) => (
                <Card key={p.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#111827]">{p.name}</span>
                      <Badge variant={p.status === 'connected' ? 'positive' : p.status === 'not_configured' ? 'muted' : 'warning'}>
                        {p.label}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1 leading-relaxed">{p.description}</p>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Google Places Official Snapshot */}
          <Card className="p-5 border-[#C7D2FE]/80 bg-gradient-to-br from-white to-[#EEF2FF]/45">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-[#111827] font-display">
                    Google Places Business Profile
                  </h2>
                  <Badge variant="neutral">Powered by Google</Badge>
                </div>
                {placesData?.ok && placesData.place ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-sm font-semibold text-[#1E293B]">
                      {placesData.place.name}
                    </p>
                    <p className="text-xs text-[#64748B] flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />
                      {placesData.place.formattedAddress}
                    </p>
                    {placesData.place.googleMapsUri && (
                      <a
                        href={placesData.place.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#635BFF] hover:underline pt-1"
                      >
                        Open Verified Listing on Google Maps
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B] mt-2">
                    {placesData?.message || 'Link a specific Google Place ID to display verified Google star rating and total review volume.'}
                  </p>
                )}
              </div>

              {placesData?.ok && placesData.place ? (
                <div className="flex items-center gap-6 shrink-0">
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#111827] flex items-center justify-end gap-1.5 tabular-nums font-display">
                      <span>{placesData.place.rating !== null ? placesData.place.rating.toFixed(1) : 'N/A'}</span>
                      <Star className="h-5 w-5 fill-[#F59E0B] text-[#F59E0B]" />
                    </div>
                    <p className="text-[11px] font-medium text-[#64748B]">Google Aggregate Rating</p>
                  </div>
                  <div className="h-10 w-px bg-[#E2E8F0]" />
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#111827] tabular-nums font-display">
                      {placesData.place.userRatingCount !== null
                        ? placesData.place.userRatingCount.toLocaleString()
                        : 'N/A'}
                    </div>
                    <p className="text-[11px] font-medium text-[#64748B]">Total Google Reviews</p>
                  </div>
                </div>
              ) : (
                <Button variant="primary" size="sm" onClick={() => setShowPlaceModal(true)}>
                  Find Business Place ID
                </Button>
              )}
            </div>

            {placesData?.ok && placesData.place && (
              <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex items-start gap-2 text-[11px] text-[#64748B]">
                <Info className="h-3.5 w-3.5 text-[#635BFF] shrink-0 mt-0.5" />
                <span>
                  {placesData.place.coverageLimitation}
                  {placesData.place.reviews.length === 0
                    ? ' Current Google Cloud Places API tier provides aggregate rating and total review volume only (individual text snippets are unavailable on this API plan).'
                    : ''}
                </span>
              </div>
            )}
          </Card>

          {/* Authorized First-Party Review Analytics */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="p-5">
              <p className="text-xs font-semibold text-[#64748B]">Authorized Customer Feedback</p>
              <p className="text-2xl font-bold text-[#111827] mt-2 tabular-nums font-display">
                {summary?.authorizedReviewCount ?? 0}
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                {summary && summary.ratedCount > 0 && summary.averageRating !== null
                  ? `Average ${summary.averageRating}/5 across ${summary.ratedCount} rated records`
                  : 'No rated first-party imports stored yet'}
              </p>
              {summary && summary.unanalyzedCount > 0 && (
                <div className="mt-3 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <span className="text-xs text-[#D97706] font-medium flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {summary.unanalyzedCount} pending AI analysis
                  </span>
                  <Button size="sm" variant="secondary" onClick={handleRetryAi} loading={retryingAi}>
                    Retry AI
                  </Button>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <p className="text-xs font-semibold text-[#64748B] mb-2">Star Rating Breakdown (Imported)</p>
              {summary && summary.ratedCount > 0 ? (
                <div className="space-y-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = summary.starDistribution[String(star)] || 0;
                    const pct = Math.round((count / summary.ratedCount) * 100);
                    return (
                      <div key={star} className="flex items-center gap-2 text-xs">
                        <span className="w-7 font-semibold text-[#475569]">{star}★</span>
                        <div className="flex-1 h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#635BFF] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-[#64748B] tabular-nums">{count}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] pt-4">
                  Insufficient rated review data. Import a customer feedback CSV with a rating column to compute star breakdowns.
                </p>
              )}
            </Card>

            <Card className="p-5">
              <p className="text-xs font-semibold text-[#64748B] mb-2">Top Complaint Categories (AI)</p>
              {summary && summary.complaintBreakdown.length > 0 ? (
                <div className="space-y-2">
                  {summary.complaintBreakdown.slice(0, 4).map((item) => (
                    <div key={item.category} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1E293B] truncate">{item.category}</span>
                      <Badge variant="negative">{item.count}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] pt-4">
                  No recurring complaint categories classified yet from authorized customer feedback.
                </p>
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
                  placeholder="Search authorized feedback text or reviewer..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
                />
              </div>
              <select
                value={ratingFilter}
                onChange={(e) => setRatingFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
              >
                <option value="all">All Ratings</option>
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={String(s)}>
                    {s} Stars
                  </option>
                ))}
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

          {/* Authorized Feedback Feed */}
          {reviews.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet className="h-6 w-6" />}
              title="No authorized customer feedback records yet"
              description="Upload your customer feedback, support survey, or Google Business Profile CSV export to run real AI sentiment and complaint categorization."
              action={
                <Button variant="primary" leftIcon={<Upload className="h-4 w-4" />} onClick={() => setShowCsvModal(true)}>
                  Import Customer Feedback CSV
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <Card key={rev._id} className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[#111827]">{rev.author || 'Verified Customer'}</span>
                      {typeof rev.rating === 'number' && (
                        <Badge variant={rev.rating >= 4 ? 'positive' : rev.rating <= 2 ? 'negative' : 'warning'}>
                          {rev.rating} ★
                        </Badge>
                      )}
                      <Badge variant={rev.sentiment === 'positive' ? 'positive' : rev.sentiment === 'negative' ? 'negative' : 'muted'}>
                        {rev.sentiment}
                      </Badge>
                      {rev.complaintCategory && rev.complaintCategory !== 'None' && (
                        <Badge variant="purple">{rev.complaintCategory}</Badge>
                      )}
                      {rev.analysisStatus === 'failed' && (
                        <Badge variant="warning">AI Pending</Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-[#64748B] flex items-center gap-2">
                      {rev.location?.city && rev.location.city !== 'Unknown' && (
                        <span>{rev.location.city}</span>
                      )}
                      <span>{new Date(rev.publishedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#334155] mt-2 leading-relaxed">{rev.content}</p>
                  {rev.aiSummary && (
                    <div className="mt-3 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[#4F46E5]">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Summary
                      </div>
                      <p className="text-[#334155]">{rev.aiSummary}</p>
                      {rev.recommendedAction && (
                        <p className="text-[#64748B]">
                          <strong className="text-[#1E293B]">Recommended Action:</strong> {rev.recommendedAction}
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Link Google Place Modal */}
      <Modal
        open={showPlaceModal}
        onClose={() => setShowPlaceModal(false)}
        title={`Link Google Business Place for ${activeBrand?.name || 'Brand'}`}
        size="lg"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#64748B]">
            Search and verify an exact Google Maps business listing to surface aggregate Google rating and total review count cleanly.
          </p>
          <PlaceLookupBox
            brandName={activeBrand?.name || ''}
            locationHint={activeBrand?.city || ''}
            selectedPlaceId={pendingPlace?.placeId || activeBrand?.placeId || ''}
            selectedPlaceName={pendingPlace?.name || activeBrand?.placeName || ''}
            selectedAddress={pendingPlace?.formattedAddress || activeBrand?.formattedAddress || ''}
            onSelectPlace={(candidate) => setPendingPlace(candidate)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowPlaceModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!pendingPlace}
              loading={linkingPlace}
              onClick={handleLinkPlace}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Confirm Google Place Link
            </Button>
          </div>
        </div>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={showCsvModal}
        onClose={() => setShowCsvModal(false)}
        title={`Import Authorized Customer Feedback CSV (${activeBrand?.name || 'Brand'})`}
        size="lg"
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-[#EEF2FF]/60 border border-[#C7D2FE] p-3 text-xs text-[#334155] flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-[#635BFF] shrink-0 mt-0.5" />
            <div>
              Required column: <code>review</code> (or <code>content</code> / <code>comment</code>). Optional columns:{' '}
              <code>rating</code> (1–5), <code>date</code>, <code>location</code>, <code>author</code>. Duplicate rows are automatically skipped via SHA-256 hash.
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold border border-[#E2E8F0] rounded-lg cursor-pointer hover:bg-[#F8FAFC]">
              <Upload className="h-3.5 w-3.5 text-[#635BFF]" />
              Choose .csv file
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFileUpload} />
            </label>
            <button
              type="button"
              onClick={() => setCsvText(SAMPLE_CSV_TEMPLATE)}
              className="text-xs font-semibold text-[#635BFF] hover:underline"
            >
              Insert CSV Format Example
            </button>
          </div>

          <textarea
            rows={8}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Paste CSV headers and customer review rows here..."
            className="w-full p-3 text-xs font-mono border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
          />

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowCsvModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={importingCsv}
              disabled={!csvText.trim()}
              onClick={handleImportCsv}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              Import & Run Gemini Analysis
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ReviewsRatings;
