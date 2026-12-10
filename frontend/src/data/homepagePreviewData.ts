import { COLORS } from '../lib/tokens';

export interface IllustrativeTrendPoint {
  day: string;
  positiveIndex: number;
  neutralIndex: number;
  negativeIndex: number;
}

export interface IllustrativeChannelPoint {
  channel: string;
  positive: number;
  neutral: number;
  negative: number;
}

export interface IllustrativeMentionExample {
  id: string;
  authorLabel: string;
  channel: string;
  regionLabel: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  excerpt: string;
  themeTag: string;
}

/**
 * Relative, non-tenant illustrative signal shapes used ONLY when no public aggregate
 * dataset is returned by GET /api/public/stats. Never presented as live brand statistics.
 */
export const ILLUSTRATIVE_SENTIMENT_PATTERN: IllustrativeTrendPoint[] = [
  { day: 'Day 1', positiveIndex: 52, neutralIndex: 31, negativeIndex: 17 },
  { day: 'Day 2', positiveIndex: 56, neutralIndex: 28, negativeIndex: 16 },
  { day: 'Day 3', positiveIndex: 49, neutralIndex: 29, negativeIndex: 22 },
  { day: 'Day 4', positiveIndex: 61, neutralIndex: 25, negativeIndex: 14 },
  { day: 'Day 5', positiveIndex: 65, neutralIndex: 23, negativeIndex: 12 },
  { day: 'Day 6', positiveIndex: 63, neutralIndex: 24, negativeIndex: 13 },
  { day: 'Day 7', positiveIndex: 68, neutralIndex: 21, negativeIndex: 11 },
];

export const ILLUSTRATIVE_CHANNEL_PATTERN: IllustrativeChannelPoint[] = [
  { channel: 'News & RSS', positive: 58, neutral: 30, negative: 12 },
  { channel: 'Google Places', positive: 64, neutral: 24, negative: 12 },
  { channel: 'CSV Reviews', positive: 52, neutral: 28, negative: 20 },
  { channel: 'Webhooks', positive: 60, neutral: 26, negative: 14 },
];

export const ILLUSTRATIVE_MENTION_EXAMPLES: IllustrativeMentionExample[] = [
  {
    id: 'ex-1',
    authorLabel: 'Customer Feedback (Example)',
    channel: 'Imported Reviews',
    regionLabel: 'Regional Workspace',
    sentiment: 'positive',
    excerpt:
      'Account setup finished smoothly and support resolved our workspace routing question quickly.',
    themeTag: 'Onboarding Experience',
  },
  {
    id: 'ex-2',
    authorLabel: 'Industry Coverage (Example)',
    channel: 'News & RSS',
    regionLabel: 'Public Feed',
    sentiment: 'neutral',
    excerpt:
      'Product update outlines expanded multi-brand reporting and regional sentiment classification.',
    themeTag: 'Product Announcement',
  },
  {
    id: 'ex-3',
    authorLabel: 'Escalation Signal (Example)',
    channel: 'Webhook Stream',
    regionLabel: 'Operations Queue',
    sentiment: 'negative',
    excerpt:
      'Peak-hour delivery notifications arrived later than expected during regional rollout.',
    themeTag: 'Alert Latency Risk',
  },
];

export const SENTIMENT_SWATCHES = {
  positive: COLORS.positive,
  neutral: COLORS.neutral,
  negative: COLORS.negative,
  indigo: COLORS.primaryIndigo,
  violet: COLORS.secondaryViolet,
};
