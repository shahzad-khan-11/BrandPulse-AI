import BrandMention from '../models/BrandMention.js';
import BrandRepository from '../repositories/BrandRepository.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';
import { getProviderCapabilities, isSafeExternalUrl } from '../services/providerRegistry.js';
import { analyzeFeedbackBatch } from '../services/geminiService.js';
import { resolveLocationForMention } from '../services/locationService.js';
import { buildSocialDedupKey, syncSocialChannelsForBrand } from '../services/socialService.js';

const SOCIAL_SOURCES = ['youtube', 'reddit', 'x', 'twitter', 'facebook', 'instagram', 'linkedin', 'quora', 'web', 'manual'];

/**
 * GET /api/social/brand/:brandId
 * Returns authorized social mentions, channel distribution, real nullable engagement sums, and honest provider statuses.
 */
export const getBrandSocialMentions = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(5, parseInt(req.query.limit, 10) || 20));
  const channelFilter = req.query.source ? String(req.query.source).toLowerCase() : null;
  const sentimentFilter = req.query.sentiment ? String(req.query.sentiment).toLowerCase() : null;
  const search = req.query.search ? String(req.query.search).trim() : '';

  const baseFilter = buildRealMentionFilter({
    brand: brand._id,
    source: { $in: SOCIAL_SOURCES },
  });

  const queryFilter = { ...baseFilter };
  if (channelFilter && channelFilter !== 'all') {
    queryFilter.source = channelFilter;
  }
  if (['positive', 'neutral', 'negative'].includes(sentimentFilter)) {
    queryFilter.sentiment = sentimentFilter;
  }
  if (search) {
    queryFilter.$or = [
      { content: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { author: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    ];
  }

  const [mentions, total, allSocial] = await Promise.all([
    BrandMention.find(queryFilter)
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    BrandMention.countDocuments(queryFilter),
    BrandMention.find(baseFilter)
      .select('source sentiment engagement complaintCategory analysisStatus')
      .lean(),
  ]);

  const byChannel = {};
  const sentimentCounts = { positive: 0, neutral: 0, negative: 0 };
  let knownLikes = 0;
  let knownComments = 0;
  let knownShares = 0;
  let engagementRecords = 0;
  let unanalyzedCount = 0;

  for (const item of allSocial) {
    byChannel[item.source] = (byChannel[item.source] || 0) + 1;
    if (sentimentCounts[item.sentiment] !== undefined) {
      sentimentCounts[item.sentiment] += 1;
    }
    const eng = item.engagement || {};
    const hasAnyMetric =
      typeof eng.likes === 'number' || typeof eng.comments === 'number' || typeof eng.shares === 'number';
    if (hasAnyMetric) engagementRecords += 1;
    if (typeof eng.likes === 'number') knownLikes += eng.likes;
    if (typeof eng.comments === 'number') knownComments += eng.comments;
    if (typeof eng.shares === 'number') knownShares += eng.shares;
    if (item.analysisStatus === 'pending' || item.analysisStatus === 'failed') {
      unanalyzedCount += 1;
    }
  }

  const providers = getProviderCapabilities({
    brandWebsite: brand.website,
    placeId: brand.placeId,
  }).filter((p) => ['youtube', 'reddit', 'meta', 'x_twitter', 'n8n_webhook'].includes(p.id));

  res.status(200).json({
    success: true,
    brand: { _id: brand._id, name: brand.name },
    mentions,
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
    summary: {
      totalMentions: allSocial.length,
      byChannel,
      sentimentCounts,
      unanalyzedCount,
      engagement:
        engagementRecords > 0
          ? {
              recordsWithMetrics: engagementRecords,
              likes: knownLikes,
              comments: knownComments,
              shares: knownShares,
            }
          : null,
    },
    providers,
  });
});

/**
 * POST /api/social/brand/:brandId/sync
 * Syncs configured social APIs (YouTube/Reddit) cleanly while reporting unconfigured platforms honestly.
 */
