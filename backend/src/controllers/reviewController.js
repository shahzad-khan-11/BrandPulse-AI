import crypto from 'crypto';
import BrandMention from '../models/BrandMention.js';
import BrandRepository from '../repositories/BrandRepository.js';
import asyncHandler from '../middleware/asyncHandler.js';
import logger from '../config/logger.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';
import { fetchPlaceDetailsAndSampleReviews, searchBusinessPlaces } from '../services/placesService.js';
import { getProviderCapabilities, isSafeExternalUrl } from '../services/providerRegistry.js';
import { analyzeFeedbackBatch } from '../services/geminiService.js';
import { resolveLocationForMention } from '../services/locationService.js';
import { invalidateBrandBriefingCache } from '../services/canonicalAnalyticsService.js';

const REVIEW_SOURCES = ['csv_import', 'google_business_profile', 'google_reviews'];

const buildDedupKey = (brandId, text, publishedAt) => {
  const normalizedText = String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const day = publishedAt ? new Date(publishedAt).toISOString().slice(0, 10) : 'nodate';
  return crypto
    .createHash('sha256')
    .update(`${String(brandId)}|${day}|${normalizedText}`)
    .digest('hex');
};

/**
 * RFC-4180 compliant lightweight CSV parser supporting quoted fields, commas, and newlines.
 */
