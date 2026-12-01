import Brand from '../models/Brand.js';
import BrandMention from '../models/BrandMention.js';
import Organization from '../models/Organization.js';

const CACHE_TTL_MS = 30 * 1000;
const REFRESH_COOLDOWN_MS = 5 * 1000;
const DEFAULT_DAYS = 30;
const MIN_DAYS = 7;
const MAX_DAYS = 90;

const cacheStore = new Map();
let lastForcedRefreshAt = 0;

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const PHONE_PATTERN = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}/g;
const URL_QUERY_TOKEN_PATTERN = /(https?:\/\/[^\s?]+)\?[^\s]+/gi;

const PLATFORM_LABELS = {
  twitter: 'X / Social',
  x: 'X / Social',
  google_reviews: 'Google Reviews',
  news: 'News & Web',
  local_news: 'News & Web',
  regional_news: 'News & Web',
  rss: 'News & Web',
  web: 'News & Web',
  regional_blogs: 'Blogs & Forums',
  reddit: 'Reddit',
  youtube: 'YouTube',
  custom: 'Direct Feedback',
};

export const sanitizePublicText = (value, maxLength = 220) => {
  if (!value || typeof value !== 'string') return '';
  const cleaned = value
    .replace(JWT_PATTERN, '[redacted]')
    .replace(EMAIL_PATTERN, '[redacted]')
    .replace(PHONE_PATTERN, '[redacted]')
    .replace(URL_QUERY_TOKEN_PATTERN, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
};

export const sanitizePublicAuthor = (author, source) => {
  const cleaned = sanitizePublicText(String(author || ''), 60);
  if (!cleaned || cleaned === '[redacted]' || cleaned.toLowerCase() === 'anonymous') {
    return 'Public Contributor';
  }
  const mediaSources = new Set(['news', 'local_news', 'regional_news', 'rss']);
  if (mediaSources.has(source)) {
    return cleaned;
  }
  if (cleaned.startsWith('@')) {
    const raw = cleaned.slice(1);
    return raw.length > 3 ? `@${raw.slice(0, 2)}***${raw.slice(-1)}` : '@member';
  }
  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
  }
  return parts[0].length > 2 ? `${parts[0].slice(0, 2)}***` : 'Contributor';
};

const computeHealthScore = ({ positive, neutral, negative }) => {
  const total = positive + neutral + negative;
  if (total === 0) return 0;
  const raw = ((positive * 100 + neutral * 55 + negative * 10) / total);
  return Math.max(0, Math.min(100, Math.round(raw)));
};

export const clearPublicStatsCache = () => {
  cacheStore.clear();
  lastForcedRefreshAt = 0;
};

/**
 * Computes sanitized, aggregate-only public BrandPulse intelligence metrics.
 * Only inspects records explicitly marked `isPublic: true` (or inside an explicitly
 * configured public showcase organization) so private tenant records never leak.
 */
