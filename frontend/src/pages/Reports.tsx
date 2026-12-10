import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import api from '../services/api';
import {
  FileText,
  Download,
  Trash2,
  Plus,
  Building2,
  Upload,
  Sparkles,
  Eye,
  RefreshCw,
  Calendar,
  SlidersHorizontal,
  Target,
  MapPin,
  ChevronDown,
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
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  Tooltip,
  useToast,
} from '../components/ui';
import { EASE_OUT_EXPO } from '../lib/motion';

interface Brand {
  _id: string;
  name: string;
}

interface ManualReport {
  _id: string;
  name: string;
  summary: string;
  fileUrl: string;
  status: string;
  createdAt: string;
}

interface ExecutiveReport {
  _id: string;
  name: string;
  status: string;
  filters: {
    startDate?: string;
    endDate?: string;
    language?: string;
    sentiment?: string;
    priority?: string;
    source?: string;
    country?: string;
    state?: string;
    city?: string;
  };
  stats: {
    totalMentions: number;
    brandHealthScore: number;
    sentimentDistribution: { positive: number; neutral: number; negative: number };
    threatDistribution: { critical: number; high: number; medium: number; low: number };
  };
  aiSummary: {
    brandHealthSummary: string;
    sentimentOverview: string;
    threatSummary: string;
    reputationRisk: string;
    topPositiveTopics: string[];
    topNegativeTopics: string[];
    mostActiveLocations: string[];
    languageDistributionText: string;
    sourceDistributionText: string;
    recommendations: Array<{
      title: string;
      description: string;
      priority: 'high' | 'medium' | 'low';
      reason: string;
      suggestedAction: string;
    }>;
  };
  createdAt: string;
}

const getScoreVariant = (score: number): 'positive' | 'neutral' | 'negative' => {
  if (score >= 70) return 'positive';
  if (score >= 45) return 'neutral';
  return 'negative';
};