export const syncBrandSocialChannels = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const syncResult = await syncSocialChannelsForBrand(brand);

  if (syncResult.totalSaved > 0) {
    brand.lastSyncedAt = new Date();
    await brand.save();
  }

  res.status(200).json({
    success: true,
    message:
      syncResult.configuredCount === 0
        ? 'No automated social platform APIs (YouTube, Reddit, Meta, X) are configured on this server. You can log verified social mentions manually or connect API credentials.'
        : `Completed configured social sync: ${syncResult.totalSaved} new mentions stored.`,
    ...syncResult,
  });
});

/**
 * POST /api/social/brand/:brandId/manual
 * Captures a user-verified / webhook-delivered social mention with SSRF validation and AI analysis.
 */
export const createManualSocialMention = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const {
    content,
    source = 'manual',
    author = '',
    sourceUrl = '',
    publishedAt,
    location,
    likes,
    comments,
    shares,
  } = req.body || {};

  const trimmedContent = String(content || '').trim();
  if (trimmedContent.length < 5) {
    return res.status(400).json({ success: false, message: 'Mention text must be at least 5 characters.' });
  }

  const normalizedSource = SOCIAL_SOURCES.includes(String(source).toLowerCase())
    ? String(source).toLowerCase()
    : 'manual';

  if (sourceUrl && !isSafeExternalUrl(String(sourceUrl))) {
    return res.status(400).json({ success: false, message: 'Invalid or blocked sourceUrl.' });
  }

  const parsedDate = publishedAt && !Number.isNaN(new Date(publishedAt).getTime()) ? new Date(publishedAt) : new Date();
  const dedupKey = buildSocialDedupKey(brand._id, normalizedSource, `${parsedDate.toISOString().slice(0, 10)}|${trimmedContent}`);

  const existing = await BrandMention.findOne({ brand: brand._id, dedupKey }).lean();
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'An identical mention from this channel and date already exists.',
    });
  }

  const loc = resolveLocationForMention(trimmedContent, 'en', normalizedSource, location || undefined);
  const toNullableNum = (val) => (val !== undefined && val !== null && val !== '' && !Number.isNaN(Number(val)) ? Number(val) : null);

  const doc = await BrandMention.create({
    brand: brand._id,
    organization: brand.organization || req.user?.organization || null,
    source: normalizedSource,
    dataSource: 'real',
    isDemo: false,
    author: String(author || 'Verified Social Author').trim().slice(0, 120),
    content: trimmedContent.slice(0, 5000),
    rating: null,
    sentiment: 'neutral',
    location: loc.location,
    city: loc.city,
    state: loc.state,
    country: loc.country,
    sourceUrl: String(sourceUrl || '').trim(),
    dedupKey,
    engagement: {
      likes: toNullableNum(likes),
      comments: toNullableNum(comments),
      shares: toNullableNum(shares),
      views: null,
    },
    publishedAt: parsedDate,
    collectedAt: new Date(),
    provenance: normalizedSource === 'manual' ? 'User-Submitted Social Capture' : `Manual / Authorized ${normalizedSource} Capture`,
    analysisStatus: 'pending',
  });

  const aiRes = await analyzeFeedbackBatch(brand.name, [
    { content: doc.content, source: doc.source, author: doc.author },
  ]);
  const analyzed = aiRes.resultsByIndex.get(0);
  if (analyzed) {
    doc.sentiment = analyzed.sentiment;
    doc.isMixedSentiment = analyzed.isMixedSentiment;
    doc.sentimentConfidence = analyzed.sentimentConfidence;
    doc.confidence = Math.round((analyzed.sentimentConfidence || 0.75) * 100);
    doc.brandRelevance = analyzed.brandRelevance;
    doc.aiTopics = analyzed.keyTopics;
    doc.topics = analyzed.keyTopics;
    doc.customerEmotion = analyzed.customerEmotion;
    doc.complaintCategory = analyzed.complaintCategory;
    doc.severity = analyzed.severity;
    doc.aiSummary = analyzed.summary;
    doc.recommendedAction = analyzed.recommendedAction;
    doc.analysisStatus = 'completed';
  } else {
    doc.analysisStatus = 'failed';
    doc.analysisError = aiRes.error || 'Gemini analysis unavailable.';
  }
  await doc.save();

  res.status(201).json({
    success: true,
    message: 'Social mention saved cleanly.',
    mention: doc,
  });
});