export const getPublicStats = async (options = {}, deps = {}) => {
  const { days: rawDays = DEFAULT_DAYS, forceRefresh = false } = options;
  const days = Math.max(MIN_DAYS, Math.min(MAX_DAYS, Number.parseInt(rawDays, 10) || DEFAULT_DAYS));

  const BrandModel = deps.Brand || Brand;
  const MentionModel = deps.BrandMention || BrandMention;
  const OrganizationModel = deps.Organization || Organization;

  const cacheKey = `days:${days}`;
  const nowMs = Date.now();
  const cachedEntry = cacheStore.get(cacheKey);

  if (cachedEntry) {
    const ageMs = nowMs - cachedEntry.cachedAtMs;
    const withinCooldown = forceRefresh && nowMs - lastForcedRefreshAt < REFRESH_COOLDOWN_MS;
    if ((!forceRefresh || withinCooldown) && ageMs < CACHE_TTL_MS) {
      return {
        ...cachedEntry.data,
        cached: true,
      };
    }
  }

  if (forceRefresh) {
    lastForcedRefreshAt = nowMs;
  }

  // 1. Identify explicitly public showcase organizations (e.g., isPublic === true or env slug)
  const showcaseSlug = (process.env.PUBLIC_SHOWCASE_ORG_SLUG || '').trim().toLowerCase();
  const orgOrConditions = [{ isPublic: true }];
  if (showcaseSlug) {
    orgOrConditions.push({ slug: showcaseSlug });
  }

  const publicOrgs = await OrganizationModel.find({
    isDeleted: false,
    $or: orgOrConditions,
  })
    .select('_id')
    .lean();

  const publicOrgIds = publicOrgs.map((org) => org._id);

  // 2. Identify explicitly public monitored brands only
  const brandOrConditions = [{ isPublic: true }];
  if (publicOrgIds.length > 0) {
    brandOrConditions.push({ organization: { $in: publicOrgIds } });
  }

  const publicBrands = await BrandModel.find({
    isDeleted: false,
    $or: brandOrConditions,
  })
    .select('name industry city state country')
    .lean();

  const publicBrandIds = publicBrands.map((b) => b._id);

  // 3. Strictly filter mentions to public-eligible documents only
  const mentionOrConditions = [{ isPublic: true }];
  if (publicBrandIds.length > 0) {
    mentionOrConditions.push({ brand: { $in: publicBrandIds } });
  }

  const baseMentionMatch = {
    isDeleted: false,
    $or: mentionOrConditions,
  };

  const windowStart = new Date(nowMs - days * 24 * 60 * 60 * 1000);
  const windowMatch = {
    ...baseMentionMatch,
    publishedAt: { $gte: windowStart },
  };

  const [
    sentimentAgg,
    platformAgg,
    timelineAgg,
    brandBreakdownAgg,
    topicAgg,
    recentMentionDocs,
  ] = await Promise.all([
    MentionModel.aggregate([
      { $match: baseMentionMatch },
      {
        $group: {
          _id: '$sentiment',
          count: { $sum: 1 },
          earliest: { $min: '$publishedAt' },
          latest: { $max: '$publishedAt' },
        },
      },
    ]),
    MentionModel.aggregate([
      { $match: baseMentionMatch },
      {
        $group: {
          _id: '$source',
          positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
          neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'neutral'] }, 1, 0] } },
          negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
    ]),
    MentionModel.aggregate([
      { $match: windowMatch },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$publishedAt' },
          },
          positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
          neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'neutral'] }, 1, 0] } },
          negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    publicBrandIds.length > 0
      ? MentionModel.aggregate([
          {
            $match: {
              isDeleted: false,
              brand: { $in: publicBrandIds },
            },
          },
          {
            $group: {
              _id: '$brand',
              positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
              neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'neutral'] }, 1, 0] } },
              negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
              total: { $sum: 1 },
            },
          },
          { $sort: { total: -1 } },
          { $limit: 4 },
        ])
      : Promise.resolve([]),
    MentionModel.aggregate([
      { $match: baseMentionMatch },
      { $unwind: { path: '$aiAnalysis.keyThemes', preserveNullAndEmptyArrays: false } },
      {
        $group: {
          _id: '$aiAnalysis.keyThemes',
          mentions: { $sum: 1 },
          positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
          negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
        },
      },
      { $sort: { mentions: -1 } },
      { $limit: 6 },
    ]),
    MentionModel.find(baseMentionMatch)
      .sort({ publishedAt: -1 })
      .limit(6)
      .select('source content author sentiment publishedAt location.city location.state aiAnalysis.keyThemes')
      .lean(),
  ]);

  let positiveMentions = 0;
  let neutralMentions = 0;
  let negativeMentions = 0;
  let minDate = null;
  let maxDate = null;

  for (const bucket of sentimentAgg) {
    if (bucket._id === 'positive') positiveMentions = bucket.count || 0;
    else if (bucket._id === 'neutral') neutralMentions = bucket.count || 0;
    else if (bucket._id === 'negative') negativeMentions = bucket.count || 0;

    if (bucket.earliest && (!minDate || new Date(bucket.earliest) < minDate)) {
      minDate = new Date(bucket.earliest);
    }
    if (bucket.latest && (!maxDate || new Date(bucket.latest) > maxDate)) {
      maxDate = new Date(bucket.latest);
    }
  }

  const totalMentions = positiveMentions + neutralMentions + negativeMentions;
  const brandHealthScore = computeHealthScore({
    positive: positiveMentions,
    neutral: neutralMentions,
    negative: negativeMentions,
  });

  const positivePct = totalMentions > 0 ? Number(((positiveMentions / totalMentions) * 100).toFixed(1)) : 0;
  const neutralPct = totalMentions > 0 ? Number(((neutralMentions / totalMentions) * 100).toFixed(1)) : 0;
  const negativePct = totalMentions > 0 ? Number(((negativeMentions / totalMentions) * 100).toFixed(1)) : 0;

  // Group sources cleanly into public display categories
  const platformMap = new Map();
  for (const row of platformAgg) {
    const label = PLATFORM_LABELS[row._id] || 'Web & Social';
    const existing = platformMap.get(label) || {
      platform: label,
      positive: 0,
      neutral: 0,
      negative: 0,
      total: 0,
    };
    existing.positive += row.positive || 0;
    existing.neutral += row.neutral || 0;
    existing.negative += row.negative || 0;
    existing.total += row.total || 0;
    platformMap.set(label, existing);
  }
  const platformBreakdown = Array.from(platformMap.values()).sort((a, b) => b.total - a.total);

  // Format sentiment timeline with short axis label
  const sentimentTrends = timelineAgg.map((entry) => {
    const dateObj = new Date(`${entry._id}T00:00:00Z`);
    const label = Number.isNaN(dateObj.getTime())
      ? entry._id
      : dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return {
      date: entry._id,
      label,
      positive: entry.positive || 0,
      neutral: entry.neutral || 0,
      negative: entry.negative || 0,
      total: entry.total || 0,
      healthScore: computeHealthScore({
        positive: entry.positive || 0,
        neutral: entry.neutral || 0,
        negative: entry.negative || 0,
      }),
    };
  });

  // Format public brand distribution (strictly from publicBrands)
  const brandById = new Map(publicBrands.map((b) => [String(b._id), b]));
  const totalBrandMentions = brandBreakdownAgg.reduce((acc, row) => acc + (row.total || 0), 0);
  const topBrands = brandBreakdownAgg
    .map((row) => {
      const brandDoc = brandById.get(String(row._id));
      if (!brandDoc) return null;
      const tot = row.total || 0;
      const pos = row.positive || 0;
      const neu = row.neutral || 0;
      const neg = row.negative || 0;
      return {
        name: sanitizePublicText(brandDoc.name, 48),
        industry: sanitizePublicText(brandDoc.industry || 'General', 36),
        mentions: tot,
        sharePct: totalBrandMentions > 0 ? Math.round((tot / totalBrandMentions) * 100) : 0,
        positivePct: tot > 0 ? Math.round((pos / tot) * 100) : 0,
        neutralPct: tot > 0 ? Math.round((neu / tot) * 100) : 0,
        negativePct: tot > 0 ? Math.round((neg / tot) * 100) : 0,
        healthScore: computeHealthScore({ positive: pos, neutral: neu, negative: neg }),
      };
    })
    .filter(Boolean);

  // Topics extracted from keyThemes
  const topTopics = topicAgg
    .map((t) => {
      const topicName = sanitizePublicText(String(t._id || ''), 40);
      if (!topicName) return null;
      const sentiment =
        t.negative > t.positive
          ? 'negative'
          : t.positive > t.negative
          ? 'positive'
          : 'neutral';
      return {
        topic: topicName,
        mentions: t.mentions || 0,
        sentiment,
      };
    })
    .filter(Boolean);

  // Recent sanitized public mention excerpts (no IDs, no emails, no raw tokens)
  const recentMentions = recentMentionDocs.map((doc, idx) => {
    const city = sanitizePublicText(doc.location?.city || '', 32);
    const state = sanitizePublicText(doc.location?.state || '', 32);
    const locationLabel = city && state ? `${city}, ${state}` : city || state || 'Public Web';
    const primaryTag = sanitizePublicText(doc.aiAnalysis?.keyThemes?.[0] || '', 32);
    return {
      key: `pub-${idx}-${new Date(doc.publishedAt || nowMs).getTime()}`,
      authorLabel: sanitizePublicAuthor(doc.author, doc.source),
      platform: PLATFORM_LABELS[doc.source] || 'Public Web',
      location: locationLabel,
      sentiment: doc.sentiment || 'neutral',
      excerpt: sanitizePublicText(doc.content, 170),
      tag: primaryTag || 'Public Signal',
      publishedAt: doc.publishedAt ? new Date(doc.publishedAt).toISOString() : null,
    };
  });

  const payload = {
    hasData: totalMentions > 0 || publicBrands.length > 0,
    hasSufficientTrendHistory: sentimentTrends.length >= 2,
    datasetScope: 'public_aggregate',
    monitoredBrandsCount: publicBrands.length,
    totalMentions,
    positiveMentions,
    neutralMentions,
    negativeMentions,
    sentimentDistribution: {
      positivePct,
      neutralPct,
      negativePct,
      brandHealthScore,
    },
    sentimentTrends,
    platformBreakdown,
    topBrands,
    topTopics,
    recentMentions,
    dateRange: {
      days,
      from: minDate ? minDate.toISOString() : null,
      to: maxDate ? maxDate.toISOString() : null,
    },
    fetchedAt: new Date(nowMs).toISOString(),
    cached: false,
  };

  cacheStore.set(cacheKey, {
    cachedAtMs: nowMs,
    data: payload,
  });

  return payload;
};
