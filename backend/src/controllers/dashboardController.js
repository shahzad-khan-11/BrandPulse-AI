import BrandRepository from '../repositories/BrandRepository.js';
import BrandMention from '../models/BrandMention.js';
import NewsArticle from '../models/NewsArticle.js';
import { buildTenantScope } from '../utils/tenantScope.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';

// @desc    Get dashboard summary statistics across all brands (single aggregation)
// @route   GET /api/dashboard/stats
// @access  Private
export const getDashboardSummary = async (req, res, next) => {
  try {
    const brands = await BrandRepository.model
      .find(buildTenantScope(req.user, { isCompetitor: { $ne: true } }))
      .select('_id')
      .lean();
    const brandIds = brands.map((b) => b._id);

    if (brandIds.length === 0) {
      return res.json({
        success: true,
        data: {
          brandsCount: 0,
          totalMentions: 0,
          sentimentBreakdown: { positive: 0, neutral: 0, negative: 0 },
        },
      });
    }

    const baseScope = buildRealMentionFilter({ brand: { $in: brandIds } });
    const rows = await BrandMention.aggregate([
      { $match: baseScope },
      { $group: { _id: '$sentiment', count: { $sum: 1 } } },
    ]);

    const sentimentBreakdown = { positive: 0, neutral: 0, negative: 0 };
    let totalMentions = 0;
    for (const r of rows) {
      const c = r.count || 0;
      totalMentions += c;
      if (r._id === 'positive') sentimentBreakdown.positive = c;
      else if (r._id === 'neutral') sentimentBreakdown.neutral = c;
      else if (r._id === 'negative') sentimentBreakdown.negative = c;
    }

    res.json({
      success: true,
      data: {
        brandsCount: brands.length,
        totalMentions,
        sentimentBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get multi-brand health comparison in a single batched query (replaces N*2 client calls)
// @route   GET /api/dashboard/comparison
// @access  Private
export const getBrandComparison = async (req, res, next) => {
  try {
    const brands = await BrandRepository.model
      .find(buildTenantScope(req.user, { isCompetitor: { $ne: true } }))
      .select('_id name')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    if (brands.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const brandIds = brands.map((b) => b._id);
    const mentionMatch = buildRealMentionFilter({
      brand: { $in: brandIds },
      source: { $ne: 'google_reviews' },
      analysisStatus: { $nin: ['pending', 'failed'] },
    });

    const [mentionAgg, newsAgg] = await Promise.all([
      BrandMention.aggregate([
        { $match: mentionMatch },
        {
          $group: {
            _id: '$brand',
            positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
            neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'neutral'] }, 1, 0] } },
            negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
            total: { $sum: 1 },
          },
        },
      ]),
      NewsArticle.aggregate([
        {
          $match: {
            brandId: { $in: brandIds },
            isRelevant: { $ne: false },
            analysisStatus: 'completed',
          },
        },
        {
          $group: {
            _id: '$brandId',
            positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
            neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'neutral'] }, 1, 0] } },
            negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
            total: { $sum: 1 },
          },
        },
      ]),
    ]);

    const mentionByBrand = new Map(mentionAgg.map((r) => [String(r._id), r]));
    const newsByBrand = new Map(newsAgg.map((r) => [String(r._id), r]));

    const comparison = brands.map((b) => {
      const m = mentionByBrand.get(String(b._id)) || { positive: 0, neutral: 0, negative: 0, total: 0 };
      const n = newsByBrand.get(String(b._id)) || { positive: 0, neutral: 0, negative: 0, total: 0 };
      const pos = m.positive + n.positive;
      const neg = m.negative + n.negative;
      const total = m.total + n.total;
      const avgPol = total > 0 ? (pos - neg) / total : 0;
      const healthScore = total > 0 ? Math.round(((avgPol + 1) / 2) * 100) : 0;
      return {
        brandId: String(b._id),
        name: b.name,
        healthScore,
        mentions: total,
      };
    });

    res.json({ success: true, data: comparison });
  } catch (error) {
    next(error);
  }
};