const Reports: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'executive' | 'manual'>('executive');

  // Manual Upload Reports
  const [manualReports, setManualReports] = useState<ManualReport[]>([]);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualSummary, setManualSummary] = useState('');
  const [manualFile, setManualFile] = useState<File | null>(null);
  const [submittingManual, setSubmittingManual] = useState(false);

  // Executive AI Reports
  const [execReports, setExecReports] = useState<ExecutiveReport[]>([]);
  const [showExecModal, setShowExecModal] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [execReportName, setExecReportName] = useState('');
  const [timeRange, setTimeRange] = useState<'today' | '7days' | '30days' | 'custom'>('7days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterLanguage, setFilterLanguage] = useState('');
  const [filterSentiment, setFilterSentiment] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterState, setFilterState] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [generatingExec, setGeneratingExec] = useState(false);

  const [selectedReport, setSelectedReport] = useState<ExecutiveReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    type: 'executive' | 'manual';
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data.success && res.data.data.length > 0) {
          const list: Brand[] = res.data.data;
          setBrands(list);
          const savedBrandId = localStorage.getItem('active-brand-id');
          const match = list.find((b) => b._id === savedBrandId);
          setSelectedBrandId(match ? match._id : list[0]._id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to load brands:', err);
        setLoading(false);
      }
    };
    fetchBrands();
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

  const fetchReportsData = useCallback(async () => {
    if (!selectedBrandId) return;
    setLoading(true);
    try {
      const [execRes, manualRes] = await Promise.allSettled([
        api.get(`/executive-reports/brand/${selectedBrandId}`),
        api.get(`/reports/brand/${selectedBrandId}`),
      ]);

      if (execRes.status === 'fulfilled' && execRes.value.data?.success) {
        setExecReports(execRes.value.data.data || []);
      }
      if (manualRes.status === 'fulfilled' && manualRes.value.data?.success) {
        setManualReports(manualRes.value.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedBrandId]);

  useEffect(() => {
    fetchReportsData();
  }, [fetchReportsData]);

  const brandOptions = useMemo(
    () => brands.map((b) => ({ value: b._id, label: b.name })),
    [brands]
  );

  const handleCreateManualReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrandId || !manualName.trim()) return;
    setSubmittingManual(true);

    const formData = new FormData();
    formData.append('name', manualName.trim());
    formData.append('summary', manualSummary.trim());
    if (manualFile) {
      formData.append('file', manualFile);
    }

    try {
      const res = await api.post(`/reports/brand/${selectedBrandId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.success) {
        setManualName('');
        setManualSummary('');
        setManualFile(null);
        setShowManualModal(false);
        fetchReportsData();
        toastSuccess('Document uploaded', 'Saved to Manual Uploads for this brand.');
      }
    } catch {
      toastError('Upload failed', 'Could not save the uploaded document.');
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleQuickGenerateExecReport = async () => {
    if (!selectedBrandId) return;
    setGeneratingExec(true);
    toastInfo('Compiling AI brief...', 'Summarizing the last 7 days of mentions.');

    const today = new Date();
    const start = new Date();
    start.setDate(today.getDate() - 7);

    try {
      const res = await api.post(`/executive-reports/brand/${selectedBrandId}/generate`, {
        name: `Weekly Executive Brief · ${today.toLocaleDateString()}`,
        startDate: start.toISOString(),
        endDate: today.toISOString(),
        language: '',
        sentiment: '',
        priority: '',
        source: '',
        country: '',
        state: '',
        city: '',
      });

      if (res.data.success) {
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
        await fetchReportsData();
        setSelectedReport(res.data.data);
        toastSuccess('Executive report ready', 'Opened the newly compiled report summary.');
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError(
        'Report generation failed',
        apiErr.response?.data?.message || 'Ensure brand mentions exist for this timeframe.'
      );
    } finally {
      setGeneratingExec(false);
    }
  };

  const handleGenerateExecReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrandId) return;
    setGeneratingExec(true);

    let computedStart = startDate;
    let computedEnd = endDate;

    if (timeRange !== 'custom') {
      const today = new Date();
      computedEnd = today.toISOString();
      const start = new Date();
      if (timeRange === 'today') {
        start.setHours(0, 0, 0, 0);
      } else if (timeRange === '7days') {
        start.setDate(today.getDate() - 7);
      } else if (timeRange === '30days') {
        start.setDate(today.getDate() - 30);
      }
      computedStart = start.toISOString();
    }

    try {
      const res = await api.post(`/executive-reports/brand/${selectedBrandId}/generate`, {
        name: execReportName.trim(),
        startDate: computedStart,
        endDate: computedEnd,
        language: filterLanguage,
        sentiment: filterSentiment,
        priority: filterPriority,
        source: filterSource,
        country: filterCountry,
        state: filterState,
        city: filterCity,
      });

      if (res.data.success) {
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
        setExecReportName('');
        setStartDate('');
        setEndDate('');
        setFilterLanguage('');
        setFilterSentiment('');
        setFilterPriority('');
        setFilterSource('');
        setFilterCountry('');
        setFilterState('');
        setFilterCity('');
        setShowAdvancedFilters(false);
        setShowExecModal(false);
        await fetchReportsData();
        setSelectedReport(res.data.data);
        toastSuccess('Executive report generated');
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toastError('Compilation failed', apiErr.response?.data?.message || 'Unable to generate report.');
    } finally {
      setGeneratingExec(false);
    }
  };

  const downloadExecReport = async (reportId: string, format: 'pdf' | 'csv' | 'json') => {
    try {
      toastInfo(`Preparing ${format.toUpperCase()} export...`);
      const res = await api.get(`/executive-reports/${reportId}/export?format=${format}`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `executive_report_${reportId}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toastError('Export failed', `Could not export ${format.toUpperCase()} right now.`);
    }
  };

  const regenerateExecReport = async (reportId: string) => {
    try {
      toastInfo('Refreshing report metrics...');
      const res = await api.post(`/executive-reports/${reportId}/regenerate`);
      if (res.data.success) {
        await fetchReportsData();
        if (selectedReport && selectedReport._id === reportId) {
          setSelectedReport(res.data.data);
        }
        toastSuccess('Report updated with latest mentions');
      }
    } catch {
      toastError('Regeneration failed', 'Could not refresh report metrics.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const endpoint =
        deleteTarget.type === 'executive'
          ? `/executive-reports/${deleteTarget.id}`
          : `/reports/${deleteTarget.id}`;
      const res = await api.delete(endpoint);
      if (res.data.success) {
        if (selectedReport?._id === deleteTarget.id) {
          setSelectedReport(null);
        }
        toastSuccess('Report deleted');
        setDeleteTarget(null);
        fetchReportsData();
      }
    } catch {
      toastError('Delete failed', 'Could not remove report.');
    } finally {
      setDeleting(false);
    }
  };

  const advancedFilterCount = [
    filterLanguage,
    filterSentiment,
    filterPriority,
    filterSource,
    filterCountry,
    filterState,
    filterCity,
  ].filter(Boolean).length;

  if (brands.length === 0 && !loading) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="No monitored brands yet"
        description="Create a brand workspace first to compile executive intelligence reports or upload documents."
      />
    );
  }

  return (
    <div className="space-y-6 text-[#111827]">
      <PageHeader
        title="Reports & Briefs"
        description="Compile AI-authored executive summaries, export PDF/CSV/JSON deliverables, or archive custom files."
        badge={
          <Badge variant="purple" dot>
            {execReports.length + manualReports.length} saved
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {brands.length > 0 && (
              <div className="w-48">
                <SearchableSelect
                  value={selectedBrandId}
                  onChange={(id) => {
                    setSelectedBrandId(id);
                    localStorage.setItem('active-brand-id', id);
                    window.dispatchEvent(new CustomEvent('brand-changed', { detail: id }));
                  }}
                  options={brandOptions}
                  placeholder="Select brand..."
                />
              </div>
            )}
            {activeSubTab === 'executive' ? (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  loading={generatingExec}
                  leftIcon={<Sparkles className="h-4 w-4 text-[#635BFF]" />}
                  onClick={handleQuickGenerateExecReport}
                >
                  Quick 7-Day Brief
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => setShowExecModal(true)}
                >
                  Custom Report
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                size="md"
                leftIcon={<Upload className="h-4 w-4" />}
                onClick={() => setShowManualModal(true)}
              >
                Upload Brief
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={activeSubTab}
        onValueChange={(v) => setActiveSubTab(v as 'executive' | 'manual')}
        variant="segmented"
      >
        <TabsList>
          <TabsTrigger value="executive" icon={<Sparkles className="h-3.5 w-3.5" />}>
            Executive AI Reports ({execReports.length})
          </TabsTrigger>
          <TabsTrigger value="manual" icon={<Upload className="h-3.5 w-3.5" />}>
            Manual Uploads ({manualReports.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : activeSubTab === 'manual' ? (
        manualReports.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="No manual documents uploaded"
            description="Upload PDF briefs or external stakeholder reports to keep them organized alongside AI reports."
            action={
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setShowManualModal(true)}
              >
                Upload PDF Brief
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {manualReports.map((report) => (
              <Card key={report._id} hoverable padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-display font-bold text-sm text-[#111827] truncate">
                      {report.name}
                    </h4>
                    <Badge variant="muted" size="sm">
                      Uploaded
                    </Badge>
                  </div>
                  <p className="text-xs text-[#64748B] flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(report.createdAt).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-[#64748B] leading-relaxed line-clamp-3 bg-[#F7F8FC] p-3 rounded-xl border border-[#E2E8F0]">
                    {report.summary || 'No summary notes provided.'}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0]">
                  {report.fileUrl ? (
                    <a
                      href={`${api.defaults.baseURL?.replace('/api', '')}${report.fileUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-xl bg-[#F7F8FC] hover:bg-[#EDE9FE] border border-[#E2E8F0] text-xs font-semibold text-[#111827] hover:text-[#635BFF] transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  ) : (
                    <span className="text-xs text-[#64748B]">Summary only</span>
                  )}
                  <Button
                    variant="danger"
                    size="xs"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setDeleteTarget({ id: report._id, name: report.name, type: 'manual' })
                    }
                  >
                    Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : execReports.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No executive reports generated yet"
          description="Generate a 7-day AI summary with sentiment metrics, emerging risks, and exportable PDF/CSV briefs."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" size="sm" loading={generatingExec} onClick={handleQuickGenerateExecReport}>
                Generate 7-Day Brief
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setShowExecModal(true)}>
                Custom Report
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {execReports.map((report) => {
            const rawScore = report.stats?.brandHealthScore;
            const hasScore = typeof rawScore === 'number' && !Number.isNaN(rawScore);
            return (
              <Card key={report._id} hoverable padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-sm text-[#111827] truncate">
                        {report.name}
                      </h4>
                      <p className="text-xs text-[#64748B] mt-0.5 flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(report.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant={hasScore ? getScoreVariant(rawScore) : 'muted'} size="sm">
                      {hasScore ? `${rawScore}/100` : 'Insufficient Data'}
                    </Badge>
                  </div>

                  <p className="text-xs text-[#64748B] leading-relaxed line-clamp-3">
                    {report.aiSummary?.brandHealthSummary || 'AI executive analysis compiled.'}
                  </p>

                  <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] p-2.5 text-xs">
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Mentions</span>
                      <strong className="text-[#111827] tabular-nums">
                        {report.stats?.totalMentions ?? 0}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Positive</span>
                      <strong className="text-[#0D9488] tabular-nums">
                        {report.stats?.sentimentDistribution?.positive ?? 0}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Negative</span>
                      <strong className="text-[#E11D48] tabular-nums">
                        {report.stats?.sentimentDistribution?.negative ?? 0}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="primary"
                      size="xs"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => setSelectedReport(report)}
                    >
                      Read
                    </Button>
                    <Tooltip content="Recalculate with latest data">
                      <button
                        type="button"
                        onClick={() => regenerateExecReport(report._id)}
                        className="h-8 w-8 rounded-lg border border-[#E2E8F0] bg-white flex items-center justify-center text-[#64748B] hover:text-[#635BFF] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    </Tooltip>
                  </div>

                  <div className="flex items-center gap-1">
                    {(['pdf', 'csv', 'json'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => downloadExecReport(report._id, fmt)}
                        className="px-2 py-1 rounded-lg bg-[#F7F8FC] hover:bg-[#EDE9FE] border border-[#E2E8F0] text-[10px] font-bold uppercase text-[#111827] hover:text-[#635BFF] transition-colors cursor-pointer"
                      >
                        {fmt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ id: report._id, name: report.name, type: 'executive' })
                      }
                      aria-label={`Delete ${report.name}`}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#E11D48] hover:bg-[#FFE4E6] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Simplified Custom Executive Report Modal */}
      <Modal
        open={showExecModal}
        onClose={() => !generatingExec && setShowExecModal(false)}
        title="Create executive report"
        subtitle="Give your brief a title and timeframe — optional dataset filters are tucked below."
        icon={<Sparkles className="h-4.5 w-4.5" />}
        size="lg"
      >
        <form onSubmit={handleGenerateExecReport} className="space-y-4">
          <Input
            label="Report Title *"
            value={execReportName}
            onChange={(e) => setExecReportName(e.target.value)}
            placeholder="e.g. Monthly Reputation Summary"
            required
          />

          <Select
            label="Timeframe"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as 'today' | '7days' | '30days' | 'custom')}
          >
            <option value="today">Today</option>
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="custom">Custom Date Range</option>
          </Select>

          {timeRange === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Start Date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Input
                label="End Date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          )}

          {/* Collapsible Optional Filters */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F7F8FC] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#EDE9FE]/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#635BFF]" />
                <span className="text-xs font-bold text-[#111827]">
                  Advanced Dataset Filters (Optional)
                </span>
              </div>
              <div className="flex items-center gap-2">
                {advancedFilterCount > 0 && (
                  <Badge variant="purple" size="sm">
                    {advancedFilterCount} active
                  </Badge>
                )}
                <ChevronDown
                  className={`h-4 w-4 text-[#64748B] transition-transform ${
                    showAdvancedFilters ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            <AnimatePresence initial={false}>
              {showAdvancedFilters && (
                <motion.div
                  initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                  className="overflow-hidden"
                >
                  <div className="p-4 border-t border-[#E2E8F0] bg-white grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Select
                      label="Language"
                      value={filterLanguage}
                      onChange={(e) => setFilterLanguage(e.target.value)}
                    >
                      <option value="">All Languages</option>
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Bengali">Bengali</option>
                    </Select>

                    <Select
                      label="Sentiment"
                      value={filterSentiment}
                      onChange={(e) => setFilterSentiment(e.target.value)}
                    >
                      <option value="">All Sentiments</option>
                      <option value="positive">Positive</option>
                      <option value="neutral">Neutral</option>
                      <option value="negative">Negative</option>
                    </Select>

                    <Select
                      label="Priority"
                      value={filterPriority}
                      onChange={(e) => setFilterPriority(e.target.value)}
                    >
                      <option value="">All Priorities</option>
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </Select>

                    <Select
                      label="Source"
                      value={filterSource}
                      onChange={(e) => setFilterSource(e.target.value)}
                    >
                      <option value="">All Sources</option>
                      <option value="twitter">X / Twitter</option>
                      <option value="reddit">Reddit</option>
                      <option value="news">News</option>
                      <option value="web">Web</option>
                      <option value="custom">Manual</option>
                    </Select>

                    <Input
                      label="Country"
                      value={filterCountry}
                      onChange={(e) => setFilterCountry(e.target.value)}
                      placeholder="e.g. India"
                    />
                    <Input
                      label="State"
                      value={filterState}
                      onChange={(e) => setFilterState(e.target.value)}
                      placeholder="e.g. Maharashtra"
                    />
                    <div className="sm:col-span-2">
                      <Input
                        label="City"
                        value={filterCity}
                        onChange={(e) => setFilterCity(e.target.value)}
                        placeholder="e.g. Mumbai"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setShowExecModal(false)}
              disabled={generatingExec}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={generatingExec}>
              Generate Report
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manual Upload Brief Modal */}
      <Modal
        open={showManualModal}
        onClose={() => !submittingManual && setShowManualModal(false)}
        title="Upload custom brief"
        subtitle="Attach a PDF document or stakeholder summary for this brand."
        icon={<Upload className="h-4.5 w-4.5" />}
        size="md"
      >
        <form onSubmit={handleCreateManualReport} className="space-y-4">
          <Input
            label="Document Title *"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="e.g. Q3 Board Comms Summary"
            required
          />

          <Textarea
            label="Notes / Summary (Optional)"
            rows={3}
            value={manualSummary}
            onChange={(e) => setManualSummary(e.target.value)}
            placeholder="Add context or takeaways from this file..."
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#111827] block">
              Attachment (PDF, DOC, TXT)
            </label>
            <input
              type="file"
              onChange={(e) => setManualFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-[#64748B] file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-[#E2E8F0] file:bg-[#F7F8FC] file:text-xs file:font-semibold file:text-[#111827] hover:file:bg-[#EDE9FE] cursor-pointer"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setShowManualModal(false)}
              disabled={submittingManual}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={submittingManual}>
              Save Brief
            </Button>
          </div>
        </form>
      </Modal>

      {/* Executive Report Viewer Modal */}
      <Modal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={selectedReport?.name || 'Executive Report'}
        subtitle={
          selectedReport
            ? `Generated ${new Date(selectedReport.createdAt).toLocaleString()}`
            : undefined
        }
        icon={<FileText className="h-4.5 w-4.5" />}
        size="xl"
      >
        {selectedReport && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] p-3.5">
                <span className="text-[11px] font-semibold text-[#64748B] block">Health Score</span>
                <span className="font-display text-2xl font-bold text-[#111827] tabular-nums">
                  {typeof selectedReport.stats?.brandHealthScore === 'number'
                    ? `${selectedReport.stats.brandHealthScore}/100`
                    : 'Insufficient Data'}
                </span>
              </div>
              <div className="rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] p-3.5">
                <span className="text-[11px] font-semibold text-[#64748B] block">Mentions</span>
                <span className="font-display text-2xl font-bold text-[#111827] tabular-nums">
                  {selectedReport.stats?.totalMentions ?? 0}
                </span>
              </div>
              <div className="rounded-xl bg-[#CCFBF1]/40 border border-[#CCFBF1] p-3.5">
                <span className="text-[11px] font-semibold text-[#0F766E] block">Positive</span>
                <span className="font-display text-2xl font-bold text-[#0D9488] tabular-nums">
                  {selectedReport.stats?.sentimentDistribution?.positive ?? 0}
                </span>
              </div>
              <div className="rounded-xl bg-[#FFE4E6]/40 border border-[#FFE4E6] p-3.5">
                <span className="text-[11px] font-semibold text-[#E11D48] block">Negative</span>
                <span className="font-display text-2xl font-bold text-[#E11D48] tabular-nums">
                  {selectedReport.stats?.sentimentDistribution?.negative ?? 0}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] p-4 space-y-2">
              <h5 className="font-display text-sm font-bold text-[#111827]">Executive Summary</h5>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {selectedReport.aiSummary?.brandHealthSummary}
              </p>
              {selectedReport.aiSummary?.sentimentOverview && (
                <p className="text-xs text-[#111827] leading-relaxed pt-1">
                  {selectedReport.aiSummary.sentimentOverview}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
                <h6 className="font-bold text-[#111827]">Top Positive Drivers</h6>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedReport.aiSummary?.topPositiveTopics || []).map((t) => (
                    <Badge key={t} variant="positive" size="sm">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
                <h6 className="font-bold text-[#111827]">Primary Concern Drivers</h6>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedReport.aiSummary?.topNegativeTopics || []).map((t) => (
                    <Badge key={t} variant="negative" size="sm">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {selectedReport.aiSummary?.mostActiveLocations &&
              selectedReport.aiSummary.mostActiveLocations.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#64748B] inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> Active Regions:
                  </span>
                  {selectedReport.aiSummary.mostActiveLocations.map((loc) => (
                    <Badge key={loc} variant="muted" size="sm">
                      {loc}
                    </Badge>
                  ))}
                </div>
              )}

            {selectedReport.aiSummary?.recommendations &&
              selectedReport.aiSummary.recommendations.length > 0 && (
                <div className="space-y-2.5">
                  <h6 className="font-display text-sm font-bold text-[#111827] flex items-center gap-1.5">
                    <Target className="h-4 w-4 text-[#635BFF]" /> Strategic Recommendations
                  </h6>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedReport.aiSummary.recommendations.map((rec, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-3.5 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#111827]">{rec.title}</span>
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
                        <p className="text-[#64748B] leading-relaxed">{rec.suggestedAction}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap justify-between items-center gap-2">
              <div className="flex gap-2">
                {(['pdf', 'csv', 'json'] as const).map((fmt) => (
                  <Button
                    key={fmt}
                    variant="secondary"
                    size="xs"
                    leftIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={() => downloadExecReport(selectedReport._id, fmt)}
                  >
                    Export {fmt.toUpperCase()}
                  </Button>
                ))}
              </div>
              <Button variant="primary" size="sm" onClick={() => setSelectedReport(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        loading={deleting}
        title={`Delete ${deleteTarget?.name || 'Report'}?`}
        description="This report will be permanently removed from your workspace archive."
        confirmLabel="Delete Report"
        cancelLabel="Cancel"
      />
    </div>
  );
};

export default Reports;
