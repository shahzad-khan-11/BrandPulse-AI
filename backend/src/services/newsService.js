import axios from 'axios';
import logger from '../config/logger.js';
import NewsArticle from '../models/NewsArticle.js';
import NewsAnalysis from '../models/NewsAnalysis.js';
import BrandMention from '../models/BrandMention.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { geminiQueue } from '../utils/geminiQueue.js';
import { analyzeNewsArticleBatch, analyzeNewsArticles } from './geminiService.js';
import { resolveLocationForMention } from './locationService.js';
import { calculateBrandInsights } from './insightService.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';

const inFlightBrandSyncs = new Map();

const NEWS_API_BASE_URL = process.env.NEWS_API_BASE_URL || 'https://newsapi.org/v2';
const TIMEOUT_MS = 12000;
const RSS_TIMEOUT_MS = 9000;
const NEWSROOM_TIMEOUT_MS = 3500;
const MAX_RETRIES = 2;
const CACHE_TTL_MS = 15 * 60 * 1000;
const CONFIDENCE_THRESHOLD = 75;
const GEMINI_BATCH_SIZE = 8;
const MAX_ARTICLES_PER_SYNC = 24;

const DATE_RANGE_DAYS = {
  '24h': 1,
  '7d': 7,
  '30d': 30,
  all: null,
};

let _genAI = null;
const getGenAIClient = () => {
  if (!_genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY environment variable is missing.');
    _genAI = new GoogleGenerativeAI(apiKey);
  }
  return _genAI;
};

// ─── Text, URL & XML Helpers ──────────────────────────────────────────────────

const decodeEntities = (str = '') =>
  String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const normalizeArticleUrl = (rawUrl = '') => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed === '#') return '';
  try {
    const parsed = new URL(trimmed);
    const paramsToDrop = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'oc'];
    paramsToDrop.forEach((p) => parsed.searchParams.delete(p));
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return trimmed.toLowerCase();
  }
};

export const normalizeTitleKey = (title = '') =>
  String(title || '')
    .toLowerCase()
    .replace(/\s+-\s+[^-]+$/, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 120);

