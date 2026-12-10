import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import api from '../services/api';
import {
  Building2,
  Plus,
  Globe,
  MapPin,
  Sparkles,
  ChevronDown,
  ArrowUpRight,
  SlidersHorizontal,
  Edit3,
  Archive,
  ExternalLink,
  Search,
  Hash,
  Tag,
  Languages,
  CheckCircle2,
  Activity,
  MessageSquare,
  ShoppingBag,
  Cpu,
  Landmark,
  HeartPulse,
  Film,
  GraduationCap,
  Utensils,
  Plane,
  Home,
  Briefcase,
  AlertCircle,
  Users,
  RefreshCw,
  Image as ImageIcon,
  Radio,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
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
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../lib/motion';
import { PlaceLookupBox, type PlaceCandidate } from '../components/brands/PlaceLookupBox';

interface Brand {
  _id: string;
  name: string;
  keywords: string[];
  industry?: string;
  description?: string;
  website?: string;
  city?: string;
  state?: string;
  region?: string;
  country?: string;
  language?: string;
  placeId?: string;
  placeName?: string;
  formattedAddress?: string;
  placeUrl?: string;
  placeLocation?: { lat: number | null; lng: number | null };
  businessScope?: 'global_brand' | 'local_business' | 'unspecified';
  monitoringStatus?: 'idle' | 'syncing' | 'completed' | 'partial' | 'failed';
  lastSyncedAt?: string;
  createdAt?: string;
}

interface ProviderCapability {
  id: string;
  name: string;
  category: string;
  status: string;
  label: string;
  description: string;
}

interface City {
  city: string;
  state: string;
  region: string;
  tier: number;
}

interface BrandLiveStats {
  totalMentions: number | null;
  healthScore: number | null;
  statusLabel?: string;
}

interface BrandsProps {
  setActiveTab?: (tab: string) => void;
}

const INDUSTRIES = [
  { label: 'SaaS & Software', value: 'SaaS & Software', icon: Cpu },
  { label: 'E-commerce', value: 'E-commerce', icon: ShoppingBag },
  { label: 'FinTech & Banking', value: 'FinTech & Banking', icon: Landmark },
  { label: 'Healthcare', value: 'Healthcare', icon: HeartPulse },
  { label: 'Media & Publishing', value: 'Media & Publishing', icon: Film },
  { label: 'EdTech', value: 'EdTech', icon: GraduationCap },
  { label: 'Food & Beverage', value: 'Food & Beverage', icon: Utensils },
  { label: 'Travel & Hospitality', value: 'Travel & Hospitality', icon: Plane },
  { label: 'Real Estate', value: 'Real Estate', icon: Home },
  { label: 'Other', value: 'Other', icon: Briefcase },
];

const LANGUAGES = [
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Kannada',
  'Bengali',
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Malayalam',
];

interface MonitoringSourceOption {
  id: string;
  label: string;
  status: 'Active' | 'Configured' | 'Planned';
  defaultChecked: boolean;
}

const MONITORING_SOURCES: MonitoringSourceOption[] = [
  { id: 'news', label: 'News & Online Media Feeds', status: 'Active', defaultChecked: true },
  { id: 'reddit', label: 'Reddit & Community Discussions', status: 'Active', defaultChecked: true },
  { id: 'manual', label: 'Manual & CSV Imports', status: 'Active', defaultChecked: true },
  { id: 'social', label: 'Social API Connectors (X / Instagram)', status: 'Planned', defaultChecked: false },
];

const DEFAULT_SOURCE_IDS = MONITORING_SOURCES.filter((s) => s.defaultChecked).map((s) => s.id);

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const formatWebsiteDisplay = (url?: string) => {
  if (!url) return '';
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
};

const normalizeWebsiteHref = (url?: string) => {
  if (!url) return '';
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
};

const isValidOptionalUrl = (raw: string) => {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch {
    return false;
  }
};

const getHealthBadgeVariant = (score: number | null): 'positive' | 'neutral' | 'negative' | 'muted' => {
  if (score === null) return 'muted';
  if (score >= 70) return 'positive';
  if (score >= 45) return 'neutral';
  return 'negative';
};

const getIndustryIcon = (industry?: string) => {
  const match = INDUSTRIES.find((i) => i.value === industry);
  return match ? match.icon : Building2;
};

const readStoredSources = (brandId: string): string[] => {
  try {
    const raw = localStorage.getItem(`brand-sources:${brandId}`);
    if (!raw) return DEFAULT_SOURCE_IDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_SOURCE_IDS;
  } catch {
    return DEFAULT_SOURCE_IDS;
  }
};

const Brands: React.FC<BrandsProps> = ({ setActiveTab }) => {
  const shouldReduceMotion = useReducedMotion();
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast();
  const logoFileRef = useRef<HTMLInputElement>(null);

  const [brands, setBrands] = useState<Brand[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [brandStats, setBrandStats] = useState<Record<string, BrandLiveStats>>({});
  const [providers, setProviders] = useState<ProviderCapability[]>([]);
  const [showProvidersPanel, setShowProvidersPanel] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [industryFilter, setIndustryFilter] = useState<string>('ALL');
  const [syncingBrandId, setSyncingBrandId] = useState<string | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [successMode, setSuccessMode] = useState<'created' | 'updated' | null>(null);

  // Primary fields
  const [name, setName] = useState<string>('');
  const [industry, setIndustry] = useState<string>('');
  const [website, setWebsite] = useState<string>('');
  const [placeId, setPlaceId] = useState<string>('');
  const [placeName, setPlaceName] = useState<string>('');
  const [formattedAddress, setFormattedAddress] = useState<string>('');
  const [placeUrl, setPlaceUrl] = useState<string>('');
  const [placeLocation, setPlaceLocation] = useState<{ lat: number | null; lng: number | null }>({
    lat: null,
    lng: null,
  });

  // Optional Advanced Settings fields
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [selectedCityName, setSelectedCityName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [keywordsInput, setKeywordsInput] = useState<string>('');
  const [hashtagsInput, setHashtagsInput] = useState<string>('');
  const [competitorsInput, setCompetitorsInput] = useState<string>('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('English');
  const [secondaryLanguages, setSecondaryLanguages] = useState<string>('');
  const [selectedSources, setSelectedSources] = useState<string[]>(DEFAULT_SOURCE_IDS);
  const [autoMonitoring, setAutoMonitoring] = useState<boolean>(true);

  // Archive confirmation dialog state
  const [archivingBrand, setArchivingBrand] = useState<Brand | null>(null);
  const [archivingBusy, setArchivingBusy] = useState<boolean>(false);

  const loadBrandStats = useCallback(async (brandList: Brand[]) => {
    if (brandList.length === 0) {
      setBrandStats({});
      return;
    }

    const entries = await Promise.all(
      brandList.map(async (b) => {
        const [metricsRes, healthRes] = await Promise.allSettled([
          api.get(`/mentions/brand/${b._id}/metrics`),
          api.get(`/analytics/health-score?brandId=${b._id}`),
        ]);

        const totalMentions =
          metricsRes.status === 'fulfilled' && metricsRes.value.data?.success
            ? Number(metricsRes.value.data.data?.totalMentions) || 0
            : null;

        const rawHealthScore =
          healthRes.status === 'fulfilled' && healthRes.value.data?.success
            ? Number(healthRes.value.data.data?.healthScore ?? healthRes.value.data.data?.score)
            : metricsRes.status === 'fulfilled' && metricsRes.value.data?.success
            ? Number(metricsRes.value.data.data?.brandHealthScore)
            : NaN;

        const healthScore =
          totalMentions !== null && totalMentions > 0 && Number.isFinite(rawHealthScore)
            ? Math.round(rawHealthScore)
            : null;

        const statusLabel =
          healthRes.status === 'fulfilled' && healthRes.value.data?.success
            ? healthRes.value.data.data?.status
            : undefined;

        return [b._id, { totalMentions, healthScore, statusLabel }] as const;
      })
    );

    setBrandStats(Object.fromEntries(entries));
  }, []);

  const fetchBrands = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.get('/brands');
      if (res.data?.success) {
        const list: Brand[] = res.data.data || [];
        setBrands(list);
        loadBrandStats(list);
      }
    } catch (err) {
      console.error('Failed to load brands:', err);
      setErrorMsg('Unable to load brand workspaces right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [loadBrandStats]);

  const fetchCities = useCallback(async () => {
    try {
      const res = await api.get('/mentions/cities');
      if (res.data?.success) {
        setCities(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load cities:', err);
    }
  }, []);

  useEffect(() => {
    fetchBrands();
    fetchCities();
    api
      .get('/brands/providers/status')
      .then((res) => {
        if (res.data?.success) setProviders(res.data.data || []);
      })
      .catch(() => {});
  }, [fetchBrands, fetchCities]);

  // Poll syncing brands so onboarding job completion updates stats cleanly
  useEffect(() => {
    const syncingBrands = brands.filter((b) => b.monitoringStatus === 'syncing');
    if (syncingBrands.length === 0) return undefined;

    const timer = window.setInterval(async () => {
      try {
        const res = await api.get('/brands');
        if (res.data?.success) {
          const list: Brand[] = res.data.data || [];
          setBrands(list);
          loadBrandStats(list);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 4500);
    return () => window.clearInterval(timer);
  }, [brands, loadBrandStats]);

  const citySelectOptions = useMemo(() => {
    const base = cities.map((c) => ({
      value: c.city,
      label: c.city,
      description: `${c.state}, ${c.region}`,
    }));
    if (selectedCityName && !base.some((o) => o.value === selectedCityName)) {
      base.unshift({
        value: selectedCityName,
        label: selectedCityName,
        description: 'Custom location',
      });
    }
    return base;
  }, [cities, selectedCityName]);

  const resetForm = () => {
    setEditingBrand(null);
    setName('');
    setIndustry('');
    setWebsite('');
    setPlaceId('');
    setPlaceName('');
    setFormattedAddress('');
    setPlaceUrl('');
    setPlaceLocation({ lat: null, lng: null });
    setLogoUrl('');
    setSelectedCityName('');
    setDescription('');
    setKeywordsInput('');
    setHashtagsInput('');
    setCompetitorsInput('');
    setSelectedLanguage('English');
    setSecondaryLanguages('');
    setSelectedSources(DEFAULT_SOURCE_IDS);
    setAutoMonitoring(true);
    setShowAdvanced(false);
    setFormError('');
    setSuccessMode(null);
  };

  const openCreateModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (brand: Brand) => {
    setEditingBrand(brand);
    setName(brand.name);
    setIndustry(brand.industry || '');
    setWebsite(brand.website || '');
    setPlaceId(brand.placeId || '');
    setPlaceName(brand.placeName || '');
    setFormattedAddress(brand.formattedAddress || '');
    setPlaceUrl(brand.placeUrl || '');
    setPlaceLocation(brand.placeLocation || { lat: null, lng: null });
    setLogoUrl(localStorage.getItem(`brand-logo:${brand._id}`) || '');
    setSelectedCityName(brand.city || '');
    setDescription(brand.description || '');

    const rawKeywords = brand.keywords || [];
    const hashtags = rawKeywords.filter((k) => k.startsWith('#'));
    const plainKeywords = rawKeywords.filter((k) => !k.startsWith('#'));

    setKeywordsInput(plainKeywords.join(', '));
    setHashtagsInput(hashtags.join(', '));
    setCompetitorsInput(localStorage.getItem(`brand-competitors:${brand._id}`) || '');
    setSelectedLanguage(brand.language || 'English');
    setSecondaryLanguages(localStorage.getItem(`brand-languages:${brand._id}`) || '');
    setSelectedSources(readStoredSources(brand._id));
    setAutoMonitoring(localStorage.getItem(`brand-automate:${brand._id}`) !== 'false');
    setShowAdvanced(false);
    setFormError('');
    setSuccessMode(null);
    setModalOpen(true);
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      setFormError('Logo must be a PNG, JPG, WEBP, or SVG file.');
      return;
    }
    if (file.size > 512 * 1024) {
      setFormError('Logo image must be under 512 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
        setFormError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleSource = (sourceId: string) => {
    setSelectedSources((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId]
    );
  };

  const persistLocalBrandPreferences = (brandId: string) => {
    localStorage.setItem(`brand-competitors:${brandId}`, competitorsInput.trim());
    localStorage.setItem(`brand-automate:${brandId}`, String(autoMonitoring));
    localStorage.setItem(`brand-sources:${brandId}`, JSON.stringify(selectedSources));
    if (secondaryLanguages.trim()) {
      localStorage.setItem(`brand-languages:${brandId}`, secondaryLanguages.trim());
    } else {
      localStorage.removeItem(`brand-languages:${brandId}`);
    }
    if (logoUrl.trim()) {
      localStorage.setItem(`brand-logo:${brandId}`, logoUrl.trim());
    } else {
      localStorage.removeItem(`brand-logo:${brandId}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter a brand name.');
      return;
    }
    if (!isValidOptionalUrl(website)) {
      setFormError('Please enter a valid website URL (for example, https://yourbrand.com).');
      return;
    }

    const baseKeywords = keywordsInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const parsedHashtags = hashtagsInput
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean)
      .map((h) => (h.startsWith('#') ? h : `#${h}`));

    const mergedKeywords = Array.from(
      new Set([
        ...(baseKeywords.length > 0 ? baseKeywords : [trimmedName]),
        ...parsedHashtags,
      ])
    );

    const effectiveCity = selectedCityName.trim();
    const matchedCity = effectiveCity
      ? cities.find((c) => c.city.toLowerCase() === effectiveCity.toLowerCase()) || {
          city: effectiveCity,
          state: '',
          region: '',
        }
      : undefined;

    const payload: Record<string, unknown> = {
      name: trimmedName,
      keywords: mergedKeywords,
      language: selectedLanguage || 'English',
      placeId: placeId.trim(),
      placeName: placeName.trim(),
      formattedAddress: formattedAddress.trim(),
      placeUrl: placeUrl.trim(),
      placeLocation,
      businessScope: placeId ? 'local_business' : 'unspecified',
    };

    if (industry.trim()) payload.industry = industry.trim();
    if (website.trim()) payload.website = normalizeWebsiteHref(website.trim());
    if (description.trim()) payload.description = description.trim();
    if (matchedCity) {
      payload.city = matchedCity.city;
      if (matchedCity.state) payload.state = matchedCity.state;
      if (matchedCity.region) payload.region = matchedCity.region;
    }

    setSubmitting(true);
    try {
      if (editingBrand) {
        const res = await api.put(`/brands/${editingBrand._id}`, payload);
        if (res.data?.success) {
          persistLocalBrandPreferences(editingBrand._id);
          window.dispatchEvent(new CustomEvent('refetch-notifications'));
          window.dispatchEvent(new CustomEvent('brands-updated'));
          setSuccessMode('updated');
          toastSuccess(`Updated ${trimmedName}`, 'Brand workspace preferences saved.');
          await fetchBrands();
          setTimeout(() => {
            setModalOpen(false);
            resetForm();
          }, 700);
        }
      } else {
        const res = await api.post('/brands', payload);
        if (res.data?.success) {
          const createdId = res.data.data?._id;
          if (createdId) {
            persistLocalBrandPreferences(createdId);
            localStorage.setItem('active-brand-id', createdId);
            window.dispatchEvent(new CustomEvent('brand-changed', { detail: createdId }));
          }
          window.dispatchEvent(new CustomEvent('refetch-notifications'));
          window.dispatchEvent(new CustomEvent('brands-updated'));
          setSuccessMode('created');
          toastSuccess(`Added ${trimmedName}`, 'Your brand workspace is ready for monitoring.');
          await fetchBrands();
          setTimeout(() => {
            setModalOpen(false);
            resetForm();
          }, 750);
        }
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setFormError(
        apiErr?.response?.data?.message ||
          'Unable to save brand workspace right now. Please check your inputs and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBrand = (brandId: string, targetTab: 'dashboard' | 'mentions') => {
    localStorage.setItem('active-brand-id', brandId);
    window.dispatchEvent(new CustomEvent('brand-changed', { detail: brandId }));
    if (setActiveTab) {
      setActiveTab(targetTab);
    }
  };

  const handleSyncBrand = async (brand: Brand) => {
    setSyncingBrandId(brand._id);
    try {
      const res = await api.post(`/brands/${brand._id}/monitor`, { dateRange: '7d' });
      const job = res.data?.data?.job;
      const syncSummary = res.data?.data?.syncSummary;
      if (res.data?.success) {
        const fetched = Number(syncSummary?.newlyFetched ?? job?.recordsSaved ?? 0);
        toastSuccess(
          `Synced ${brand.name}`,
          fetched > 0
            ? `${fetched} new ${fetched === 1 ? 'record' : 'records'} collected from configured sources.`
            : 'Monitoring run completed (no duplicate or new unread records).'
        );
        await fetchBrands();
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
      } else {
        toastInfo('Monitoring complete', res.data?.message || 'No new records detected.');
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Sync unavailable',
        apiErr?.response?.data?.message || 'Could not run monitoring job right now.'
      );
    } finally {
      setSyncingBrandId(null);
    }
  };

  const handleToggleAutoMonitor = (brand: Brand, currentState: boolean) => {
    const next = !currentState;
    localStorage.setItem(`brand-automate:${brand._id}`, String(next));
    // Trigger lightweight re-render by cloning array
    setBrands((prev) => [...prev]);
    toastInfo(
      next ? `Monitoring active for ${brand.name}` : `Monitoring paused for ${brand.name}`,
      next ? 'Automated checks are enabled in this workspace.' : 'Automated checks are paused.'
    );
  };

  const handleConfirmArchive = async () => {
    if (!archivingBrand) return;
    setArchivingBusy(true);
    try {
      const removedName = archivingBrand.name;
      const res = await api.delete(`/brands/${archivingBrand._id}`);
      if (res.data?.success) {
        if (localStorage.getItem('active-brand-id') === archivingBrand._id) {
          localStorage.removeItem('active-brand-id');
        }
        localStorage.removeItem(`brand-logo:${archivingBrand._id}`);
        localStorage.removeItem(`brand-sources:${archivingBrand._id}`);
        localStorage.removeItem(`brand-languages:${archivingBrand._id}`);
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
        window.dispatchEvent(new CustomEvent('brands-updated'));
        setArchivingBrand(null);
        toastSuccess(`Archived ${removedName}`, 'Brand workspace removed from active monitoring.');
        await fetchBrands();
      }
    } catch (err) {
      console.error('Failed to archive brand:', err);
      toastError('Archive failed', 'Could not archive the brand workspace. Please try again.');
    } finally {
      setArchivingBusy(false);
    }
  };

  const availableIndustries = useMemo(() => {
    const set = new Set<string>();
    brands.forEach((b) => {
      if (b.industry) set.add(b.industry);
    });
    return ['ALL', ...Array.from(set)];
  }, [brands]);

  const filteredBrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return brands.filter((b) => {
      const matchesIndustry = industryFilter === 'ALL' || (b.industry || 'General') === industryFilter;
      if (!matchesIndustry) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.industry || '').toLowerCase().includes(q) ||
        (b.city || '').toLowerCase().includes(q) ||
        (b.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [brands, industryFilter, searchQuery]);

  const formFilledCount =
    [logoUrl, selectedCityName, description, keywordsInput, hashtagsInput, competitorsInput, secondaryLanguages].filter(
      (v) => v.trim().length > 0
    ).length + (selectedLanguage !== 'English' ? 1 : 0);

  return (
    <div className="space-y-6 text-[#111827]">
      <PageHeader
        title="My Brands"
        description="Create workspaces in seconds, monitor mentions, and track real reputation metrics per brand."
        badge={
          <Badge variant="purple" dot>
            {brands.length} {brands.length === 1 ? 'Workspace' : 'Workspaces'}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {providers.length > 0 && (
              <Button
                variant="secondary"
                size="md"
                leftIcon={<Radio className="h-4 w-4 text-[#635BFF]" />}
                onClick={() => setShowProvidersPanel((p) => !p)}
              >
                Sources ({providers.filter((p) => p.status === 'connected').length} Connected)
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={openCreateModal}
            >
              Add Brand
            </Button>
          </div>
        }
      />

      {showProvidersPanel && providers.length > 0 && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <div>
              <h3 className="font-display text-sm font-bold text-[#111827]">
                Supported Monitoring Providers
              </h3>
              <p className="text-xs text-[#64748B]">
                Live server capability checks. Unconfigured channels are shown transparently and never simulated.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {providers.map((prov) => (
              <div
                key={prov.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-3 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#111827] truncate">{prov.name}</span>
                  <Badge
                    variant={
                      prov.status === 'connected'
                        ? 'positive'
                        : prov.status === 'restricted' || prov.status === 'authorization_required'
                        ? 'neutral'
                        : 'muted'
                    }
                    size="sm"
                    className="shrink-0"
                  >
                    {prov.label}
                  </Badge>
                </div>
                <p className="text-[11px] text-[#64748B] leading-relaxed">{prov.description}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-[#FFE4E6] bg-[#FFE4E6]/60 px-4 py-3 text-xs font-semibold text-[#E11D48] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search & Category Filter Strip */}
      {brands.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by brand, category, keyword, or city..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#111827] placeholder-[#94A3B8] outline-none transition-all focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/15"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {availableIndustries.map((ind) => {
              const active = industryFilter === ind;
              return (
                <button
                  key={ind}
                  type="button"
                  onClick={() => setIndustryFilter(ind)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#635BFF] text-white border-[#635BFF] shadow-sm'
                      : 'bg-white text-[#64748B] border-[#E2E8F0] hover:border-[#C7D2FE] hover:text-[#111827]'
                  }`}
                >
                  {ind === 'ALL' ? 'All Categories' : ind}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Brand Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : brands.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-7 w-7" />}
          title="No brands yet"
          description="Create your first brand workspace to start tracking public conversations, sentiment shifts, and AI insights."
          action={
            <Button variant="primary" size="md" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
              Add Your First Brand
            </Button>
          }
          secondaryAction={
            <span className="text-xs text-[#64748B] font-medium">
              Takes under 15 seconds — only a brand name is required
            </span>
          }
        />
      ) : filteredBrands.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching brands"
          description={`No brands matched "${searchQuery || industryFilter}". Try clearing your filters.`}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setIndustryFilter('ALL');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredBrands.map((brand, idx) => {
            const stats = brandStats[brand._id];
            const totalMentions = stats?.totalMentions;
            const healthScore = stats?.healthScore ?? null;
            const IndustryIcon = getIndustryIcon(brand.industry);
            const isAutoEnabled = localStorage.getItem(`brand-automate:${brand._id}`) !== 'false';
            const customLogo = localStorage.getItem(`brand-logo:${brand._id}`);
            const isActiveBrand = localStorage.getItem('active-brand-id') === brand._id;
            const isSyncing = syncingBrandId === brand._id;
            const trackedSources = readStoredSources(brand._id);

            return (
              <motion.div
                key={brand._id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: shouldReduceMotion ? 0 : Math.min(idx * 0.05, 0.25),
                  ease: EASE_OUT_EXPO,
                }}
              >
                <Card
                  hoverable
                  padding="md"
                  className={`flex flex-col justify-between h-full transition-colors ${
                    isActiveBrand ? 'border-[#635BFF]/45 ring-1 ring-[#635BFF]/10' : ''
                  }`}
                >
                  <div>
                    {/* Top Row: Monogram / Logo + Name + Monitoring Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#EDE9FE] to-[#DBEAFE] border border-[#635BFF]/15 text-[#635BFF] flex items-center justify-center font-extrabold text-sm shrink-0 overflow-hidden shadow-xs">
                          {customLogo ? (
                            <img
                              src={customLogo}
                              alt={`${brand.name} logo`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(brand.name)
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-display text-base font-bold text-[#111827] truncate">
                              {brand.name}
                            </h3>
                            {isActiveBrand && (
                              <Tooltip content="Currently selected workspace">
                                <span className="h-2 w-2 rounded-full bg-[#635BFF] shrink-0" />
                              </Tooltip>
                            )}
                          </div>
                          {brand.website ? (
                            <a
                              href={normalizeWebsiteHref(brand.website)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#635BFF] transition-colors truncate max-w-[190px] mt-0.5"
                            >
                              <Globe className="h-3 w-3 shrink-0" />
                              <span className="truncate">{formatWebsiteDisplay(brand.website)}</span>
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{brand.city || 'Workspace ready'}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAutoMonitor(brand, isAutoEnabled)}
                          className="cursor-pointer focus:outline-none"
                          title={isAutoEnabled ? 'Pause automated monitoring' : 'Resume automated monitoring'}
                        >
                          <Badge
                            variant={
                              brand.monitoringStatus === 'syncing'
                                ? 'purple'
                                : brand.monitoringStatus === 'failed'
                                ? 'negative'
                                : isAutoEnabled
                                ? 'positive'
                                : 'muted'
                            }
                            dot
                          >
                            {brand.monitoringStatus === 'syncing'
                              ? 'Sync In Progress'
                              : brand.monitoringStatus === 'failed'
                              ? 'Sync Error'
                              : isAutoEnabled
                              ? 'Monitoring'
                              : 'Paused'}
                          </Badge>
                        </button>
                        {brand.lastSyncedAt && (
                          <span className="text-[10px] text-[#64748B]">
                            Synced {new Date(brand.lastSyncedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Category, Location & Sources Tags */}
                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
                      {brand.industry && (
                        <Badge variant="indigo" size="sm">
                          <IndustryIcon className="h-3 w-3 text-[#635BFF]" />
                          {brand.industry}
                        </Badge>
                      )}
                      {brand.placeId && (
                        <Badge variant="positive" size="sm">
                          <MapPin className="h-3 w-3" />
                          Places Linked
                        </Badge>
                      )}
                      {brand.city && (
                        <Badge variant="muted" size="sm">
                          <MapPin className="h-3 w-3" />
                          {brand.city}
                        </Badge>
                      )}
                      {brand.language && (
                        <Badge variant="muted" size="sm">
                          <Languages className="h-3 w-3" />
                          {brand.language}
                        </Badge>
                      )}
                    </div>

                    {/* Live Metrics Strip */}
                    <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] p-3">
                      <div>
                        <p className="text-[11px] font-medium text-[#64748B] flex items-center gap-1">
                          <MessageSquare className="h-3 w-3 text-[#635BFF]" />
                          Mentions
                        </p>
                        <p className="mt-0.5 font-display text-lg font-bold text-[#111827] tabular-nums">
                          {totalMentions === undefined
                            ? '...'
                            : totalMentions === null
                            ? '—'
                            : totalMentions.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#64748B] flex items-center gap-1">
                          <Activity className="h-3 w-3 text-[#0D9488]" />
                          Reputation Score
                        </p>
                        <div className="mt-1 flex items-center gap-1.5">
                          {healthScore !== null ? (
                            <Badge variant={getHealthBadgeVariant(healthScore)} size="sm">
                              {healthScore}/100
                            </Badge>
                          ) : (
                            <span className="text-xs font-medium text-[#64748B]">No data yet</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Keywords & Monitoring Source Count */}
                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                      <div className="flex items-center gap-1.5 overflow-hidden">
                        {(brand.keywords || []).slice(0, 2).map((kw) => (
                          <span
                            key={kw}
                            className="inline-flex items-center gap-0.5 rounded-md bg-white border border-[#E2E8F0] px-2 py-0.5 font-medium text-[#111827] truncate max-w-[110px]"
                          >
                            {kw.startsWith('#') ? '' : '#'}
                            {kw}
                          </span>
                        ))}
                        {(brand.keywords || []).length > 2 && (
                          <span className="font-semibold text-[#64748B]">
                            +{brand.keywords.length - 2}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-medium flex items-center gap-1">
                        <Radio className="h-3 w-3 text-[#635BFF]" />
                        {trackedSources.length} {trackedSources.length === 1 ? 'source' : 'sources'}
                      </span>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="mt-4 pt-3.5 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="primary"
                        size="xs"
                        rightIcon={<ArrowUpRight className="h-3 w-3" />}
                        onClick={() => handleOpenBrand(brand._id, 'dashboard')}
                      >
                        View
                      </Button>
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => handleOpenBrand(brand._id, 'mentions')}
                      >
                        Mentions
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      <Tooltip content="Sync live mentions now">
                        <button
                          type="button"
                          onClick={() => handleSyncBrand(brand)}
                          disabled={isSyncing}
                          aria-label={`Sync mentions for ${brand.name}`}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#635BFF] hover:bg-[#EDE9FE] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-[#635BFF]' : ''}`} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Edit brand settings">
                        <button
                          type="button"
                          onClick={() => openEditModal(brand)}
                          aria-label={`Edit ${brand.name}`}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#635BFF] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip content="Archive brand">
                        <button
                          type="button"
                          onClick={() => setArchivingBrand(brand)}
                          aria-label={`Archive ${brand.name}`}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#E11D48] hover:bg-[#FFE4E6] transition-colors cursor-pointer"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Compact Create / Edit Brand Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!submitting) {
            setModalOpen(false);
            resetForm();
          }
        }}
        title={editingBrand ? `Edit ${editingBrand.name}` : 'Add a brand'}
        subtitle={
          editingBrand
            ? 'Update your brand details and optional monitoring preferences.'
            : 'Start with just a brand name — customize keywords, location, and sources anytime.'
        }
        icon={<Sparkles className="h-4.5 w-4.5" />}
        size="lg"
      >
        <AnimatePresence mode="wait">
          {successMode ? (
            <motion.div
              key="brand-success"
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={SPRING_SNAPPY}
              className="py-10 text-center space-y-3"
            >
              <div className="h-14 w-14 rounded-2xl bg-[#CCFBF1] border border-[#0D9488]/20 text-[#0D9488] flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h4 className="font-display text-lg font-bold text-[#111827]">
                {successMode === 'created' ? 'Brand workspace created' : 'Brand workspace updated'}
              </h4>
              <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                {successMode === 'created'
                  ? `${name.trim()} is active and ready to collect conversations.`
                  : 'Your changes have been saved.'}
              </p>
            </motion.div>
          ) : (
            <motion.form
              key="brand-form"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {formError && (
                <div className="rounded-xl border border-[#FFE4E6] bg-[#FFE4E6]/60 px-3.5 py-2.5 text-xs font-semibold text-[#E11D48] flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Primary Compact Fields */}
              <div className="space-y-3.5">
                <Input
                  id="brand-name-input"
                  label="Brand Name *"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g. Acme Cloud or PulsePay"
                  required
                  autoFocus
                  leftIcon={<Building2 className="h-4 w-4" />}
                  hint="Required. We'll track this name automatically if you skip custom keywords."
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Select
                    id="brand-category-select"
                    label="Business Category (Optional)"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    hint="Helps tailor AI context."
                  >
                    <option value="">Skip / Unspecified</option>
                    {INDUSTRIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>

                  <Input
                    id="brand-website-input"
                    label="Website URL (Optional)"
                    type="text"
                    value={website}
                    onChange={(e) => {
                      setWebsite(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="e.g. https://acmecloud.io"
                    leftIcon={<Globe className="h-4 w-4" />}
                    hint="Used to probe official newsroom feeds."
                  />
                </div>

                <Input
                  id="brand-location-input"
                  label="Location / City (Optional)"
                  type="text"
                  value={selectedCityName}
                  onChange={(e) => setSelectedCityName(e.target.value)}
                  placeholder="e.g. Mumbai, Bengaluru, or leave blank for global"
                  leftIcon={<MapPin className="h-4 w-4" />}
                />

                <PlaceLookupBox
                  brandName={name}
                  locationHint={selectedCityName}
                  selectedPlaceId={placeId}
                  selectedPlaceName={placeName}
                  selectedAddress={formattedAddress}
                  onSelectPlace={(cand: PlaceCandidate | null) => {
                    if (!cand) {
                      setPlaceId('');
                      setPlaceName('');
                      setFormattedAddress('');
                      setPlaceUrl('');
                      setPlaceLocation({ lat: null, lng: null });
                    } else {
                      setPlaceId(cand.placeId);
                      setPlaceName(cand.name);
                      setFormattedAddress(cand.formattedAddress);
                      setPlaceUrl(cand.googleMapsUri);
                      setPlaceLocation(cand.location || { lat: null, lng: null });
                      if (!website.trim() && cand.websiteUri) {
                        setWebsite(cand.websiteUri);
                      }
                    }
                  }}
                />
              </div>

              {/* Collapsible Optional Advanced Settings */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F7F8FC] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((prev) => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#EDE9FE]/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 text-[#635BFF]" />
                    <div>
                      <span className="text-xs font-bold text-[#111827] block">
                        Advanced Settings
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        Optional logo, location, description, keywords, competitors, languages &amp; sources
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {formFilledCount > 0 && (
                      <Badge variant="purple" size="sm">
                        {formFilledCount} customized
                      </Badge>
                    )}
                    <ChevronDown
                      className={`h-4 w-4 text-[#64748B] transition-transform duration-200 ${
                        showAdvanced ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {showAdvanced && (
                    <motion.div
                      initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-3 border-t border-[#E2E8F0] space-y-4 bg-white">
                        {/* Brand Logo */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
                            <ImageIcon className="h-3.5 w-3.5 text-[#635BFF]" />
                            Brand Logo (Optional)
                          </label>
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="h-11 w-11 rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] flex items-center justify-center overflow-hidden shrink-0 text-xs font-bold text-[#635BFF]">
                              {logoUrl ? (
                                <img src={logoUrl} alt="Brand logo preview" className="h-full w-full object-cover" />
                              ) : (
                                getInitials(name || 'BP')
                              )}
                            </div>
                            <div className="flex-1 flex flex-wrap items-center gap-2">
                              <input
                                type="url"
                                value={logoUrl.startsWith('data:') ? '' : logoUrl}
                                onChange={(e) => setLogoUrl(e.target.value)}
                                placeholder="Paste image URL or upload a square logo..."
                                className="flex-1 min-w-[180px] h-9 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#111827] placeholder-[#94A3B8] outline-none focus:border-[#635BFF] focus:ring-2 focus:ring-[#635BFF]/15"
                              />
                              <input
                                ref={logoFileRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                onChange={handleLogoFileUpload}
                                className="hidden"
                              />
                              <Button
                                type="button"
                                variant="secondary"
                                size="xs"
                                onClick={() => logoFileRef.current?.click()}
                              >
                                Upload
                              </Button>
                              {logoUrl && (
                                <button
                                  type="button"
                                  onClick={() => setLogoUrl('')}
                                  aria-label="Remove logo"
                                  className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#E11D48] hover:border-[#FFE4E6] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Location & Primary Language */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <SearchableSelect
                            label="Location (Optional)"
                            placeholder="Select city or leave flexible"
                            searchPlaceholder="Search city or region..."
                            value={selectedCityName}
                            onChange={setSelectedCityName}
                            options={citySelectOptions}
                            clearable
                          />

                          <Select
                            label="Primary Language"
                            value={selectedLanguage}
                            onChange={(e) => setSelectedLanguage(e.target.value)}
                          >
                            {LANGUAGES.map((lang) => (
                              <option key={lang} value={lang}>
                                {lang}
                              </option>
                            ))}
                          </Select>
                        </div>

                        {/* Secondary Languages */}
                        <Input
                          label="Additional Focus Languages (Optional)"
                          value={secondaryLanguages}
                          onChange={(e) => setSecondaryLanguages(e.target.value)}
                          placeholder="e.g. Hindi, Tamil, Spanish"
                          leftIcon={<Languages className="h-4 w-4" />}
                          hint="Stored as regional monitoring notes in your workspace."
                        />

                        {/* Description */}
                        <Textarea
                          label="Description (Optional)"
                          rows={2}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Briefly describe what your brand builds or who you serve so AI insights stay accurate..."
                        />

                        {/* Keywords & Hashtags */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <Input
                            label="Tracking Keywords"
                            value={keywordsInput}
                            onChange={(e) => setKeywordsInput(e.target.value)}
                            placeholder="e.g. Acme Cloud, Acme AI"
                            leftIcon={<Tag className="h-4 w-4" />}
                            hint="Comma-separated. Defaults to brand name if left blank."
                          />

                          <Input
                            label="Hashtags"
                            value={hashtagsInput}
                            onChange={(e) => setHashtagsInput(e.target.value)}
                            placeholder="e.g. #AcmeLaunch, #AcmeSupport"
                            leftIcon={<Hash className="h-4 w-4" />}
                          />
                        </div>

                        {/* Competitors */}
                        <Input
                          label="Competitors to Watch (Optional)"
                          value={competitorsInput}
                          onChange={(e) => setCompetitorsInput(e.target.value)}
                          placeholder="e.g. CompetitorOne, CompetitorTwo"
                          leftIcon={<Users className="h-4 w-4" />}
                        />

                        {/* Monitoring Sources */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
                            <Radio className="h-3.5 w-3.5 text-[#635BFF]" />
                            Monitoring Sources
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {MONITORING_SOURCES.map((source) => {
                              const checked = selectedSources.includes(source.id);
                              const isPlanned = source.status === 'Planned';
                              return (
                                <label
                                  key={source.id}
                                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer ${
                                    checked
                                      ? 'border-[#635BFF]/40 bg-[#EDE9FE]/35 text-[#111827]'
                                      : 'border-[#E2E8F0] bg-[#F7F8FC] text-[#64748B]'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleSource(source.id)}
                                      className="h-3.5 w-3.5 rounded border-[#E2E8F0] text-[#635BFF] focus:ring-[#635BFF]"
                                    />
                                    <span className="font-medium truncate">{source.label}</span>
                                  </span>
                                  <Badge variant={isPlanned ? 'muted' : 'positive'} size="sm">
                                    {source.status}
                                  </Badge>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        {/* Automated Monitoring Toggle */}
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] px-3.5 py-2.5">
                          <div>
                            <p className="text-xs font-bold text-[#111827]">Automated Monitoring</p>
                            <p className="text-[11px] text-[#64748B]">
                              Continuously surface new conversations and risk alerts for this workspace
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={autoMonitoring}
                            onClick={() => setAutoMonitoring((prev) => !prev)}
                            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                              autoMonitoring ? 'bg-[#635BFF]' : 'bg-[#CBD5E1]'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
                                autoMonitoring ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setModalOpen(false);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" loading={submitting}>
                  {editingBrand ? 'Save Changes' : 'Create Brand'}
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </Modal>

      {/* Archive Brand Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(archivingBrand)}
        onClose={() => !archivingBusy && setArchivingBrand(null)}
        onConfirm={handleConfirmArchive}
        variant="danger"
        loading={archivingBusy}
        title={`Archive ${archivingBrand?.name || 'Brand'}?`}
        description="This removes the brand workspace and stops active tracking. Mention records linked to this brand will no longer appear in your workspace."
        confirmLabel="Archive Brand"
        cancelLabel="Keep Brand"
      />
    </div>
  );
};

export default Brands;
