import Brand from '../models/Brand.js';
import BrandMention from '../models/BrandMention.js';
import NewsArticle from '../models/NewsArticle.js';
import BrandRepository from '../repositories/BrandRepository.js';
import asyncHandler from '../middleware/asyncHandler.js';
import logger from '../config/logger.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';
import { buildTenantScope } from '../utils/tenantScope.js';
import { isSafeExternalUrl } from '../services/providerRegistry.js';
import { syncAndAnalyzeNewsForBrand } from '../services/newsService.js';
import { fetchPlaceDetailsAndSampleReviews } from '../services/placesService.js';

const getWindowCutoff = (range = '30d') => {
  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
  return {
    days,
    range: days === 7 ? '7d' : days === 90 ? '90d' : '30d',
    cutoff: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
  };
};

const computeBrandBenchmarkMetrics = async (brandDoc, cutoff) => {
  const [mentions, articles, placesRes] = await Promise.all([
    BrandMention.find(
      buildRealMentionFilter({
        brand: brandDoc._id,
        publishedAt: { $gte: cutoff },
      })
    )
      .select('sentiment rating complaintCategory aiTopics source analysisStatus publishedAt')
      .lean(),
    NewsArticle.find({
      brandId: brandDoc._id,
      isRelevant: { $ne: false },
      publishedAt: { $gte: cutoff },
    })
      .select('sentiment topics riskLevel analysisStatus publishedAt')
      .lean(),
    brandDoc.placeId
      ? fetchPlaceDetailsAndSampleReviews(brandDoc.placeId)
      : Promise.resolve({ ok: false, place: null }),
  ]);

  const sentimentCounts = { positive: 0, neutral: 0, negative: 0 };
  const topicCounts = new Map();
  const complaintCounts = new Map();
  let ratingSum = 0;
  let ratedCount = 0;

  for (const m of mentions) {
    if (m.analysisStatus !== 'pending' && m.analysisStatus !== 'failed') {
      if (sentimentCounts[m.sentiment] !== undefined) {
        sentimentCounts[m.sentiment] += 1;
      }
    }
    if (typeof m.rating === 'number' && m.rating >= 1 && m.rating <= 5) {
      ratingSum += m.rating;
      ratedCount += 1;
    }
    if (m.complaintCategory && m.complaintCategory !== 'None') {
      complaintCounts.set(m.complaintCategory, (complaintCounts.get(m.complaintCategory) || 0) + 1);
    }
    for (const t of m.aiTopics || []) {
      const clean = String(t || '').trim();
      if (clean) topicCounts.set(clean, (topicCounts.get(clean) || 0) + 1);
    }
  }

  for (const a of articles) {
    if (a.analysisStatus === 'completed' && sentimentCounts[a.sentiment] !== undefined) {
      sentimentCounts[a.sentiment] += 1;
    }
    for (const t of a.topics || []) {
      const clean = String(t || '').trim();
      if (clean) topicCounts.set(clean, (topicCounts.get(clean) || 0) + 1);
    }
  }

  const totalAnalyzedSentiment =
    sentimentCounts.positive + sentimentCounts.neutral + sentimentCounts.negative;
  const positiveSharePct =
    totalAnalyzedSentiment > 0
      ? Math.round((sentimentCounts.positive / totalAnalyzedSentiment) * 100)
      : null;

  const collectedTotal = mentions.length + articles.length;

  return {
    brandId: brandDoc._id,
    name: brandDoc.name,
    isCompetitor: Boolean(brandDoc.isCompetitor),
    industry: brandDoc.industry || '',
    website: brandDoc.website || '',
    placeId: brandDoc.placeId || '',
    lastSyncedAt: brandDoc.lastSyncedAt || null,
    monitoringStatus: brandDoc.monitoringStatus || 'idle',
    mentionCount: mentions.length,
    newsCount: articles.length,
    collectedTotal,
    sentimentCounts,
    positiveSharePct,
    firstPartyAverageRating: ratedCount > 0 ? Number((ratingSum / ratedCount).toFixed(2)) : null,
    firstPartyRatedCount: ratedCount,
    googlePlacesRating: placesRes?.ok && placesRes.place ? placesRes.place.rating : null,
    googlePlacesReviewCount: placesRes?.ok && placesRes.place ? placesRes.place.userRatingCount : null,
    googlePlacesUrl: placesRes?.ok && placesRes.place ? placesRes.place.googleMapsUri : brandDoc.placeUrl || '',
    topTopics: Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([topic, count]) => ({ topic, count })),
    commonComplaints: Array.from(complaintCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([category, count]) => ({ category, count })),
  };
};

/**
 * GET /api/competitors/brand/:brandId
 * Compares primary brand against its persisted MongoDB competitor brands over an equivalent window.
 */
