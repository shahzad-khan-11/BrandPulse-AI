import React, { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import {
  ShieldAlert,
  Flame,
  Activity,
  Zap,
  MapPin,
  MessageSquare,
  BarChart3,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Modal,
  SkeletonCard,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from './ui';
import ActionCenterPanel from './ActionCenterPanel';

interface ActionItem {
  id: string;
  title: string;
  priority: string;
  reason: string;
  evidence: string;
  recommendedAction: string;
}

interface ReputationRisk {
  level: string;
  riskScore: number | null;
  topDriver: string;
  insufficientData?: boolean;
  breakdown?: {
    negativeRatio: string;
    criticalRatio: string;
    fakeRatio: string;
  };
}

interface ViralIssue {
  id: string;
  hashtag: string;
  growth: string;
  mentionsCount: number;
  negativePercent: string;
  topCity: string;
}

interface LocationStat {
  city: string;
  state: string;
  healthScore: number;
  riskScore: number;
  total: number;
  uniqueHashtags?: string[];
}

interface PriorityMention {
  _id: string;
  priority?: string;
  content: string;
}

interface CustomerVoice {
  mostPositive?: { content: string; author: string };
  mostNegative?: { content: string; author: string };
}

interface CityMatrixRow {
  city: string;
  twitter: number;
  instagram: number;
  google_reviews: number;
}

interface AIIntelligenceHubProps {
  brandId: string;
  focusSection?: 'hub' | 'customer-voice' | 'location' | 'risk' | 'action-plan';
  onNavigateMentions?: (filter?: string) => void;
  onOpenReplyComposer?: (mention: PriorityMention) => void;
}

const AIIntelligenceHub: React.FC<AIIntelligenceHubProps> = ({
  brandId,
  focusSection,
  onNavigateMentions,
  onOpenReplyComposer,
}) => {
  const [actionPlan, setActionPlan] = useState<ActionItem[]>([]);
  const [reputationRisk, setReputationRisk] = useState<ReputationRisk | null>(null);
  const [viralIssues, setViralIssues] = useState<ViralIssue[]>([]);
  const [locationIntel, setLocationIntel] = useState<LocationStat[]>([]);
  const [priorityQueue, setPriorityQueue] = useState<PriorityMention[]>([]);
  const [customerVoice, setCustomerVoice] = useState<CustomerVoice | null>(null);
  const [cityMatrix, setCityMatrix] = useState<CityMatrixRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCityDetail, setSelectedCityDetail] = useState<LocationStat | null>(null);

  const fetchIntelligenceData = useCallback(async () => {
    if (!brandId) return;
    setLoading(true);
    try {
      const [
        planRes,
        riskRes,
        viralRes,
        locRes,
        prioRes,
        voiceRes,
        matrixRes,
      ] = await Promise.allSettled([
        api.get(`/analytics/action-plan?brandId=${brandId}`),
        api.get(`/analytics/reputation-risk?brandId=${brandId}`),
        api.get(`/analytics/viral-issues?brandId=${brandId}`),
        api.get(`/analytics/location-intelligence?brandId=${brandId}`),
        api.get(`/analytics/priority-queue?brandId=${brandId}`),
        api.get(`/analytics/customer-voice?brandId=${brandId}`),
        api.get(`/analytics/city-platform-matrix?brandId=${brandId}`),
      ]);

      if (planRes.status === 'fulfilled') setActionPlan(planRes.value.data.data || []);
      if (riskRes.status === 'fulfilled') setReputationRisk(riskRes.value.data.data || null);
      if (viralRes.status === 'fulfilled') setViralIssues(viralRes.value.data.data || []);
      if (locRes.status === 'fulfilled') setLocationIntel(locRes.value.data.data || []);
      if (prioRes.status === 'fulfilled') setPriorityQueue(prioRes.value.data.data || []);
      if (voiceRes.status === 'fulfilled') setCustomerVoice(voiceRes.value.data.data || null);
      if (matrixRes.status === 'fulfilled') setCityMatrix(matrixRes.value.data.data || []);
    } catch (err) {
      console.error('Failed to load AI intelligence data:', err);
    } finally {
      setLoading(false);
    }
  }, [brandId]);

  useEffect(() => {
    fetchIntelligenceData();
  }, [fetchIntelligenceData]);

  useEffect(() => {
    if (loading || !focusSection || focusSection === 'hub') return;
    const sectionMap: Record<string, string> = {
      risk: 'hub-risk',
      'action-plan': 'hub-action-plan',
      location: 'hub-location',
      'customer-voice': 'hub-customer-voice',
    };
    const targetId = sectionMap[focusSection];
    if (!targetId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loading, focusSection]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Reputation Risk Radar & Viral Issue Detector */}
      <div
        id="hub-risk"
        className={`grid grid-cols-1 lg:grid-cols-2 gap-5 rounded-3xl ${
          focusSection === 'risk' ? 'ring-2 ring-[#635BFF]/25 p-1' : ''
        }`}
      >
        {reputationRisk && (
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center">
                  <ShieldAlert className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#111827]">
                    Reputation Risk Radar
                  </h3>
                  <p className="text-[11px] text-[#64748B]">Weighted exposure from negative &amp; flagged mentions</p>
                </div>
              </div>
              <Badge
                variant={
                  reputationRisk.level === 'CRITICAL'
                    ? 'negative'
                    : reputationRisk.level === 'HIGH'
                    ? 'neutral'
                    : 'positive'
                }
                size="sm"
              >
                {reputationRisk.level} RISK
              </Badge>
            </div>

            <div className="flex items-center gap-5">
              <div className="font-display text-4xl font-extrabold tracking-tight text-[#111827] flex items-baseline gap-1 tabular-nums">
                {typeof reputationRisk.riskScore === 'number' ? (
                  <>
                    <span>{reputationRisk.riskScore}</span>
                    <span className="text-xs text-[#64748B] font-semibold">/100</span>
                  </>
                ) : (
                  <span className="text-lg font-bold text-[#64748B]">Insufficient Data</span>
                )}
              </div>

              <div className="flex-1 space-y-2 min-w-0">
                <div className="w-full h-2.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, reputationRisk.riskScore ?? 0))}%`,
                    }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      (reputationRisk.riskScore ?? 0) > 75
                        ? 'bg-[#E11D48]'
                        : (reputationRisk.riskScore ?? 0) > 50
                        ? 'bg-[#D97706]'
                        : 'bg-[#0D9488]'
                    }`}
                  />
                </div>
                <p className="text-xs text-[#64748B] truncate">
                  Primary driver: <strong className="text-[#111827]">{reputationRisk.topDriver}</strong>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[#E2E8F0] text-center">
              <div className="p-2.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
                <p className="text-[11px] font-medium text-[#64748B]">Negative Ratio</p>
                <p className="text-sm font-bold text-[#E11D48] mt-0.5 tabular-nums">
                  {reputationRisk.breakdown?.negativeRatio ?? '0%'}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
                <p className="text-[11px] font-medium text-[#64748B]">Critical Ratio</p>
                <p className="text-sm font-bold text-[#D97706] mt-0.5 tabular-nums">
                  {reputationRisk.breakdown?.criticalRatio ?? '0%'}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
                <p className="text-[11px] font-medium text-[#64748B]">Spam / Fake</p>
                <p className="text-sm font-bold text-[#635BFF] mt-0.5 tabular-nums">
                  {reputationRisk.breakdown?.fakeRatio ?? '0%'}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Viral Issue Detector */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center">
                <Flame className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#111827]">
                  Viral Issue Detector
                </h3>
                <p className="text-[11px] text-[#64748B]">Rapidly growing complaint clusters</p>
              </div>
            </div>
            <Badge variant="muted" size="sm">
              {viralIssues.length} active
            </Badge>
          </div>

          {viralIssues.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              No sudden negative spikes detected in the active dataset.
            </div>
          ) : (
            <div className="space-y-2.5">
              {viralIssues.map((v) => (
                <div
                  key={v.id}
                  className="p-3.5 rounded-2xl bg-[#FFE4E6]/45 border border-[#FFE4E6] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#E11D48] truncate">
                        {v.hashtag}
                      </span>
                      <Badge variant="negative" size="sm">
                        {v.growth}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#64748B] mt-1">
                      {v.mentionsCount} mentions · {v.negativePercent} negative ·{' '}
                      <strong className="text-[#111827]">{v.topCity}</strong>
                    </p>
                  </div>

                  {onNavigateMentions && (
                    <Button
                      variant="danger"
                      size="xs"
                      onClick={() => onNavigateMentions(v.hashtag)}
                    >
                      Inspect
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* AI Action Plan */}
      <Card
        id="hub-action-plan"
        padding="lg"
        className={`space-y-4 ${
          focusSection === 'action-plan' ? 'ring-2 ring-[#635BFF]/25' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
              <Zap className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#111827]">AI Action Plan</h3>
              <p className="text-[11px] text-[#64748B]">Prioritized responses based on real conversation evidence</p>
            </div>
          </div>
          <Badge variant="purple" size="sm">
            {actionPlan.length} items
          </Badge>
        </div>

        {actionPlan.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#64748B]">
            No urgent actions queued right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {actionPlan.map((act) => (
              <div
                key={act.id}
                className="p-4 rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        act.priority === 'CRITICAL'
                          ? 'negative'
                          : act.priority === 'HIGH'
                          ? 'neutral'
                          : 'purple'
                      }
                      size="sm"
                    >
                      {act.priority}
                    </Badge>
                    <span className="text-[11px] font-mono text-[#64748B]">{act.id}</span>
                  </div>
                  <h4 className="font-display text-sm font-bold text-[#111827]">{act.title}</h4>
                  <p className="text-xs text-[#64748B] leading-relaxed">{act.reason}</p>
                  {act.evidence && (
                    <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#111827] italic">
                      &ldquo;{act.evidence}&rdquo;
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#635BFF] truncate">
                    {act.recommendedAction}
                  </span>
                  {onNavigateMentions && (
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => onNavigateMentions(act.title)}
                    >
                      View Mentions
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Persistent Issue Triage & Action Workflow */}
      <ActionCenterPanel brandId={brandId} />

      {/* Location Intelligence & City Matrix */}
      <div
        id="hub-location"
        className={`grid grid-cols-1 lg:grid-cols-3 gap-5 rounded-3xl ${
          focusSection === 'location' ? 'ring-2 ring-[#635BFF]/25 p-1' : ''
        }`}
      >
        <Card padding="lg" className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
                <MapPin className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#111827]">
                  Location Intelligence
                </h3>
                <p className="text-[11px] text-[#64748B]">Click a city card to inspect regional health and hashtags</p>
              </div>
            </div>
          </div>

          {locationIntel.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              No city-tagged mentions collected yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {locationIntel.map((loc) => (
                <button
                  key={loc.city}
                  type="button"
                  onClick={() => setSelectedCityDetail(loc)}
                  className="text-left p-3.5 rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] hover:border-[#635BFF]/45 hover:bg-white transition-all cursor-pointer space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="font-display font-bold text-xs text-[#111827] truncate">
                      {loc.city}
                    </h4>
                    <span className="text-[10px] text-[#64748B] font-medium truncate">
                      {loc.state}
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold text-[#0D9488]">
                      <span>Health</span>
                      <span className="tabular-nums">{loc.healthScore}%</span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#E11D48]">
                      <span>Risk</span>
                      <span className="tabular-nums">{loc.riskScore}%</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#E2E8F0] text-[11px] text-[#64748B] font-medium flex justify-between">
                    <span>{loc.total} mentions</span>
                    <span className="text-[#635BFF] font-semibold">Inspect →</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#111827]">
                City × Channel Matrix
              </h3>
              <p className="text-[11px] text-[#64748B]">Positive share per channel bucket</p>
            </div>
          </div>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>City</TableHeaderCell>
                  <TableHeaderCell align="right">Twitter</TableHeaderCell>
                  <TableHeaderCell align="right">Insta</TableHeaderCell>
                  <TableHeaderCell align="right">Reviews</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {cityMatrix.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-[#64748B]">
                      No matrix data yet
                    </TableCell>
                  </TableRow>
                ) : (
                  cityMatrix.map((row) => (
                    <TableRow key={row.city}>
                      <TableCell className="font-semibold text-[#111827]">{row.city}</TableCell>
                      <TableCell
                        align="right"
                        className={`font-bold tabular-nums ${
                          row.twitter >= 70 ? 'text-[#0D9488]' : 'text-[#D97706]'
                        }`}
                      >
                        {row.twitter}%
                      </TableCell>
                      <TableCell
                        align="right"
                        className={`font-bold tabular-nums ${
                          row.instagram >= 70 ? 'text-[#0D9488]' : 'text-[#D97706]'
                        }`}
                      >
                        {row.instagram}%
                      </TableCell>
                      <TableCell
                        align="right"
                        className={`font-bold tabular-nums ${
                          row.google_reviews >= 70 ? 'text-[#0D9488]' : 'text-[#D97706]'
                        }`}
                      >
                        {row.google_reviews}%
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </div>

      {/* Priority Queue & Customer Voice */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center">
              <Activity className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#111827]">Priority Queue</h3>
              <p className="text-[11px] text-[#64748B]">Conversations needing fastest response</p>
            </div>
          </div>

          {priorityQueue.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              All caught up — no high-priority items pending.
            </div>
          ) : (
            <div className="space-y-2.5">
              {priorityQueue.map((m, idx) => (
                <div
                  key={m._id}
                  className="p-3.5 rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                        #{idx + 1}
                      </span>
                      <Badge
                        variant={m.priority === 'critical' ? 'negative' : 'neutral'}
                        size="sm"
                      >
                        {m.priority || 'medium'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#111827] font-medium truncate">{m.content}</p>
                  </div>

                  {onOpenReplyComposer && (
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => onOpenReplyComposer(m)}
                    >
                      Reply
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {customerVoice && (
          <Card
            id="hub-customer-voice"
            padding="lg"
            className={`space-y-4 ${
              focusSection === 'customer-voice' ? 'ring-2 ring-[#635BFF]/25' : ''
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
                <MessageSquare className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#111827]">Customer Voice</h3>
                <p className="text-[11px] text-[#64748B]">Representative highlights from recent mentions</p>
              </div>
            </div>

            <div className="space-y-3">
              {customerVoice.mostPositive && (
                <div className="p-3.5 rounded-2xl bg-[#CCFBF1]/45 border border-[#CCFBF1] space-y-1">
                  <Badge variant="positive" size="sm">
                    Top Positive Mention
                  </Badge>
                  <p className="text-xs text-[#111827] leading-relaxed italic">
                    &ldquo;{customerVoice.mostPositive.content}&rdquo;
                  </p>
                  <p className="text-[11px] text-[#64748B] font-semibold">
                    — @{customerVoice.mostPositive.author}
                  </p>
                </div>
              )}

              {customerVoice.mostNegative && (
                <div className="p-3.5 rounded-2xl bg-[#FFE4E6]/45 border border-[#FFE4E6] space-y-1">
                  <Badge variant="negative" size="sm">
                    Top Critical Mention
                  </Badge>
                  <p className="text-xs text-[#111827] leading-relaxed italic">
                    &ldquo;{customerVoice.mostNegative.content}&rdquo;
                  </p>
                  <p className="text-[11px] text-[#64748B] font-semibold">
                    — @{customerVoice.mostNegative.author}
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* City Drill-down Modal */}
      <Modal
        open={Boolean(selectedCityDetail)}
        onClose={() => setSelectedCityDetail(null)}
        title={selectedCityDetail ? `${selectedCityDetail.city} Breakdown` : 'City Breakdown'}
        subtitle={selectedCityDetail?.state}
        icon={<MapPin className="h-4.5 w-4.5" />}
        size="md"
      >
        {selectedCityDetail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
                <p className="text-xs font-medium text-[#64748B]">Health Index</p>
                <p className="font-display text-2xl font-bold text-[#0D9488] mt-1 tabular-nums">
                  {selectedCityDetail.healthScore}%
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
                <p className="text-xs font-medium text-[#64748B]">Reputation Risk</p>
                <p className="font-display text-2xl font-bold text-[#E11D48] mt-1 tabular-nums">
                  {selectedCityDetail.riskScore}%
                </p>
              </div>
            </div>

            {selectedCityDetail.uniqueHashtags && selectedCityDetail.uniqueHashtags.length > 0 && (
              <div>
                <p className="text-xs font-bold text-[#111827] mb-2">Trending Regional Hashtags</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCityDetail.uniqueHashtags.map((h) => (
                    <Badge key={h} variant="purple" size="sm">
                      {h}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setSelectedCityDetail(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AIIntelligenceHub;
