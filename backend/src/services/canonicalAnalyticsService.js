import Brand from '../models/Brand.js';
import BrandMention from '../models/BrandMention.js';
import NewsArticle from '../models/NewsArticle.js';
import DetectedIssue from '../models/DetectedIssue.js';
import ProactiveBriefing from '../models/ProactiveBriefing.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';

export const normalizeDateRangeKey = (range = '7d') => {
  const clean = String(range || '7d').toLowerCase().trim();
  if (clean === '24h' || clean === 'today' || clean === '1d') return '24h';
  if (clean === '30d' || clean === '30days') return '30d';
  if (clean === '90d') return '90d';
  if (clean === 'all') return 'all';
  return '7d';
};

export const getDateCutoff = (dateRange = '7d') => {
  const norm = normalizeDateRangeKey(dateRange);
  if (norm === '24h') return new Date(Date.now() - 24 * 60 * 60 * 1000);
  if (norm === '7d') return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  if (norm === '30d') return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  if (norm === '90d') return new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  return new Date(0);
};

const ANALYTICS_CACHE_TTL_MS = 15 * 1000;
const analyticsCache = new Map();
const analyticsInFlight = new Map();

/**
 * Invalidates cached ProactiveBriefing docs and analytics micro-cache cleanly when brand mentions or news update.
 */
export const invalidateBrandBriefingCache = async (brandId) => {
  if (!brandId) return;
  const prefix = `${String(brandId)}:`;
  for (const key of analyticsCache.keys()) {
    if (key.startsWith(prefix)) {
      analyticsCache.delete(key);
    }
  }
  await ProactiveBriefing.deleteMany({ brand: brandId }).catch(() => {});
};

/**
 * Computes canonical, non-double-counted brand intelligence metrics across
 * BrandMention and NewsArticle using identical eligibility, window, and polarity rules.
 */
export const getCanonicalBrandAnalytics = async ({
  brandId,
  brandDoc = null,
  dateRange = '7d',
  city = '',
}) => {
  const normRange = normalizeDateRangeKey(dateRange);
  const cacheKey = `${String(brandId)}:${normRange}:${String(city || '').trim().toLowerCase()}`;

  const cached = analyticsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  if (analyticsInFlight.has(cacheKey)) {
    return analyticsInFlight.get(cacheKey);
  }

  const computePromise = computeCanonicalBrandAnalytics({
    brandId,
    brandDoc,
    normRange,
    city,
  })
    .then((result) => {
      if (result) {
        if (analyticsCache.size > 200) {
          const oldestKey = analyticsCache.keys().next().value;
          analyticsCache.delete(oldestKey);
        }
        analyticsCache.set(cacheKey, { expiresAt: Date.now() + ANALYTICS_CACHE_TTL_MS, data: result });
      }
      return result;
    })
    .finally(() => {
      analyticsInFlight.delete(cacheKey);
    });

  analyticsInFlight.set(cacheKey, computePromise);
  return computePromise;
};