export const getCompetitorComparison = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const primaryBrand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!primaryBrand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const { range, cutoff } = getWindowCutoff(req.query.range);
  const competitors = await Brand.find(
    buildTenantScope(req.user, {
      isCompetitor: true,
      primaryBrand: primaryBrand._id,
      isDeleted: { $ne: true },
    })
  ).sort({ createdAt: -1 });

  const allBrands = [primaryBrand, ...competitors];
  const metricsList = await Promise.all(allBrands.map((b) => computeBrandBenchmarkMetrics(b, cutoff)));

  const combinedVolume = metricsList.reduce((sum, item) => sum + item.collectedTotal, 0);
  const rows = metricsList.map((item) => ({
    ...item,
    collectedMentionSharePct:
      combinedVolume > 0 ? Number(((item.collectedTotal / combinedVolume) * 100).toFixed(1)) : null,
  }));

  res.status(200).json({
    success: true,
    window: range,
    primaryBrand: { _id: primaryBrand._id, name: primaryBrand.name },
    competitorCount: competitors.length,
    combinedCollectedVolume: combinedVolume,
    coverageDisclaimer:
      'Share of collected mentions reflects only the volume captured across configured BrandPulse AI sources within the selected period — it does not represent total global market share.',
    comparison: rows,
  });
});

/**
 * POST /api/competitors/brand/:brandId
 * Persists a real competitor Brand record in MongoDB and triggers equivalent news monitoring.
 */
export const addCompetitorBrand = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const primaryBrand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!primaryBrand) {
    return res.status(404).json({ success: false, message: 'Primary brand not found' });
  }

  const { name, website = '', industry = '', placeId = '' } = req.body || {};
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) {
    return res.status(400).json({ success: false, message: 'Competitor brand name must be at least 2 characters.' });
  }

  if (website && !isSafeExternalUrl(String(website))) {
    return res.status(400).json({ success: false, message: 'Invalid or unsafe competitor website URL.' });
  }

  const duplicate = await Brand.findOne(
    buildTenantScope(req.user, {
      isCompetitor: true,
      primaryBrand: primaryBrand._id,
      name: { $regex: `^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      isDeleted: { $ne: true },
    })
  );
  if (duplicate) {
    return res.status(409).json({
      success: false,
      message: `"${cleanName}" is already tracked as a competitor for ${primaryBrand.name}.`,
    });
  }

  let placeMeta = {};
  if (placeId) {
    const pRes = await fetchPlaceDetailsAndSampleReviews(placeId);
    if (pRes.ok && pRes.place) {
      placeMeta = {
        placeId: pRes.place.placeId,
        placeName: pRes.place.name,
        formattedAddress: pRes.place.formattedAddress,
        placeUrl: pRes.place.googleMapsUri,
        placeLocation: pRes.place.location,
        businessScope: 'local_business',
      };
    }
  }

  const competitor = await Brand.create({
    name: cleanName,
    website: String(website || '').trim(),
    industry: String(industry || primaryBrand.industry || 'General').trim(),
    keywords: [cleanName],
    createdBy: req.user._id,
    organization: primaryBrand.organization || req.user.organization || null,
    isCompetitor: true,
    primaryBrand: primaryBrand._id,
    monitoringStatus: 'syncing',
    ...placeMeta,
  });

  // Trigger equivalent real news sync immediately (without failing creation if feed rate-limits)
  let syncSummary = null;
  try {
    syncSummary = await syncAndAnalyzeNewsForBrand({
      brandDoc: competitor,
      user: req.user,
      dateRange: '30d',
      force: true,
    });
    competitor.monitoringStatus = 'completed';
    competitor.lastSyncedAt = new Date();
    await competitor.save();
  } catch (err) {
    logger.warn(`[Competitors] Initial sync warning for "${cleanName}": ${err.message}`);
    competitor.monitoringStatus = 'partial';
    await competitor.save();
  }

  res.status(201).json({
    success: true,
    message: `Added competitor "${cleanName}" and collected initial benchmark coverage.`,
    competitor,
    syncSummary,
  });
});

/**
 * POST /api/competitors/:competitorId/sync
 * Runs real news + Google Places refresh for a competitor brand.
 */
export const syncCompetitorBrand = asyncHandler(async (req, res) => {
  const { competitorId } = req.params;
  const competitor = await Brand.findOne(
    buildTenantScope(req.user, { _id: competitorId, isCompetitor: true, isDeleted: { $ne: true } })
  );
  if (!competitor) {
    return res.status(404).json({ success: false, message: 'Competitor brand not found' });
  }

  const [syncSummary] = await Promise.all([
    syncAndAnalyzeNewsForBrand({
      brandDoc: competitor,
      user: req.user,
      dateRange: '30d',
      force: true,
    }),
    competitor.placeId
      ? fetchPlaceDetailsAndSampleReviews(competitor.placeId, { forceRefresh: true })
      : Promise.resolve(null),
  ]);

  competitor.monitoringStatus = 'completed';
  competitor.lastSyncedAt = new Date();
  await competitor.save();

  res.status(200).json({
    success: true,
    message: `Synced coverage for competitor "${competitor.name}".`,
    syncSummary,
  });
});

/**
 * DELETE /api/competitors/:competitorId
 * Soft-deletes a persisted competitor brand scoped cleanly to the tenant.
 */
export const deleteCompetitorBrand = asyncHandler(async (req, res) => {
  const { competitorId } = req.params;
  const competitor = await Brand.findOne(
    buildTenantScope(req.user, { _id: competitorId, isCompetitor: true, isDeleted: { $ne: true } })
  );
  if (!competitor) {
    return res.status(404).json({ success: false, message: 'Competitor brand not found' });
  }

  await competitor.softDelete();
  res.status(200).json({
    success: true,
    message: `Removed competitor "${competitor.name}".`,
  });
});
