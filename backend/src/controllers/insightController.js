import BrandRepository from '../repositories/BrandRepository.js';
import BrandMentionRepository from '../repositories/BrandMentionRepository.js';
import AIInsight from '../models/AIInsight.js';
import { calculateBrandInsights } from '../services/insightService.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';
import logger from '../config/logger.js';

/**
 * Retrieves cached AI Insights and recommendations from real monitored mentions only.
 * Scoped properly to the active user organization context.
 *
 * @desc    Get AI Insights and recommendations
 * @route   GET /api/insights/brand/:brandId
 * @access  Private
 */
export const getBrandInsights = async (req, res, next) => {
  const { brandId } = req.params;
  const forceRefresh = req.query.refresh === 'true';

  try {
    // Verify brand ownership scope
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    const [realMentions, totalLegacyDemo, existingInsights] = await Promise.all([
      BrandMentionRepository.model
        .find(buildRealMentionFilter({ brand: brandId }))
        .select('_id content sentiment language priority location.city location.state aiAnalysis.keyThemes publishedAt')
        .sort({ publishedAt: -1 })
        .lean(),
      BrandMentionRepository.count({
        brand: brandId,
        $or: [{ isDemo: true }, { dataSource: 'demo' }, { url: /^https?:\/\/example\.com\//i }],
      }),
      AIInsight.findOne({ brand: brandId }).sort({ createdAt: -1 }).lean(),
    ]);

    let insights = existingInsights;

    // Regenerate when missing, forced, or when real mentions exist while legacy demo contamination exists
    if (!insights || forceRefresh || (realMentions.length === 0 && insights.brandHealthScore > 0)) {
      logger.info(`[Insight Controller] Recomputing real-data AI insights for brand: ${brand.name} (${brandId})`);
      insights = await calculateBrandInsights(brandId, realMentions, true);
    }

    const payload = insights?.toObject ? insights.toObject() : insights;
    res.json({
      success: true,
      data: {
        ...payload,
        insufficientData: realMentions.length === 0,
        sampleSize: realMentions.length,
        legacyDemoExcludedCount: totalLegacyDemo,
      },
    });
  } catch (error) {
    next(error);
  }
};