const computeCanonicalBrandAnalytics = async ({
  brandId,
  brandDoc = null,
  normRange = '7d',
  city = '',
}) => {
  const cutoff = getDateCutoff(normRange);

  const brand =
    brandDoc || (await Brand.findById(brandId).select('_id name organization lastSyncedAt').lean());
  if (!brand) {
    return null;
  }

  const mentionMatch = buildRealMentionFilter({
    brand: brand._id,
    source: { $ne: 'google_reviews' },
    ...(normRange !== 'all' ? { publishedAt: { $gte: cutoff } } : {}),
  });

  const newsMatch = {
    brandId: brand._id,
    isRelevant: { $ne: false },
    ...(normRange !== 'all' ? { publishedAt: { $gte: cutoff } } : {}),
  };

  const [rawMentions, rawArticles, openIssues] = await Promise.all([
    BrandMention.find(mentionMatch)
      .select(
        '_id source sentiment language location.city location.state location.region city state priority severity complaintCategory aiTopics topics aiAnalysis.keyThemes content aiSummary summary publishedAt createdAt analysisStatus url sourceUrl'
      )
      .sort({ publishedAt: -1 })
      .lean(),
    NewsArticle.find(newsMatch)
      .select(
        '_id title description publisherName source sentiment riskLevel topics aiSummary publishedAt createdAt analysisStatus url normalizedUrl normalizedTitle'
      )
      .sort({ publishedAt: -1 })
      .lean(),
    DetectedIssue.find({
      brand: brand._id,
      status: { $in: ['open', 'acknowledged', 'investigating'] },
    })
      .select('_id severity latestActivityAt')
      .sort({ latestActivityAt: -1 })
      .lean(),
  ]);

  // Deduplicate news articles already mirrored into BrandMention so news is NEVER counted twice
  const articleUrls = new Set(
    rawArticles.map((a) => String(a.url || a.normalizedUrl || '').trim().toLowerCase()).filter(Boolean)
  );
  const articleTitles = new Set(
    rawArticles.map((a) => String(a.normalizedTitle || a.title || '').trim().toLowerCase()).filter(Boolean)
  );

  const unifiedRecords = [];

  for (const m of rawMentions) {
    const mUrl = String(m.sourceUrl || m.url || '').trim().toLowerCase();
    const mContent = String(m.content || '').trim().toLowerCase();
    if (m.source === 'news' && ((mUrl && articleUrls.has(mUrl)) || (mContent && articleTitles.has(mContent)))) {
      continue;
    }

    const mCity = m.location?.city || m.city || 'Unknown';
    if (city && mCity !== city) continue;

    const isAnalyzed = m.analysisStatus !== 'pending' && m.analysisStatus !== 'failed';
    unifiedRecords.push({
      id: String(m._id),
      kind: 'mention',
      source: m.source || 'custom',
      sentiment: m.sentiment || 'neutral',
      isAnalyzed,
      language: m.language || 'English',
      city: mCity,
      state: m.location?.state || m.state || 'Unknown',
      region: m.location?.region || 'Unknown',
      priority: m.priority || m.severity || 'low',
      complaintCategory: m.complaintCategory || 'None',
      topics: [...(m.aiTopics || []), ...(m.topics || []), ...(m.aiAnalysis?.keyThemes || [])],
      content: m.content || '',
      summary: m.aiSummary || m.summary || '',
      publishedAt: m.publishedAt || m.createdAt || new Date(),
    });
  }

  for (const a of rawArticles) {
    if (city) {
      // Only include articles under city filter if city name explicitly appears in title/summary
      const textBlob = `${a.title || ''} ${a.description || ''}`.toLowerCase();
      if (!textBlob.includes(city.toLowerCase())) continue;
    }

    const isAnalyzed = a.analysisStatus === 'completed';
    unifiedRecords.push({
      id: String(a._id),
      kind: 'news',
      source: 'news',
      sentiment: a.sentiment || 'neutral',
      isAnalyzed,
      language: a.language || 'English',
      city: 'Unknown',
      state: 'Unknown',
      region: 'Unknown',
      priority: a.riskLevel === 'Critical' ? 'critical' : a.riskLevel === 'High' ? 'high' : 'low',
      complaintCategory: 'None',
      topics: Array.isArray(a.topics) ? a.topics : [],
      content: a.title || '',
      summary: a.aiSummary || a.description || '',
      publishedAt: a.publishedAt || a.createdAt || new Date(),
      url: a.url,
      publisher: a.publisherName || a.source || 'News',
      riskLevel: a.riskLevel || 'Low',
    });
  }

  const sentimentBreakdown = { positive: 0, neutral: 0, negative: 0 };
  const sourceBreakdown = {};
  const languageBreakdown = {};
  const complaintMap = {};
  const topicCounts = new Map();
  const cityWise = {};
  let analyzedCount = 0;
  let unanalyzedCount = 0;

  // Timeline setup matching requested range cleanly
  const timelineDays = normRange === '24h' ? 1 : normRange === '30d' ? 30 : normRange === '90d' ? 90 : 7;
  const timeline = {};
  for (let i = timelineDays - 1; i >= 0; i -= 1) {
    const dStr = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    timeline[dStr] = { positive: 0, neutral: 0, negative: 0, total: 0 };
  }

  for (const rec of unifiedRecords) {
    sourceBreakdown[rec.source] = (sourceBreakdown[rec.source] || 0) + 1;
    languageBreakdown[rec.language] = (languageBreakdown[rec.language] || 0) + 1;

    if (rec.isAnalyzed && sentimentBreakdown[rec.sentiment] !== undefined) {
      sentimentBreakdown[rec.sentiment] += 1;
      analyzedCount += 1;
    } else {
      unanalyzedCount += 1;
    }

    if (rec.complaintCategory && rec.complaintCategory !== 'None') {
      complaintMap[rec.complaintCategory] = (complaintMap[rec.complaintCategory] || 0) + 1;
    }

    for (const t of rec.topics) {
      const cleanT = String(t || '').trim();
      if (cleanT && cleanT.length <= 45 && !/^fallback/i.test(cleanT)) {
        topicCounts.set(cleanT, (topicCounts.get(cleanT) || 0) + 1);
      }
    }

    const dStr = new Date(rec.publishedAt).toISOString().split('T')[0];
    if (normRange === 'all' && !timeline[dStr]) {
      timeline[dStr] = { positive: 0, neutral: 0, negative: 0, total: 0 };
    }
    if (timeline[dStr]) {
      if (rec.isAnalyzed && timeline[dStr][rec.sentiment] !== undefined) {
        timeline[dStr][rec.sentiment] += 1;
      }
      timeline[dStr].total += 1;
    }

    if (rec.city && rec.city !== 'Unknown') {
      if (!cityWise[rec.city]) {
        cityWise[rec.city] = {
          city: rec.city,
          state: rec.state,
          region: rec.region,
          positive: 0,
          neutral: 0,
          negative: 0,
          total: 0,
          alertsCount: 0,
        };
      }
      cityWise[rec.city].total += 1;
      if (rec.isAnalyzed && cityWise[rec.city][rec.sentiment] !== undefined) {
        cityWise[rec.city][rec.sentiment] += 1;
      }
      if (rec.priority === 'critical' || rec.priority === 'high' || rec.sentiment === 'negative') {
        cityWise[rec.city].alertsCount += 1;
      }
    }
  }

  const pos = sentimentBreakdown.positive;
  const neg = sentimentBreakdown.negative;
  const avgPolarity = analyzedCount > 0 ? (pos - neg) / analyzedCount : 0;
  const brandHealthScore = analyzedCount > 0 ? Math.round(((avgPolarity + 1) / 2) * 100) : null;

  const timelineData = Object.keys(timeline)
    .sort()
    .map((date) => ({ date, ...timeline[date] }));

  const cityWiseStats = Object.values(cityWise).map((c) => {
    const cAnalyzed = c.positive + c.neutral + c.negative;
    const cPol = cAnalyzed > 0 ? (c.positive - c.negative) / cAnalyzed : 0;
    const cScore = cAnalyzed > 0 ? Math.round(((cPol + 1) / 2) * 100) : null;
    return {
      ...c,
      sentimentBreakdown: { positive: c.positive, neutral: c.neutral, negative: c.negative },
      averageSentimentScore: Number(cPol.toFixed(2)),
      reputationScore: cScore,
      totalMentions: c.total,
    };
  });

  const topTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([topic, mentions]) => ({ topic, mentions }));

  const complaintCategories = Object.entries(complaintMap)
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  return {
    brandId: String(brand._id),
    brandName: brand.name,
    dateRange: normRange,
    cityFilter: city || null,
    totalMentions: unifiedRecords.length,
    mentionsCount: unifiedRecords.filter((r) => r.kind === 'mention').length,
    newsCount: unifiedRecords.filter((r) => r.kind === 'news').length,
    analyzedCount,
    unanalyzedCount,
    averageSentimentScore: analyzedCount > 0 ? Number(avgPolarity.toFixed(2)) : null,
    brandHealthScore,
    sentimentBreakdown,
    sourceBreakdown,
    languageBreakdown,
    timeline: timelineData,
    cityWiseStats,
    topTopics,
    complaintCategories,
    openIssuesCount: openIssues.length,
    openHighIssuesCount: openIssues.filter((i) => i.severity === 'high' || i.severity === 'critical').length,
    lastSyncedAt: brand.lastSyncedAt || null,
    computedAt: new Date().toISOString(),
  };
};
