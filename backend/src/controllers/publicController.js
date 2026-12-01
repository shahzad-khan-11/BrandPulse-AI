import { getPublicStats } from '../services/publicStatsService.js';

/**
 * @desc    Retrieve sanitized public aggregate brand & sentiment metrics
 * @route   GET /api/public/stats
 * @access  Public
 */
export const fetchPublicStats = async (req, res, next) => {
  try {
    const rawDays = req.query.days;
    const refreshParam = String(req.query.refresh || '').toLowerCase();
    const forceRefresh = refreshParam === '1' || refreshParam === 'true';

    const stats = await getPublicStats({
      days: rawDays,
      forceRefresh,
    });

    res.set(
      'Cache-Control',
      forceRefresh ? 'no-store' : 'public, max-age=15, stale-while-revalidate=30'
    );

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    return next(error);
  }
};
