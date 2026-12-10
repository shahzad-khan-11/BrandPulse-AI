import BrandRepository from '../repositories/BrandRepository.js';
import NewsArticle from '../models/NewsArticle.js';
import NewsAnalysis from '../models/NewsAnalysis.js';
import { syncAndAnalyzeNewsForBrand } from '../services/newsService.js';
import { analyzeSingleNewsArticle } from '../services/geminiService.js';
import { pushNotification } from '../services/notificationService.js';
import logger from '../config/logger.js';

const DATE_RANGE_DAYS = {
  '24h': 1,
  '7d': 7,
  '30d': 30,
  all: null,
};

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const resolveUserBrand = async (user, { brandId, brandName }) => {
  if (brandId) {
    return BrandRepository.findOneForUser(user, { _id: brandId });
  }
  if (brandName) {
    return BrandRepository.findOneForUser(user, {
      name: { $regex: new RegExp(`^${escapeRegex(String(brandName).trim())}$`, 'i') },
    });
  }
  return null;
};

const buildDateConstraint = (dateRange) => {
  const days = DATE_RANGE_DAYS[dateRange];
  if (!days) return {};
  return {
    publishedAt: { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
  };
};

const computeStatsForBrand = async (brandId, dateRange = '7d') => {
  const baseQuery = {
    brandId,
    title: { $ne: 'SENTINEL_NO_NEWS' },
    ...buildDateConstraint(dateRange),
  };

  const [aggResult] = await NewsArticle.aggregate([
    { $match: baseQuery },
    {
      $group: {
        _id: null,
        totalArticles: { $sum: 1 },
        positiveCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
        negativeCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
        neutralCount: {
          $sum: {
            $cond: [
              { $and: [{ $ne: ['$sentiment', 'positive'] }, { $ne: ['$sentiment', 'negative'] }] },
              1,
              0,
            ],
          },
        },
        pendingCount: { $sum: { $cond: [{ $eq: ['$analysisStatus', 'pending'] }, 1, 0] } },
        failedCount: { $sum: { $cond: [{ $eq: ['$analysisStatus', 'failed'] }, 1, 0] } },
        lastUpdatedAt: { $max: '$fetchedAt' },
        publishers: { $addToSet: '$publisherName' },
        providers: { $addToSet: '$retrievalProvider' },
      },
    },
  ]);

  const row = aggResult || {};
  return {
    stats: {
      totalArticles: row.totalArticles || 0,
      positiveCount: row.positiveCount || 0,
      negativeCount: row.negativeCount || 0,
      neutralCount: row.neutralCount || 0,
      pendingCount: row.pendingCount || 0,
      failedCount: row.failedCount || 0,
      lastUpdatedAt: row.lastUpdatedAt || null,
    },
    filterOptions: {
      publishers: (row.publishers || []).filter(Boolean).sort(),
      providers: (row.providers || []).filter(Boolean).sort(),
    },
  };
};

const queryStoredArticles = async ({
  brandId,
  dateRange = '7d',
  source = '',
  sentiment = '',
  search = '',
  limit = 40,
}) => {
  const query = {
    brandId,
    title: { $ne: 'SENTINEL_NO_NEWS' },
    ...buildDateConstraint(dateRange),
  };

  if (sentiment && ['positive', 'neutral', 'negative'].includes(sentiment)) {
    query.sentiment = sentiment;
  }

  if (source && source.trim()) {
    const cleanSource = source.trim();
    const re = new RegExp(`^${escapeRegex(cleanSource)}$`, 'i');
    query.$or = [{ publisherName: re }, { retrievalProvider: re }, { source: re }];
  }

  if (search && search.trim()) {
    const q = new RegExp(escapeRegex(search.trim()), 'i');
    query.$and = [
      ...(query.$and || []),
      {
        $or: [
          { title: q },
          { description: q },
          { aiSummary: q },
          { publisherName: q },
          { topics: q },
        ],
      },
    ];
  }

  return NewsArticle.find(query)
    .sort({ publishedAt: -1 })
    .limit(limit)
    .lean();
};

/**
 * GET /api/news
 * Query params:
 *   brandId | brand, dateRange ('24h' | '7d' | '30d' | 'all'), source, sentiment, search, refresh
 */
export const getNewsAndAnalysis = async (req, res, next) => {
  try {
    const {
      brandId,
      brand,
      dateRange = '7d',
      source = '',
      sentiment = '',
      search = '',
      refresh = 'false',
    } = req.query;

    if (!brandId && !brand) {
      return res.status(400).json({ success: false, message: 'Brand identifier or name is required.' });
    }

    const brandDoc = await resolveUserBrand(req.user, { brandId, brandName: brand });
    if (!brandDoc) {
      return res.status(404).json({ success: false, message: 'Brand workspace not found.' });
    }

    const validRange = Object.prototype.hasOwnProperty.call(DATE_RANGE_DAYS, dateRange)
      ? dateRange
      : '7d';

    let syncSummary = {
      fromCache: true,
      newlyFetched: 0,
      duplicatesSkipped: 0,
      analysisFailures: 0,
      mentionsInserted: 0,
      lastFetchedAt: null,
    };
    let providers = [];

    try {
      const result = await syncAndAnalyzeNewsForBrand({
        brandDoc,
        user: req.user,
        dateRange: validRange,
        force: refresh === 'true',
      });
      providers = result.providers || [];
      syncSummary = {
        fromCache: result.fromCache,
        newlyFetched: result.newlyFetched,
        duplicatesSkipped: result.duplicatesSkipped,
        analysisFailures: result.analysisFailures,
        mentionsInserted: result.mentionsInserted,
        lastFetchedAt: result.lastFetchedAt,
      };
    } catch (syncErr) {
      logger.error(`[News Controller] Sync warning for "${brandDoc.name}": ${syncErr.message}`);
    }

    const [articles, { stats, filterOptions }, analysis] = await Promise.all([
      queryStoredArticles({
        brandId: brandDoc._id,
        dateRange: validRange,
        source,
        sentiment,
        search,
      }),
      computeStatsForBrand(brandDoc._id, validRange),
      NewsAnalysis.findOne({ brand: brandDoc.name }).lean(),
    ]);

    return res.json({
      success: true,
      data: {
        brand: {
          _id: brandDoc._id,
          name: brandDoc.name,
          website: brandDoc.website || '',
          keywords: brandDoc.keywords || [],
        },
        articles,
        stats,
        filterOptions,
        providers,
        syncSummary,
        analysis: analysis || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/news/brand/:brandId/fetch
 * Forces multi-provider real news fetch, deduplication, Gemini analysis, and Mention sync.
 */
export const fetchLatestBrandNews = async (req, res, next) => {
  try {
    const { brandId } = req.params;
    const { dateRange = '7d' } = req.body || {};

    const brandDoc = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brandDoc) {
      return res.status(404).json({ success: false, message: 'Brand workspace not found.' });
    }

    const validRange = Object.prototype.hasOwnProperty.call(DATE_RANGE_DAYS, dateRange)
      ? dateRange
      : '7d';

    const syncResult = await syncAndAnalyzeNewsForBrand({
      brandDoc,
      user: req.user,
      dateRange: validRange,
      force: true,
    });

    const [articles, { stats, filterOptions }, analysis] = await Promise.all([
      queryStoredArticles({ brandId: brandDoc._id, dateRange: validRange }),
      computeStatsForBrand(brandDoc._id, validRange),
      NewsAnalysis.findOne({ brand: brandDoc.name }).lean(),
    ]);

    // Emit genuine notifications ONLY if real articles were fetched or high-risk articles exist
    if (syncResult.newlyFetched > 0 && req.user?._id) {
      try {
        await pushNotification({
          userId: req.user._id,
          organizationId: brandDoc.organization || req.user.organization || null,
          brandId: brandDoc._id,
          title: 'Latest News Synced',
          message: `Fetched ${syncResult.newlyFetched} new news article${syncResult.newlyFetched === 1 ? '' : 's'} for ${brandDoc.name}.`,
          category: 'monitoring',
          priority: 'INFO',
          actionUrl: '/news-media',
          metadata: { brandName: brandDoc.name },
        });

        const criticalArticle = articles.find(
          (a) => a.riskLevel === 'Critical' || a.riskLevel === 'High'
        );
        if (criticalArticle) {
          await pushNotification({
            userId: req.user._id,
            organizationId: brandDoc.organization || req.user.organization || null,
            brandId: brandDoc._id,
            title: `${criticalArticle.riskLevel} Risk News Coverage`,
            message: `${brandDoc.name}: "${criticalArticle.title}"`,
            category: 'threat',
            priority: 'HIGH',
            actionUrl: '/news-media',
            metadata: { brandName: brandDoc.name, url: criticalArticle.url },
          });
        }
      } catch (notifErr) {
        logger.warn(`[News Controller] Notification warning: ${notifErr.message}`);
      }
    }

    return res.json({
      success: true,
      data: {
        brand: {
          _id: brandDoc._id,
          name: brandDoc.name,
          website: brandDoc.website || '',
          keywords: brandDoc.keywords || [],
        },
        articles,
        stats,
        filterOptions,
        providers: syncResult.providers,
        syncSummary: {
          fromCache: false,
          newlyFetched: syncResult.newlyFetched,
          duplicatesSkipped: syncResult.duplicatesSkipped,
          analysisFailures: syncResult.analysisFailures,
          mentionsInserted: syncResult.mentionsInserted,
          lastFetchedAt: syncResult.lastFetchedAt,
        },
        analysis: analysis || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/news/brand/:brandId/articles/:articleId/retry-analysis
 * Retries Gemini AI analysis on a single stored NewsArticle that is pending or failed.
 */
export const retryArticleAnalysis = async (req, res, next) => {
  try {
    const { brandId, articleId } = req.params;
    const brandDoc = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brandDoc) {
      return res.status(404).json({ success: false, message: 'Brand workspace not found.' });
    }

    const article = await NewsArticle.findOne({ _id: articleId, brandId: brandDoc._id });
    if (!article) {
      return res.status(404).json({ success: false, message: 'Article not found for this brand.' });
    }

    const analysisResult = await analyzeSingleNewsArticle(brandDoc.name, article.toObject());
    if (!analysisResult.ok) {
      article.analysisStatus = 'failed';
      article.analysisError = analysisResult.error;
      await article.save();
      return res.status(502).json({
        success: false,
        message: analysisResult.error || 'Gemini analysis retry failed.',
        data: article,
      });
    }

    Object.assign(article, analysisResult.data, {
      analyzedAt: new Date(),
      analysisError: '',
    });
    await article.save();

    return res.json({
      success: true,
      data: article,
    });
  } catch (error) {
    next(error);
  }
};