const parseCsvText = (csvText) => {
  const input = String(csvText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const pickIndex = (candidates) => headers.findIndex((h) => candidates.includes(h));
  const textIdx = pickIndex(['review', 'reviewtext', 'content', 'comment', 'feedback', 'text', 'body', 'message']);
  const ratingIdx = pickIndex(['rating', 'stars', 'score', 'starrating']);
  const dateIdx = pickIndex(['date', 'reviewdate', 'publishedat', 'createdat', 'timestamp']);
  const locationIdx = pickIndex(['location', 'city', 'branch', 'region', 'store']);
  const authorIdx = pickIndex(['author', 'customer', 'reviewer', 'name', 'user']);
  const urlIdx = pickIndex(['url', 'sourceurl', 'link']);

  if (textIdx === -1) {
    return { error: 'CSV header must include a review/feedback text column (e.g. review, review_text, content, comment).' };
  }

  return rows.slice(1).map((cols) => ({
    content: cols[textIdx] || '',
    rating: ratingIdx >= 0 ? cols[ratingIdx] : null,
    publishedAt: dateIdx >= 0 ? cols[dateIdx] : null,
    location: locationIdx >= 0 ? cols[locationIdx] : '',
    author: authorIdx >= 0 ? cols[authorIdx] : '',
    sourceUrl: urlIdx >= 0 ? cols[urlIdx] : '',
  }));
};

const analyzeAndPersistFeedback = async (brandName, docs) => {
  if (!docs || docs.length === 0) return { analyzed: 0, failed: 0 };

  let analyzed = 0;
  let failed = 0;
  const BATCH_SIZE = 10;

  for (let offset = 0; offset < docs.length; offset += BATCH_SIZE) {
    const chunk = docs.slice(offset, offset + BATCH_SIZE);
    const res = await analyzeFeedbackBatch(
      brandName,
      chunk.map((d) => ({
        content: d.content,
        source: d.source,
        rating: d.rating,
        author: d.author,
      }))
    );

    if (!res.ok && res.resultsByIndex.size === 0) {
      await Promise.all(
        chunk.map((doc) =>
          BrandMention.updateOne(
            { _id: doc._id },
            {
              $set: {
                analysisStatus: 'failed',
                analysisError: res.error || 'Gemini analysis unavailable.',
              },
            }
          )
        )
      );
      failed += chunk.length;
      continue;
    }

    await Promise.all(
      chunk.map(async (doc, idx) => {
        const analysis = res.resultsByIndex.get(idx);
        if (!analysis) {
          failed += 1;
          await BrandMention.updateOne(
            { _id: doc._id },
            { $set: { analysisStatus: 'failed', analysisError: 'Gemini omitted item from batch response.' } }
          );
          return;
        }
        analyzed += 1;
        await BrandMention.updateOne(
          { _id: doc._id },
          {
            $set: {
              sentiment: analysis.sentiment,
              isMixedSentiment: analysis.isMixedSentiment,
              sentimentConfidence: analysis.sentimentConfidence,
              confidence: Math.round((analysis.sentimentConfidence || 0.75) * 100),
              brandRelevance: analysis.brandRelevance,
              aiTopics: analysis.keyTopics,
              topics: analysis.keyTopics,
              customerEmotion: analysis.customerEmotion,
              complaintCategory: analysis.complaintCategory,
              severity: analysis.severity,
              aiSummary: analysis.summary,
              recommendedAction: analysis.recommendedAction,
              analysisStatus: 'completed',
              analysisError: '',
            },
          }
        );
      })
    );
  }

  return { analyzed, failed };
};

/**
 * GET /api/reviews/brand/:brandId
 * Returns Google Places live snapshot (when Place ID linked) + authorized imported/connected review records.
 */
export const getBrandReviews = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(5, parseInt(req.query.limit, 10) || 20));
  const ratingFilter = req.query.rating ? Number(req.query.rating) : null;
  const sentimentFilter = req.query.sentiment ? String(req.query.sentiment).toLowerCase() : null;
  const categoryFilter = req.query.complaintCategory ? String(req.query.complaintCategory) : null;
  const search = req.query.search ? String(req.query.search).trim() : '';

  const baseFilter = buildRealMentionFilter({
    brand: brand._id,
    source: { $in: REVIEW_SOURCES },
  });

  const queryFilter = { ...baseFilter };
  if (ratingFilter >= 1 && ratingFilter <= 5) {
    queryFilter.rating = ratingFilter;
  }
  if (['positive', 'neutral', 'negative'].includes(sentimentFilter)) {
    queryFilter.sentiment = sentimentFilter;
  }
  if (categoryFilter && categoryFilter !== 'all') {
    queryFilter.complaintCategory = categoryFilter;
  }
  if (search) {
    queryFilter.$or = [
      { content: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { author: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    ];
  }

  const [reviews, total, allAuthorizedReviews, placesSnapshot] = await Promise.all([
    BrandMention.find(queryFilter)
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    BrandMention.countDocuments(queryFilter),
    BrandMention.find(baseFilter)
      .select('rating sentiment complaintCategory analysisStatus location publishedAt createdAt')
      .lean(),
    brand.placeId
      ? fetchPlaceDetailsAndSampleReviews(brand.placeId, { forceRefresh: req.query.refresh === 'true' })
      : Promise.resolve({
          ok: false,
          providerStatus: 'not_linked',
          message: 'Link a Google Place ID to display live Google rating & review volume.',
          place: null,
        }),
  ]);

  const starDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const sentimentCounts = { positive: 0, neutral: 0, negative: 0 };
  const complaintMap = new Map();
  let ratingSum = 0;
  let ratedCount = 0;
  let unanalyzedCount = 0;

  for (const item of allAuthorizedReviews) {
    if (typeof item.rating === 'number' && item.rating >= 1 && item.rating <= 5) {
      const rounded = Math.round(item.rating);
      starDistribution[rounded] = (starDistribution[rounded] || 0) + 1;
      ratingSum += item.rating;
      ratedCount += 1;
    }
    if (sentimentCounts[item.sentiment] !== undefined) {
      sentimentCounts[item.sentiment] += 1;
    }
    if (item.complaintCategory && item.complaintCategory !== 'None') {
      complaintMap.set(item.complaintCategory, (complaintMap.get(item.complaintCategory) || 0) + 1);
    }
    if (item.analysisStatus === 'pending' || item.analysisStatus === 'failed') {
      unanalyzedCount += 1;
    }
  }

  const complaintBreakdown = Array.from(complaintMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const providers = getProviderCapabilities({
    brandWebsite: brand.website,
    placeId: brand.placeId,
  });

  res.status(200).json({
    success: true,
    brand: {
      _id: brand._id,
      name: brand.name,
      placeId: brand.placeId || '',
      placeName: brand.placeName || '',
      formattedAddress: brand.formattedAddress || '',
      placeUrl: brand.placeUrl || '',
      businessScope: brand.businessScope || 'global_online',
    },
    placesData: placesSnapshot,
    reviews,
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
    summary: {
      authorizedReviewCount: allAuthorizedReviews.length,
      ratedCount,
      averageRating: ratedCount > 0 ? Number((ratingSum / ratedCount).toFixed(2)) : null,
      starDistribution,
      sentimentCounts,
      complaintBreakdown,
      unanalyzedCount,
      coverageLimitation:
        allAuthorizedReviews.length === 0
          ? 'No first-party or authorized imported reviews stored for this brand yet. Import authorized CSV exports or connect Google Business Profile OAuth.'
          : null,
    },
    providers: providers.filter((p) => ['google_places', 'csv_feedback_import', 'google_business_profile'].includes(p.id)),
  });
});

/**
 * POST /api/reviews/brand/:brandId/places-link
 * Links a verified Google Place ID to the brand so aggregate rating/volume loads cleanly.
 */
export const linkBrandGooglePlace = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const { placeId, query, locationHint } = req.body || {};
  let selectedPlaceId = String(placeId || '').trim();

  if (!selectedPlaceId && query) {
    const searchRes = await searchBusinessPlaces(query, locationHint || brand.city || '');
    if (!searchRes.ok || searchRes.candidates.length === 0) {
      return res.status(400).json({
        success: false,
        message: searchRes.message || 'No matching Google Place candidate found.',
      });
    }
    selectedPlaceId = searchRes.candidates[0].placeId;
  }

  if (!selectedPlaceId) {
    return res.status(400).json({ success: false, message: 'placeId is required.' });
  }

  const detailsRes = await fetchPlaceDetailsAndSampleReviews(selectedPlaceId, { forceRefresh: true });
  if (!detailsRes.ok || !detailsRes.place) {
    return res.status(400).json({
      success: false,
      providerStatus: detailsRes.providerStatus,
      message: detailsRes.message || 'Unable to verify Google Place ID.',
    });
  }

  const p = detailsRes.place;
  brand.placeId = p.placeId;
  brand.placeName = p.name;
  brand.formattedAddress = p.formattedAddress;
  brand.placeUrl = p.googleMapsUri;
  brand.placeLocation = p.location;
  brand.businessScope = 'local_business';
  brand.lastSyncedAt = new Date();
  await brand.save();

  res.status(200).json({
    success: true,
    message: `Linked Google Place "${p.name}".`,
    brand: {
      _id: brand._id,
      placeId: brand.placeId,
      placeName: brand.placeName,
      formattedAddress: brand.formattedAddress,
      placeUrl: brand.placeUrl,
    },
    placesData: detailsRes,
  });
});

