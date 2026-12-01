export interface SentimentTrendPoint {
  day: string;
  positive: number;
  neutral: number;
  negative: number;
  healthScore: number;
}

export interface PlatformStatPoint {
  platform: string;
  positive: number;
  neutral: number;
  negative: number;
}

export interface CompetitorSharePoint {
  brand: string;
  share: number;
  mentions: number;
  healthScore: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
  color: string;
}

export interface CompetitorTrendPoint {
  week: string;
  yourBrand: number;
  competitorA: number;
  competitorB: number;
}

export interface PreviewMention {
  id: string;
  author: string;
  platform: string;
  location: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  content: string;
  timeAgo: string;
  aiTag: string;
}

export interface FeedbackTopic {
  topic: string;
  mentions: number;
  sentiment: 'positive' | 'neutral' | 'negative';
}

export const HERO_PREVIEW_METRICS = {
  brandHealthScore: 88,
  totalMentions: 24840,
  positiveMentions: 17120,
  negativeMentions: 2490,
  neutralMentions: 5230,
  positiveRate: 68.9,
  negativeRate: 10.0,
  neutralRate: 21.1,
};

export const HERO_SENTIMENT_TREND: SentimentTrendPoint[] = [
  { day: 'Mon', positive: 1840, neutral: 610, negative: 320, healthScore: 82 },
  { day: 'Tue', positive: 2050, neutral: 690, negative: 295, healthScore: 84 },
  { day: 'Wed', positive: 2290, neutral: 740, negative: 410, healthScore: 81 },
  { day: 'Thu', positive: 2480, neutral: 760, negative: 360, healthScore: 85 },
  { day: 'Fri', positive: 2690, neutral: 810, negative: 340, healthScore: 87 },
  { day: 'Sat', positive: 2810, neutral: 790, negative: 385, healthScore: 86 },
  { day: 'Sun', positive: 2960, neutral: 830, negative: 380, healthScore: 88 },
];

export const HERO_COMPETITOR_SNAPSHOT = [
  { name: 'Your Brand', score: 88, share: 44, barClass: 'bg-[#6D4AFF]' },
  { name: 'Competitor A', score: 74, share: 32, barClass: 'bg-[#4785F5]' },
  { name: 'Competitor B', score: 66, share: 24, barClass: 'bg-[#14B8A6]' },
];

export const PLATFORM_PERFORMANCE_DATA: PlatformStatPoint[] = [
  { platform: 'Google Reviews', positive: 480, neutral: 110, negative: 45 },
  { platform: 'News & Web', positive: 310, neutral: 145, negative: 32 },
  { platform: 'YouTube', positive: 295, neutral: 90, negative: 38 },
  { platform: 'Reddit', positive: 225, neutral: 120, negative: 62 },
  { platform: 'X / Social', positive: 390, neutral: 135, negative: 54 },
];

export const COMPETITOR_COMPARISON_DATA: CompetitorSharePoint[] = [
  {
    brand: 'Your Brand',
    share: 44,
    mentions: 24840,
    healthScore: 88,
    positivePct: 69,
    neutralPct: 21,
    negativePct: 10,
    color: '#6D4AFF',
  },
  {
    brand: 'Apex Retail',
    share: 32,
    mentions: 18120,
    healthScore: 74,
    positivePct: 54,
    neutralPct: 28,
    negativePct: 18,
    color: '#4785F5',
  },
  {
    brand: 'Nova Commerce',
    share: 24,
    mentions: 13590,
    healthScore: 66,
    positivePct: 46,
    neutralPct: 30,
    negativePct: 24,
    color: '#14B8A6',
  },
];

export const COMPETITOR_HEALTH_TRENDS: CompetitorTrendPoint[] = [
  { week: 'W1', yourBrand: 76, competitorA: 72, competitorB: 68 },
  { week: 'W2', yourBrand: 79, competitorA: 73, competitorB: 67 },
  { week: 'W3', yourBrand: 82, competitorA: 71, competitorB: 65 },
  { week: 'W4', yourBrand: 84, competitorA: 74, competitorB: 66 },
  { week: 'W5', yourBrand: 86, competitorA: 73, competitorB: 64 },
  { week: 'W6', yourBrand: 88, competitorA: 74, competitorB: 66 },
];

export const CUSTOMER_FEEDBACK_TOPICS: FeedbackTopic[] = [
  { topic: 'Onboarding Speed', mentions: 612, sentiment: 'positive' },
  { topic: 'Support Responsiveness', mentions: 485, sentiment: 'positive' },
  { topic: 'Regional Delivery Updates', mentions: 318, sentiment: 'negative' },
  { topic: 'Pricing Transparency', mentions: 274, sentiment: 'neutral' },
  { topic: 'Mobile App Reliability', mentions: 241, sentiment: 'positive' },
  { topic: 'Billing Notifications', mentions: 149, sentiment: 'negative' },
];

export const SHOWCASE_RECENT_MENTIONS: PreviewMention[] = [
  {
    id: 'm-1',
    author: 'Rohan Mehta',
    platform: 'Google Reviews',
    location: 'Bengaluru, IN',
    sentiment: 'positive',
    content:
      'Support team resolved our account migration in under fifteen minutes. Clear communication from start to finish.',
    timeAgo: '14m ago',
    aiTag: 'High Advocacy',
  },
  {
    id: 'm-2',
    author: 'r/saas_operators',
    platform: 'Reddit',
    location: 'Mumbai, IN',
    sentiment: 'neutral',
    content:
      'Comparing multi-brand monitoring tools for regional teams—pricing tiers and API flexibility look solid so far.',
    timeAgo: '32m ago',
    aiTag: 'Product Evaluation',
  },
  {
    id: 'm-3',
    author: 'Ananya Verma',
    platform: 'YouTube',
    location: 'Delhi, IN',
    sentiment: 'negative',
    content:
      'Notification alerts felt delayed during peak evening traffic; hoping the next patch improves webhook latency.',
    timeAgo: '55m ago',
    aiTag: 'Risk Signal',
  },
];
