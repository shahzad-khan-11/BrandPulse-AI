import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const AUTO_REFRESH_INTERVAL_MS = 60_000;

export interface PublicSentimentTrendPoint {
  date: string;
  label: string;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  healthScore: number;
}

export interface PublicPlatformStat {
  platform: string;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
}

export interface PublicBrandStat {
  name: string;
  industry: string;
  mentions: number;
  sharePct: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
  healthScore: number;
}

export interface PublicTopicStat {
  topic: string;
  mentions: number;
  sentiment: 'positive' | 'neutral' | 'negative';
}

export interface PublicMentionSummary {
  key: string;
  authorLabel: string;
  platform: string;
  location: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  excerpt: string;
  tag: string;
  publishedAt: string | null;
}

export interface PublicStatsData {
  hasData: boolean;
  hasSufficientTrendHistory: boolean;
  datasetScope: string;
  monitoredBrandsCount: number;
  totalMentions: number;
  positiveMentions: number;
  neutralMentions: number;
  negativeMentions: number;
  sentimentDistribution: {
    positivePct: number;
    neutralPct: number;
    negativePct: number;
    brandHealthScore: number;
  };
  sentimentTrends: PublicSentimentTrendPoint[];
  platformBreakdown: PublicPlatformStat[];
  topBrands: PublicBrandStat[];
  topTopics: PublicTopicStat[];
  recentMentions: PublicMentionSummary[];
  dateRange: {
    days: number;
    from: string | null;
    to: string | null;
  };
  fetchedAt: string;
  cached: boolean;
}

interface UsePublicStatsResult {
  stats: PublicStatsData | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdated: string | null;
  refresh: (force?: boolean) => Promise<void>;
}

/**
 * Fetches sanitized public aggregate brand statistics with visibility-aware
 * periodic refresh, graceful error handling, and manual refresh control.
 */
export const usePublicStats = (days = 30): UsePublicStatsResult => {
  const [stats, setStats] = useState<PublicStatsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  const loadStats = useCallback(
    async (isManual = false, force = false) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (isManual) setRefreshing(true);

      try {
        const res = await axios.get<{ success: boolean; data: PublicStatsData }>(
          `${API_URL}/public/stats`,
          {
            params: { days, ...(force ? { refresh: 1 } : {}) },
            timeout: 10000,
          }
        );

        if (!mountedRef.current) return;

        if (res.data?.success && res.data?.data) {
          setStats(res.data.data);
          setLastUpdated(res.data.data.fetchedAt || new Date().toISOString());
          setError(null);
        } else {
          setError('Unable to parse public statistics response.');
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const message = axios.isAxiosError(err)
          ? err.response?.status === 503
            ? 'Public database metrics are temporarily unavailable.'
            : 'Unable to reach public analytics service right now.'
          : 'Unable to load public statistics.';
        setError(message);
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [days]
  );

  useEffect(() => {
    mountedRef.current = true;
    loadStats(false, false);

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        loadStats(false, false);
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    const handleVisibility = () => {
      if (!document.hidden) {
        loadStats(false, false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mountedRef.current = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadStats]);

  const refresh = useCallback(
    async (force = true) => {
      await loadStats(true, force);
    },
    [loadStats]
  );

  return { stats, loading, refreshing, error, lastUpdated, refresh };
};