/**
 * POST /api/reviews/brand/:brandId/import-csv
 * Imports first-party customer feedback/reviews from CSV text or structured rows.
 * Deduplicates cleanly using SHA-256 hash and runs Gemini analysis when available.
 */
export const importBrandFeedbackCsv = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const { csvText, rows: bodyRows, defaultSource = 'csv_import' } = req.body || {};
  let rawRows = [];

  if (typeof csvText === 'string' && csvText.trim().length > 0) {
    const parsed = parseCsvText(csvText);
    if (parsed?.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }
    rawRows = parsed;
  } else if (Array.isArray(bodyRows)) {
    rawRows = bodyRows;
  } else {
    return res.status(400).json({ success: false, message: 'Provide non-empty csvText or rows array.' });
  }

  if (rawRows.length === 0) {
    return res.status(400).json({ success: false, message: 'No review rows found to import.' });
  }
  if (rawRows.length > 500) {
    return res.status(400).json({ success: false, message: 'Maximum 500 rows per import batch.' });
  }

  const allowedSource = ['csv_import', 'google_business_profile'].includes(defaultSource)
    ? defaultSource
    : 'csv_import';

  const preparedDocs = [];
  const errors = [];
  const seenKeysInBatch = new Set();

  rawRows.forEach((row, idx) => {
    const content = String(row.content || row.reviewText || row.comment || row.text || '').trim();
    if (content.length < 3) {
      errors.push({ row: idx + 1, reason: 'Feedback text is too short or empty.' });
      return;
    }

    let rating = null;
    if (row.rating !== undefined && row.rating !== null && String(row.rating).trim() !== '') {
      const parsedRating = Number(row.rating);
      if (Number.isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        errors.push({ row: idx + 1, reason: `Invalid rating "${row.rating}" (expected 1-5).` });
        return;
      }
      rating = Number(parsedRating.toFixed(1));
    }

    let publishedAt = new Date();
    if (row.publishedAt || row.date || row.reviewDate) {
      const d = new Date(row.publishedAt || row.date || row.reviewDate);
      if (!Number.isNaN(d.getTime())) {
        publishedAt = d;
      }
    }

    let sourceUrl = '';
    if (row.sourceUrl) {
      if (isSafeExternalUrl(String(row.sourceUrl))) {
        sourceUrl = String(row.sourceUrl).trim();
      } else {
        errors.push({ row: idx + 1, reason: 'Unsafe or invalid sourceUrl blocked.' });
        return;
      }
    }

    const dedupKey = buildDedupKey(brand._id, content, publishedAt);
    if (seenKeysInBatch.has(dedupKey)) return;
    seenKeysInBatch.add(dedupKey);

    const explicitLocation = String(row.location || '').trim();
    const loc = resolveLocationForMention(content, 'en', allowedSource, explicitLocation || undefined);

    const initialSentiment =
      rating !== null ? (rating >= 4 ? 'positive' : rating <= 2 ? 'negative' : 'neutral') : 'neutral';

    preparedDocs.push({
      brand: brand._id,
      organization: brand.organization || req.user?.organization || null,
      source: allowedSource,
      dataSource: 'real',
      isDemo: false,
      author: String(row.author || row.customer || 'Verified Customer').trim().slice(0, 120),
      content: content.slice(0, 5000),
      rating,
      sentiment: initialSentiment,
      location: loc.location,
      city: loc.city,
      state: loc.state,
      country: loc.country,
      sourceUrl,
      dedupKey,
      publishedAt,
      collectedAt: new Date(),
      provenance: 'First-Party Customer Feedback CSV Import',
      analysisStatus: 'pending',
    });
  });

  if (preparedDocs.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No valid feedback rows passed validation.',
      errors: errors.slice(0, 20),
    });
  }

  const existingKeys = new Set(
    (
      await BrandMention.find({
        brand: brand._id,
        dedupKey: { $in: preparedDocs.map((d) => d.dedupKey) },
      })
        .select('dedupKey')
        .lean()
    ).map((d) => d.dedupKey)
  );

  const toInsert = preparedDocs.filter((d) => !existingKeys.has(d.dedupKey));
  const duplicatesSkipped = preparedDocs.length - toInsert.length;

  let inserted = [];
  if (toInsert.length > 0) {
    inserted = await BrandMention.insertMany(toInsert, { ordered: false });
  }

  // Analyze up to first 40 newly imported reviews synchronously so UI updates cleanly; leave any remainder pending for Retry Analysis
  const toAnalyzeNow = inserted.slice(0, 40);
  const aiResult = await analyzeAndPersistFeedback(brand.name, toAnalyzeNow);

  brand.lastSyncedAt = new Date();
  await brand.save().catch((err) => logger.warn(`[Reviews] Could not update lastSyncedAt: ${err.message}`));
  await invalidateBrandBriefingCache(brand._id);

  res.status(201).json({
    success: true,
    message: `Imported ${inserted.length} feedback records (${duplicatesSkipped} duplicates skipped, ${aiResult.analyzed} AI-analyzed).`,
    stats: {
      submitted: rawRows.length,
      imported: inserted.length,
      duplicatesSkipped,
      validationErrors: errors.length,
      aiAnalyzed: aiResult.analyzed,
      aiFailed: aiResult.failed,
      pendingLater: Math.max(0, inserted.length - toAnalyzeNow.length),
    },
    errors: errors.slice(0, 20),
  });
});

/**
 * POST /api/reviews/brand/:brandId/retry-analysis
 * Retries Gemini AI analysis on pending or failed authorized feedback items.
 */
export const retryFeedbackAnalysis = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const pendingDocs = await BrandMention.find(
    buildRealMentionFilter({
      brand: brand._id,
      analysisStatus: { $in: ['pending', 'failed'] },
      source: { $ne: 'google_reviews' },
    })
  )
    .sort({ createdAt: -1 })
    .limit(30);

  if (pendingDocs.length === 0) {
    return res.status(200).json({
      success: true,
      message: 'No pending or failed feedback records require AI analysis.',
      analyzed: 0,
      failed: 0,
    });
  }

  const aiResult = await analyzeAndPersistFeedback(brand.name, pendingDocs);

  res.status(200).json({
    success: true,
    message: `Analyzed ${aiResult.analyzed} feedback items (${aiResult.failed} failed).`,
    analyzed: aiResult.analyzed,
    failed: aiResult.failed,
  });
});
