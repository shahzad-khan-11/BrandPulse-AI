import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Sparkles,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  ArrowRight,
  Bot,
  Clock,
} from 'lucide-react';
import api from '../../services/api';
import { Badge, Button, Card, Skeleton } from '../ui';
import { useCopilotContext } from '../../context/CopilotContext';

interface BriefingData {
  headline: string;
  summary: string;
  fromCache?: boolean;
  generatedAt?: string;
  dateRange?: string;
  stats?: {
    totalMentions: number;
    totalNews: number;
    healthScore: number | null;
    openHighIssues: number;
  };
  highlights?: string[];
  topAlert?: {
    title?: string;
    severity?: string;
    reason?: string;
    url?: string;
  };
  suggestedActions?: Array<{
    label: string;
    tabId: string;
    prompt: string;
  }>;
}

interface ProactiveBriefingCardProps {
  brandId: string;
  brandName?: string;
  dateRange?: '7d' | '30d' | 'all';
  onNavigateTab?: (tab: string) => void;
}

export const ProactiveBriefingCard: React.FC<ProactiveBriefingCardProps> = ({
  brandId,
  brandName,
  dateRange = '7d',
  onNavigateTab,
}) => {
  const { askCopilot } = useCopilotContext();
  const [briefing, setBriefing] = useState<BriefingData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBriefing = useCallback(
    async (force = false, signal?: AbortSignal) => {
      if (!brandId) return;
      if (force) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await api.get(`/assistant/briefing/${brandId}`, {
          params: {
            dateRange,
            ...(force ? { refresh: 'true' } : {}),
          },
          signal,
        });
        if (res.data?.success && res.data.data) {
          setBriefing(res.data.data);
        }
      } catch (err) {
        if (axios.isCancel(err)) return;
        setErrorMsg('AI briefing is temporarily unavailable.');
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [brandId, dateRange]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadBriefing(false, controller.signal);
    return () => controller.abort();
  }, [loadBriefing]);

  if (!brandId) return null;

  if (loading && !briefing) {
    return (
      <Card className="p-5 border-[#DDD6FE] space-y-3" aria-busy="true">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 shrink-0" rounded="xl" />
          <div className="space-y-2 flex-1">
            <Skeleton className="h-4 w-44" rounded="md" />
            <Skeleton className="h-3.5 w-full max-w-xl" rounded="md" />
          </div>
        </div>
      </Card>
    );
  }

  if (errorMsg && !briefing) {
    return (
      <Card className="p-4 border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <Sparkles className="h-4 w-4 text-[#635BFF]" />
          <span>{errorMsg}</span>
        </div>
        <Button variant="secondary" size="xs" onClick={() => loadBriefing(false)}>
          Retry Briefing
        </Button>
      </Card>
    );
  }

  if (!briefing) return null;

  const periodLabel =
    dateRange === '30d' ? 'Last 30 Days' : dateRange === 'all' ? 'All Time' : 'Last 7 Days';

  return (
    <Card className="p-5 border-[#DDD6FE] bg-gradient-to-br from-[#FFFFFF] via-[#FFFFFF] to-[#EDE9FE]/35 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#111827]">
                AI Brand Briefing
              </h3>
              <Badge variant="purple" size="sm">
                {periodLabel}
              </Badge>
              {briefing.stats?.healthScore !== null && briefing.stats?.healthScore !== undefined && (
                <Badge variant="muted" size="sm">
                  Health {briefing.stats.healthScore}/100 · {briefing.stats.totalMentions} items
                </Badge>
              )}
            </div>
            <p className="text-[11px] font-medium text-[#64748B] mt-0.5">
              Your latest brand intelligence, summarized.
            </p>
            <p className="text-xs sm:text-sm text-[#1E293B] mt-2 leading-relaxed">
              {briefing.summary}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="xs"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />}
            onClick={() => loadBriefing(true)}
            disabled={refreshing}
          >
            Refresh Briefing
          </Button>
          <Button
            variant="outline-glow"
            size="xs"
            leftIcon={<Bot className="h-3.5 w-3.5" />}
            onClick={() =>
              askCopilot(
                `Give me a full executive breakdown for ${brandName || 'this brand'} (${periodLabel}) with supporting sources and next steps.`
              )
            }
          >
            Ask Copilot
          </Button>
        </div>
      </div>

      {briefing.topAlert?.title && (
        <div className="rounded-xl border border-[#FECDD3] bg-[#FFE4E6]/65 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 text-[#E11D48] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-bold text-[#9F1239]">
                {briefing.topAlert.severity ? `${briefing.topAlert.severity.toUpperCase()} ALERT: ` : 'ALERT: '}
                {briefing.topAlert.title}
              </span>
              {briefing.topAlert.reason && (
                <p className="text-[#BE123C]/90 text-[11px] mt-0.5">{briefing.topAlert.reason}</p>
              )}
            </div>
          </div>
          {briefing.topAlert.url && (
            <a
              href={briefing.topAlert.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9F1239] hover:underline shrink-0"
            >
              View Supporting Source <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {briefing.highlights && briefing.highlights.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {briefing.highlights.map((h, i) => (
            <span
              key={i}
              className="text-[11px] text-[#334155] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 py-1"
            >
              {h}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {(briefing.suggestedActions || []).map((act, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                if (onNavigateTab && act.tabId) onNavigateTab(act.tabId);
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#635BFF] hover:text-[#4F46E5] bg-[#EDE9FE]/55 hover:bg-[#EDE9FE] px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
            >
              <span>{act.label}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          ))}
        </div>

        {briefing.generatedAt && (
          <span className="text-[10px] text-[#94A3B8] inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Updated {new Date(briefing.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>
    </Card>
  );
};

export default ProactiveBriefingCard;