export const extractDomain = (rawUrl = '') => {
  try {
    const u = new URL(rawUrl);
    return u.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
};

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const GENERIC_KEYWORDS = new Set([
  'bank',
  'story',
  'reels',
  'fridge',
  'app',
  'news',
  'india',
  'tech',
  'service',
  'product',
  'company',
  'brand',
  'online',
  'store',
  'cloud',
]);

const buildBrandTerms = (brandDocOrName) => {
  if (typeof brandDocOrName === 'string') {
    return [brandDocOrName.trim()].filter(Boolean);
  }
  const name = (brandDocOrName?.name || '').trim();
  const keywords = Array.isArray(brandDocOrName?.keywords) ? brandDocOrName.keywords : [];
  const nameLower = name.toLowerCase();
  // Only include secondary keywords that explicitly reference the brand (e.g. "Tata EV")
  const brandSpecificKeywords = keywords
    .map((k) => String(k || '').replace(/^#/, '').trim())
    .filter(
      (k) =>
        k.length >= 3 &&
        k.toLowerCase() !== nameLower &&
        !GENERIC_KEYWORDS.has(k.toLowerCase()) &&
        k.toLowerCase().includes(nameLower)
    )
    .slice(0, 2);
  return [name, ...brandSpecificKeywords].filter(Boolean);
};

const buildSearchQuery = (brandDocOrName) => {
  const name =
    typeof brandDocOrName === 'string'
      ? brandDocOrName.trim()
      : (brandDocOrName?.name || '').trim();
  if (!name) return '';
  const terms = buildBrandTerms(brandDocOrName);
  if (terms.length <= 1) {
    return `"${name}"`;
  }
  const extras = terms
    .slice(1, 3)
    .map((t) => `"${t}"`)
    .join(' OR ');
  return `"${name}" OR ${extras}`;
};

const matchesBrandContext = (textBlob, brandTerms) => {
  const raw = String(textBlob || '');
  if (!raw) return false;
  return brandTerms.some((term) => {
    const clean = term.trim();
    if (!clean) return false;
    if (clean.length <= 3) {
      // Short acronyms like "LG": require whole word boundaries
      const re = new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i');
      return re.test(raw);
    }
    const re = new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i');
    return re.test(raw);
  });
};

const isWithinDateWindow = (publishedAt, dateRange) => {
  const days = DATE_RANGE_DAYS[dateRange];
  if (!days) return true;
  const pubMs = new Date(publishedAt).getTime();
  if (Number.isNaN(pubMs)) return false;
  const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;
  return pubMs >= cutoffMs;
};

const fetchWithRetry = async (url, params, timeout = TIMEOUT_MS, attempt = 1) => {
  try {
    const response = await axios.get(url, { params, timeout });
    return response.data;
  } catch (err) {
    const statusCode = err.response?.status;
    if (statusCode === 401 || statusCode === 426 || statusCode === 429) {
      throw err;
    }
    logger.warn(`[News Service] Fetch attempt ${attempt} failed for ${url}: ${err.message}`);
    if (attempt < MAX_RETRIES) {
      await new Promise((r) => setTimeout(r, 500 * attempt));
      return fetchWithRetry(url, params, timeout, attempt + 1);
    }
    throw err;
  }
};

// ─── Provider 1: NewsAPI ───────────────────────────────────────────────────────

const fetchFromNewsAPI = async (brandDocOrName, dateRange = '7d', pageSize = 20) => {
  const newsApiKey = process.env.NEWS_API_KEY;
  if (
    !newsApiKey ||
    newsApiKey.trim() === '' ||
    newsApiKey === 'PLACEHOLDER' ||
    newsApiKey.startsWith('your_')
  ) {
    return {
      provider: 'NewsAPI',
      status: 'unconfigured',
      message: 'NEWS_API_KEY is missing or unconfigured in environment variables.',
      articles: [],
    };
  }

  const query = buildSearchQuery(brandDocOrName);
  const days = DATE_RANGE_DAYS[dateRange];
  const effectiveDays = days ? Math.min(days, 29) : 29; // NewsAPI developer tier allows up to 1 month lookback
  const fromIso = new Date(Date.now() - effectiveDays * 24 * 60 * 60 * 1000).toISOString();

  try {
    const data = await fetchWithRetry(`${NEWS_API_BASE_URL}/everything`, {
      q: query,
      from: fromIso,
      language: 'en',
      sortBy: 'publishedAt',
      pageSize: Math.min(Math.max(pageSize, 10), 25),
      apiKey: newsApiKey,
    });

    if (data?.status !== 'ok') {
      return {
        provider: 'NewsAPI',
        status: 'error',
        message: data?.message || 'Unexpected NewsAPI response.',
        articles: [],
      };
    }

    const raw = Array.isArray(data.articles) ? data.articles : [];
    const articles = raw
      .filter((art) => {
        const title = (art?.title || '').trim();
        const url = (art?.url || '').trim();
        return (
          title.length >= 12 &&
          url.startsWith('http') &&
          !title.toLowerCase().includes('[removed]') &&
          !(art?.description || '').toLowerCase().includes('[removed]')
        );
      })
      .map((art) => {
        const cleanUrl = art.url.trim();
        const publisherName = (art.source?.name || extractDomain(cleanUrl) || 'News Publisher').trim();
        return {
          title: art.title.trim(),
          description: decodeEntities(art.description || ''),
          contentSnippet: decodeEntities(art.content || '').replace(/\[\+\d+\s+chars\]$/, '').trim(),
          publisherName,
          publisherDomain: extractDomain(cleanUrl),
          retrievalProvider: 'NewsAPI',
          author: (art.author || '').trim(),
          url: cleanUrl,
          image: (art.urlToImage || '').trim(),
          publishedAt: art.publishedAt ? new Date(art.publishedAt) : new Date(),
          language: 'en',
        };
      });

    return {
      provider: 'NewsAPI',
      status: 'connected',
      fetchedCount: articles.length,
      articles,
    };
  } catch (err) {
    const httpStatus = err.response?.status;
    const isRateLimit = httpStatus === 429;
    const status = httpStatus === 401 ? 'auth_error' : isRateLimit ? 'rate_limited' : 'error';
    const message =
      err.response?.data?.message ||
      (isRateLimit
        ? 'NewsAPI rate limit reached for this interval.'
        : 'Unable to reach NewsAPI right now.');
    logger.warn(`[News Service] NewsAPI failed (${status}): ${message}`);
    return {
      provider: 'NewsAPI',
      status,
      message,
      fetchedCount: 0,
      articles: [],
    };
  }
};

// ─── Provider 2: Google News RSS (Public RSS Feed) ─────────────────────────────

const parseRssXmlItems = (xmlString = '', retrievalProvider = 'Google News RSS') => {
  const itemMatches = String(xmlString).match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
  const parsed = [];

  for (const block of itemMatches) {
    const rawTitle = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
    const rawLink = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || '';
    const rawPubDate = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] || '';
    const rawDesc = block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || '';
    const sourceMatch = block.match(/<source(?:\s+url="([^"]*)")?[^>]*>([\s\S]*?)<\/source>/i);

    let title = decodeEntities(rawTitle);
    const link = decodeEntities(rawLink);
    const publisherName = sourceMatch ? decodeEntities(sourceMatch[2]) : extractDomain(link) || 'News Feed';
    const sourceUrl = sourceMatch?.[1] || '';

    // Google News appends " - Publisher" to headlines; strip cleanly for display
    if (publisherName && title.endsWith(` - ${publisherName}`)) {
      title = title.slice(0, title.length - ` - ${publisherName}`.length).trim();
    }

    let description = decodeEntities(rawDesc);
    // Google News RSS descriptions often duplicate "<headline> <publisherName>" inside <a> tags
    if (
      description &&
      (description.toLowerCase().startsWith(title.toLowerCase().slice(0, 35)) ||
        description.toLowerCase() === `${title.toLowerCase()} ${publisherName.toLowerCase()}`)
    ) {
      description = '';
    }

    if (!title || title.length < 12 || !link.startsWith('http')) continue;

    const publishedAt = rawPubDate ? new Date(rawPubDate) : new Date();
    const publisherDomain = extractDomain(sourceUrl) || extractDomain(link);

    parsed.push({
      title,
      description,
      contentSnippet: '',
      publisherName,
      publisherDomain,
      retrievalProvider,
      author: '',
      url: link,
      image: '',
      publishedAt: Number.isNaN(publishedAt.getTime()) ? new Date() : publishedAt,
      language: 'en',
    });
  }

  return parsed;
};

const fetchFromGoogleNewsRSS = async (brandDocOrName, dateRange = '7d') => {
  const brandName =
    typeof brandDocOrName === 'string'
      ? brandDocOrName.trim()
      : (brandDocOrName?.name || '').trim();
  const days = DATE_RANGE_DAYS[dateRange];
  const whenQualifier = days ? ` when:${days}d` : '';
  const query = `${brandName}${whenQualifier}`;

  try {
    const response = await axios.get('https://news.google.com/rss/search', {
      params: { q: query, hl: 'en-IN', gl: 'IN', ceid: 'IN:en' },
      timeout: RSS_TIMEOUT_MS,
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });

    const items = parseRssXmlItems(response.data, 'Google News RSS').slice(0, 30);
    return {
      provider: 'Google News RSS',
      status: 'connected',
      fetchedCount: items.length,
      articles: items,
    };
  } catch (err) {
    logger.warn(`[News Service] Google News RSS failed: ${err.message}`);
    return {
      provider: 'Google News RSS',
      status: 'error',
      message: 'Google News RSS feed could not be reached.',
      fetchedCount: 0,
      articles: [],
    };
  }
};

// ─── Provider 3: Official Brand Newsroom RSS (if brand website has RSS/Atom) ─

const fetchFromOfficialNewsroomRSS = async (brandDocOrName) => {
  if (!brandDocOrName || typeof brandDocOrName === 'string' || !brandDocOrName.website) {
    return {
      provider: 'Official Newsroom RSS',
      status: 'skipped',
      fetchedCount: 0,
      articles: [],
    };
  }

  const rawWebsite = String(brandDocOrName.website).trim();
  let origin;
  try {
    const u = new URL(/^https?:\/\//i.test(rawWebsite) ? rawWebsite : `https://${rawWebsite}`);
    origin = u.origin;
  } catch {
    return {
      provider: 'Official Newsroom RSS',
      status: 'skipped',
      fetchedCount: 0,
      articles: [],
    };
  }

  const candidateFeeds = [
    `${origin}/feed`,
    `${origin}/rss`,
    `${origin}/rss.xml`,
    `${origin}/feed.xml`,
  ];

  // Probe candidate newsroom feeds concurrently so dead paths don't add 4x sequential latency
  const probeResults = await Promise.allSettled(
    candidateFeeds.map(async (feedUrl) => {
      const res = await axios.get(feedUrl, {
        timeout: NEWSROOM_TIMEOUT_MS,
        headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
      });
      const body = typeof res.data === 'string' ? res.data : '';
      if (!body.includes('<rss') && !body.includes('<feed')) {
        throw new Error('Not an RSS/Atom feed');
      }
      const items = parseRssXmlItems(body, 'Official Newsroom RSS').map((item) => ({
        ...item,
        publisherName: brandDocOrName.name || item.publisherName,
        publisherDomain: extractDomain(origin),
      }));
      if (items.length === 0) {
        throw new Error('Empty feed');
      }
      return items.slice(0, 10);
    })
  );

  for (const res of probeResults) {
    if (res.status === 'fulfilled' && res.value.length > 0) {
      return {
        provider: 'Official Newsroom RSS',
        status: 'connected',
        fetchedCount: res.value.length,
        articles: res.value,
      };
    }
  }

  return {
    provider: 'Official Newsroom RSS',
    status: 'unavailable',
    fetchedCount: 0,
    articles: [],
  };
};

// ─── Cross-Provider Merge, Brand Relevance & Deduplication ───────────────────

const mergeAndFilterFetchedArticles = (brandDocOrName, providerResults, dateRange = '7d') => {
  const brandTerms = buildBrandTerms(brandDocOrName);
  const byTitle = new Map();
  const byUrl = new Set();

  // Order providers so NewsAPI (direct publisher URL + image + description) wins dedup ties
  const ordered = [
    ...providerResults.filter((p) => p.provider === 'Official Newsroom RSS'),
    ...providerResults.filter((p) => p.provider === 'NewsAPI'),
    ...providerResults.filter((p) => p.provider === 'Google News RSS'),
  ];

  for (const providerRes of ordered) {
    for (const art of providerRes.articles || []) {
      const normUrl = normalizeArticleUrl(art.url);
      const normTitle = normalizeTitleKey(art.title);
      if (!normUrl || !normTitle) continue;
      if (!isWithinDateWindow(art.publishedAt, dateRange)) continue;

      const textBlob = `${art.title} ${art.description || ''} ${art.contentSnippet || ''}`;
      if (
        providerRes.provider !== 'Official Newsroom RSS' &&
        !matchesBrandContext(textBlob, brandTerms)
      ) {
        continue;
      }

      if (byUrl.has(normUrl) || byTitle.has(normTitle)) continue;

      byUrl.add(normUrl);
      byTitle.set(normTitle, {
        ...art,
        normalizedUrl: normUrl,
        normalizedTitle: normTitle,
      });
    }
  }

  return Array.from(byTitle.values())
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, MAX_ARTICLES_PER_SYNC);
};

// ─── BrandMention Synchronization (Non-Duplicating) ──────────────────────────

const riskToPriority = (riskLevel) => {
  switch (riskLevel) {
    case 'Critical':
      return 'critical';
    case 'High':
      return 'high';
    case 'Medium':
      return 'medium';
    default:
      return 'low';
  }
};

const sentimentToScore = (sentiment) => {
  if (sentiment === 'positive') return 0.72;
  if (sentiment === 'negative') return -0.72;
  return 0.0;
};

const syncArticlesIntoBrandMentions = async (brandDoc, savedOrAnalyzedArticles) => {
  if (!brandDoc?._id || !Array.isArray(savedOrAnalyzedArticles) || savedOrAnalyzedArticles.length === 0) {
    return 0;
  }

  const existingMentions = await BrandMention.find({
    brand: brandDoc._id,
    source: { $in: ['news', 'rss', 'local_news', 'regional_news'] },
    isDeleted: { $ne: true },
  })
    .select('url content')
    .lean();

  const existingUrls = new Set(
    existingMentions.map((m) => normalizeArticleUrl(m.url)).filter(Boolean)
  );
  const existingTitles = new Set(
    existingMentions.map((m) => normalizeTitleKey((m.content || '').split('\n')[0])).filter(Boolean)
  );

  let insertedMentions = 0;

  for (const art of savedOrAnalyzedArticles) {
    if (art.isRelevant === false) continue;

    const normUrl = art.normalizedUrl || normalizeArticleUrl(art.url);
    const normTitle = art.normalizedTitle || normalizeTitleKey(art.title);
    if ((normUrl && existingUrls.has(normUrl)) || (normTitle && existingTitles.has(normTitle))) {
      continue;
    }

    const contentBody = art.description
      ? `${art.title}\n${art.description}`
      : art.title;

    // Resolve geographic metadata only from explicit text cues; never assign brand HQ as article origin
    const locationInfo = resolveLocationForMention(contentBody, 'English', 'news', null);

    const sentiment = art.sentiment || 'neutral';
    const topics = Array.isArray(art.topics) && art.topics.length > 0 ? art.topics : [brandDoc.name];

    await BrandMention.create({
      brand: brandDoc._id,
      source: 'news',
      content: contentBody,
      author: art.publisherName || art.source || 'News Publisher',
      url: art.url,
      publishedAt: art.publishedAt || new Date(),
      sentiment,
      sentimentScore: sentimentToScore(sentiment),
      language: 'English',
      confidence: Number(art.sentimentConfidence) || 0.75,
      emotion: sentiment === 'positive' ? 'optimism' : sentiment === 'negative' ? 'concern' : 'informative',
      summary: art.aiSummary || art.title,
      aiAnalysis: {
        keyThemes: topics,
        emotionalTone:
          sentiment === 'positive' ? 'positive coverage' : sentiment === 'negative' ? 'critical coverage' : 'neutral reporting',
        suggestedAction: art.recommendedAction || 'Monitor ongoing coverage.',
        explanation: art.brandImpact || art.aiReason || 'Real news article synced via News & Media.',
      },
      priority: riskToPriority(art.riskLevel),
      priorityReason: art.brandImpact || '',
      aiClassification: 'GENUINE',
      aiConfidence: Number(art.confidence ? art.confidence / 100 : 0.85),
      location: locationInfo,
      sourcePlatform: art.retrievalProvider || 'News',
      isDemo: false,
      dataSource: 'live',
    });

    if (normUrl) existingUrls.add(normUrl);
    if (normTitle) existingTitles.add(normTitle);
    insertedMentions++;
  }

  return insertedMentions;
};

// ─── Brand-Scoped News Sync, Dedup & Gemini Analysis Orchestrator ──────────────

export const syncAndAnalyzeNewsForBrand = async (params) => {
  const lockKey = String(params?.brandDoc?._id || '');
  if (lockKey && inFlightBrandSyncs.has(lockKey)) {
    return inFlightBrandSyncs.get(lockKey);
  }

  const runPromise = runSyncAndAnalyzeNewsForBrand(params).finally(() => {
    if (lockKey) {
      inFlightBrandSyncs.delete(lockKey);
    }
  });

  if (lockKey) {
    inFlightBrandSyncs.set(lockKey, runPromise);
  }
  return runPromise;
};

const runSyncAndAnalyzeNewsForBrand = async ({
  brandDoc,
  user = null,
  dateRange = '7d',
  force = false,
}) => {
  const now = new Date();
  const brandId = brandDoc._id;
  const brandName = brandDoc.name;
  const organizationId = brandDoc.organization || user?.organization || null;
  const createdById = brandDoc.createdBy || user?._id || null;

  // Check if recent DB cache for this brand & date range is already fresh
  const days = DATE_RANGE_DAYS[dateRange];
  const dateFilterQuery = days
    ? { publishedAt: { $gte: new Date(now.getTime() - days * 24 * 60 * 60 * 1000) } }
    : {};

  if (!force) {
    const latestStored = await NewsArticle.findOne({ brandId, ...dateFilterQuery })
      .sort({ fetchedAt: -1 })
      .lean();
    const existingCount = await NewsArticle.countDocuments({ brandId, ...dateFilterQuery });

    const isFresh =
      latestStored &&
      latestStored.fetchedAt &&
      now.getTime() - new Date(latestStored.fetchedAt).getTime() < CACHE_TTL_MS;

    if (isFresh && existingCount > 0) {
      // Ensure any pending articles get analyzed even on warm cache hit, without re-analyzing completed ones
      const pendingDocs = await NewsArticle.find({
        brandId,
        analysisStatus: { $in: ['pending', 'failed'] },
      })
        .sort({ publishedAt: -1 })
        .limit(GEMINI_BATCH_SIZE)
        .lean();

      let analysisFailures = 0;
      if (pendingDocs.length > 0) {
        const batchRes = await analyzeNewsArticleBatch(brandName, pendingDocs);
        for (let i = 0; i < pendingDocs.length; i++) {
          const doc = pendingDocs[i];
          const verdict = batchRes.resultsByIndex.get(i);
          if (batchRes.ok && verdict) {
            await NewsArticle.updateOne(
              { _id: doc._id },
              { $set: { ...verdict, analyzedAt: new Date(), analysisError: '' } }
            );
          } else {
            analysisFailures++;
            await NewsArticle.updateOne(
              { _id: doc._id },
              {
                $set: {
                  analysisStatus: 'failed',
                  analysisError: batchRes.error || 'Gemini analysis unavailable.',
                },
              }
            );
          }
        }
      }

      const freshArticles = await NewsArticle.find({ brandId, ...dateFilterQuery })
        .sort({ publishedAt: -1 })
        .lean();

      const syncedMentions = await syncArticlesIntoBrandMentions(brandDoc, freshArticles);
      if (syncedMentions > 0) {
        try {
          const allMentions = await BrandMention.find(
        buildRealMentionFilter({ brand: brandId })
      ).lean();
          await calculateBrandInsights(brandId, allMentions, true);
        } catch (err) {
          logger.warn(`[News Service] Insight refresh warning: ${err.message}`);
        }
      }

      return {
        fromCache: true,
        newlyFetched: 0,
        duplicatesSkipped: 0,
        analysisFailures,
        mentionsInserted: syncedMentions,
        lastFetchedAt: latestStored.fetchedAt,
        providers: [],
      };
    }
  }

  // 1. Fetch from multiple providers concurrently
  const providerResults = await Promise.all([
    fetchFromNewsAPI(brandDoc, dateRange, 20),
    fetchFromGoogleNewsRSS(brandDoc, dateRange),
    fetchFromOfficialNewsroomRSS(brandDoc),
  ]);

  const providers = providerResults
    .filter((p) => p.status !== 'skipped')
    .map((p) => ({
      name: p.provider,
      status: p.status,
      fetchedCount: p.fetchedCount || 0,
      message: p.message || null,
    }));

  const mergedCandidates = mergeAndFilterFetchedArticles(brandDoc, providerResults, dateRange);

  // 2. Deduplicate against existing persisted NewsArticle documents for this brand
  const existingDocs = await NewsArticle.find({ brandId })
    .select('normalizedUrl normalizedTitle')
    .lean();

  const existingUrlSet = new Set(existingDocs.map((d) => d.normalizedUrl).filter(Boolean));
  const existingTitleSet = new Set(existingDocs.map((d) => d.normalizedTitle).filter(Boolean));

  const newArticlesToInsert = [];
  let duplicatesSkipped = 0;

  for (const cand of mergedCandidates) {
    if (existingUrlSet.has(cand.normalizedUrl) || existingTitleSet.has(cand.normalizedTitle)) {
      duplicatesSkipped++;
      continue;
    }
    existingUrlSet.add(cand.normalizedUrl);
    existingTitleSet.add(cand.normalizedTitle);

    newArticlesToInsert.push({
      brandId,
      organization: organizationId,
      createdBy: createdById,
      brand: brandName,
      title: cand.title,
      description: cand.description,
      contentSnippet: cand.contentSnippet,
      publisherName: cand.publisherName,
      publisherDomain: cand.publisherDomain,
      source: cand.publisherName,
      retrievalProvider: cand.retrievalProvider,
      author: cand.author,
      url: cand.url,
      normalizedUrl: cand.normalizedUrl,
      normalizedTitle: cand.normalizedTitle,
      image: cand.image,
      publishedAt: cand.publishedAt,
      fetchedAt: now,
      language: cand.language || 'en',
      analysisStatus: 'pending',
      isRelevant: true,
      confidence: 65,
      createdAt: now,
    });
  }

  let insertedDocs = [];
  if (newArticlesToInsert.length > 0) {
    insertedDocs = await NewsArticle.insertMany(newArticlesToInsert);
  }

  // Update fetchedAt timestamp on latest existing article so cache window stays fresh even when 0 new items
  if (insertedDocs.length === 0) {
    await NewsArticle.updateOne(
      { brandId },
      { $set: { fetchedAt: now } },
      { sort: { publishedAt: -1 } }
    );
  }

  // 3. Analyze ONLY newly saved or previously pending/failed articles (never re-analyze completed ones!)
  const toAnalyze = await NewsArticle.find({
    brandId,
    analysisStatus: { $in: ['pending', 'failed'] },
  })
    .sort({ publishedAt: -1 })
    .limit(16)
    .lean();

  let analysisFailures = 0;

  for (let offset = 0; offset < toAnalyze.length; offset += GEMINI_BATCH_SIZE) {
    const chunk = toAnalyze.slice(offset, offset + GEMINI_BATCH_SIZE);
    const batchRes = await analyzeNewsArticleBatch(brandName, chunk);

    for (let i = 0; i < chunk.length; i++) {
      const target = chunk[i];
      const verdict = batchRes.resultsByIndex.get(i);
      if (batchRes.ok && verdict) {
        await NewsArticle.updateOne(
          { _id: target._id },
          {
            $set: {
              ...verdict,
              analyzedAt: new Date(),
              analysisError: '',
            },
          }
        );
      } else {
        analysisFailures++;
        await NewsArticle.updateOne(
          { _id: target._id },
          {
            $set: {
              analysisStatus: 'failed',
              analysisError: batchRes.error || 'Gemini analysis unavailable.',
            },
          }
        );
      }
    }
  }

  // 4. Sync real analyzed articles into BrandMention (deduplicated) + refresh NewsAnalysis & AIInsights
  const updatedArticles = await NewsArticle.find({ brandId, ...dateFilterQuery })
    .sort({ publishedAt: -1 })
    .lean();

  const mentionsInserted = await syncArticlesIntoBrandMentions(brandDoc, updatedArticles);

  try {
    const analysisSample = updatedArticles.slice(0, 6);
    if (analysisSample.length > 0) {
      const aggregate = await analyzeNewsArticles(brandName, analysisSample);
      if (!aggregate?.unavailable) {
        await NewsAnalysis.findOneAndUpdate(
          { brand: brandName },
          {
            $set: {
              ...aggregate,
              createdAt: new Date(),
            },
          },
          { new: true, upsert: true }
        );
      }
    }
  } catch (aggErr) {
    logger.warn(`[News Service] Aggregate NewsAnalysis refresh skipped: ${aggErr.message}`);
  }

  if (mentionsInserted > 0) {
    try {
      const allMentions = await BrandMention.find(
        buildRealMentionFilter({ brand: brandId })
      ).lean();
      await calculateBrandInsights(brandId, allMentions, true);
    } catch (insightsErr) {
      logger.warn(`[News Service] AIInsights recalculation warning: ${insightsErr.message}`);
    }
  }

  return {
    fromCache: false,
    newlyFetched: insertedDocs.length,
    duplicatesSkipped,
    analysisFailures,
    mentionsInserted,
    lastFetchedAt: now,
    providers,
  };
};

// ─── Legacy Compatibility for newsApi.test.js ────────────────────────────────

const evaluateRelevanceLegacy = async (brandName, articles) => {
  const fallback = articles.map((_, i) => ({
    index: i,
    isRelevant: true,
    primarySubject: false,
    confidence: 50,
    reason: 'Fallback relevance score.',
  }));
  if (!articles?.length || !process.env.GEMINI_API_KEY) return fallback;
  try {
    const client = getGenAIClient();
    const model = client.getGenerativeModel({
      model: 'gemini-3.1-flash-lite',
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    });
    const listText = articles
      .map((a, i) => `[${i}] ${a.title} — ${a.description || ''}`)
      .join('\n');
    const prompt = `Score 0-100 relevance of each article to brand "${brandName}". Return JSON {"evaluations":[{"index":0,"isRelevant":true,"primarySubject":true,"confidence":95,"reason":"..."}]}\n\n${listText}`;
    const res = await geminiQueue.enqueue(() => model.generateContent(prompt), {
      label: 'News Relevance Evaluation',
    });
    const parsed = JSON.parse(res.response.text().trim());
    const map = new Map(fallback.map((v) => [v.index, v]));
    (parsed.evaluations || []).forEach((ev) => {
      if (typeof ev.index === 'number') map.set(ev.index, ev);
    });
    return Array.from(map.values());
  } catch {
    return fallback;
  }
};

export const fetchNewsForBrand = async (brandName, _page = 1, pageSize = 10) => {
  const apiRes = await fetchFromNewsAPI(brandName, '7d', pageSize);
  if (apiRes.status === 'unconfigured') {
    throw new Error('NEWS_API_KEY environment variable is missing or invalid.');
  }
  const rssRes = await fetchFromGoogleNewsRSS(brandName, '7d');
  const merged = mergeAndFilterFetchedArticles(brandName, [apiRes, rssRes], '7d').slice(0, pageSize);
  if (merged.length === 0) return [];
  const verdicts = await evaluateRelevanceLegacy(brandName, merged);
  const now = new Date();
  return merged.map((raw, i) => {
    const v = verdicts[i] || { isRelevant: true, primarySubject: false, confidence: 65, reason: '' };
    return {
      title: raw.title,
      description: raw.description || 'No description available.',
      source: raw.publisherName,
      image: raw.image || '',
      publishedAt: raw.publishedAt,
      url: raw.url,
      isRelevant: v.isRelevant,
      primarySubject: v.primarySubject,
      confidence: v.confidence,
      confidenceLabel:
        v.confidence >= CONFIDENCE_THRESHOLD
          ? `AI confidence: High (${v.confidence}%)`
          : `AI confidence: Low (${v.confidence}%)`,
      aiReason: v.reason || '',
      analyzedAt: now,
    };
  });
};

export const getCachedOrFreshNews = async (brandName, page = 1, pageSize = 10) => {
  const results = await fetchNewsForBrand(brandName, page, pageSize);
  const start = (page - 1) * pageSize;
  return results.slice(start, start + pageSize);
};
