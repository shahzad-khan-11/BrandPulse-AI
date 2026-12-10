import crypto from 'crypto';
import mongoose from 'mongoose';
import Brand from '../models/Brand.js';
import BrandMention from '../models/BrandMention.js';
import NewsArticle from '../models/NewsArticle.js';
import DetectedIssue from '../models/DetectedIssue.js';
import ActionTask from '../models/ActionTask.js';
import ExecutiveReport from '../models/ExecutiveReport.js';
import Report from '../models/Report.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';
import BrandRepository from '../repositories/BrandRepository.js';
import { buildTenantScope } from '../utils/tenantScope.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';
import { getProviderCapabilities, isSafeExternalUrl } from './providerRegistry.js';
import { fetchPlaceDetailsAndSampleReviews } from './placesService.js';
import { syncAndAnalyzeNewsForBrand } from './newsService.js';
import { searchHelpKnowledgeBase, getSupportedRoutesForUser } from './copilotHelpService.js';
import logger from '../config/logger.js';

const TOOL_TIMEOUT_MS = 8000;

export const FORBIDDEN_COPILOT_ACTIONS = new Set([
  'delete_brand',
  'delete_account',
  'modify_password',
  'change_permissions',
  'publish_external_reply',
]);

const withTimeout = (promise, label = 'Copilot tool') =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${TOOL_TIMEOUT_MS}ms`)), TOOL_TIMEOUT_MS)
    ),
  ]);

const getCutoffFromRange = (dateRange = '30d') => {
  if (dateRange === '24h' || dateRange === 'today') return { days: 1, cutoff: new Date(Date.now() - 24 * 60 * 60 * 1000) };
  if (dateRange === '7d' || dateRange === '7days') return { days: 7, cutoff: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
  if (dateRange === '90d') return { days: 90, cutoff: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) };
  if (dateRange === 'all') return { days: 3650, cutoff: new Date(0) };
  return { days: 30, cutoff: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) };
};

const resolveAuthorizedBrand = async (user, brandIdArg, brandNameArg, fallbackBrandId) => {
  const scope = buildTenantScope(user, { isDeleted: { $ne: true }, isCompetitor: { $ne: true } });

  if (brandIdArg && mongoose.Types.ObjectId.isValid(String(brandIdArg))) {
    const byId = await BrandRepository.findOneForUser(user, { _id: brandIdArg });
    if (byId) return byId;
    return null; // Explicit invalid/unauthorized brandId must NEVER silently leak another org's brand
  }

  if (brandNameArg && String(brandNameArg).trim()) {
    const clean = String(brandNameArg).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const byName = await Brand.findOne(
      buildTenantScope(user, { name: { $regex: clean, $options: 'i' }, isDeleted: { $ne: true } })
    );
    if (byName) return byName;
  }

  if (fallbackBrandId && mongoose.Types.ObjectId.isValid(String(fallbackBrandId))) {
    const fb = await BrandRepository.findOneForUser(user, { _id: fallbackBrandId });
    if (fb) return fb;
  }

  return Brand.findOne(scope).sort({ createdAt: 1 });
};

const sanitizeText = (txt, max = 320) =>
  String(txt || '')
    .replace(/<\/?UNTRUSTED_EXTERNAL_CONTENT>/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const computeDeterministicHealth = (sentCounts) => {
  const pos = sentCounts.positive || 0;
  const neu = sentCounts.neutral || 0;
  const neg = sentCounts.negative || 0;
  const total = pos + neu + neg;
  if (total === 0) return null;
  const avgPolarity = (pos - neg) / total;
  return Math.round(((avgPolarity + 1) / 2) * 100);
};

/**
 * Gemini Function Calling Declarations (read-only tools + safe action proposal generator).
 */
export const COPILOT_TOOL_DECLARATIONS = [
  {
    name: 'getWorkspaceOverview',
    description: 'Returns summary counts across all brands in the authorized workspace: brand count, real mentions, synced news articles, unread notifications, and active critical issues.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'getAvailableBrands',
    description: 'Lists all brands and tracked competitors owned by the current user/organization.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'getBrandDetails',
    description: 'Returns metadata, website, keywords, Google Place ID linkage, monitoring status, and lastSyncedAt for a specific brand.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING', description: 'Optional brand ObjectId' },
        brandName: { type: 'STRING', description: 'Optional brand name if user names a brand' },
      },
    },
  },
  {
    name: 'getBrandPerformance',
    description: 'Computes deterministic Brand Health score, real mention counts, news article volume, and recent trend metrics over 7d, 30d, 90d, or all.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
        dateRange: { type: 'STRING', description: 'One of 24h, 7d, 30d, 90d, all' },
      },
    },
  },
  {
    name: 'getSentimentMetrics',
    description: 'Computes exact positive, neutral, and negative counts and percentage share across analyzed mentions and news articles.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
        dateRange: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getRecentMentions',
    description: 'Retrieves real customer mentions and social captures (excluding demo records and restricted Google Maps review text) with sentiment, channel, location, and source links.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
        sentiment: { type: 'STRING', description: 'Optional: positive, neutral, or negative' },
        source: { type: 'STRING', description: 'Optional channel/source filter' },
        limit: { type: 'INTEGER', description: 'Max records up to 15' },
      },
    },
  },
  {
    name: 'getLatestNews',
    description: 'Retrieves synced brand news articles with real headline, publisher, publishedAt date, sentiment, risk level, summary, and original source URL.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
        sentiment: { type: 'STRING' },
        limit: { type: 'INTEGER' },
      },
    },
  },
  {
    name: 'getCustomerReviews',
    description: 'Retrieves authorized first-party imported customer reviews and official Google Places aggregate rating/volume (policy compliant).',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
        sentiment: { type: 'STRING' },
        limit: { type: 'INTEGER' },
      },
    },
  },
  {
    name: 'getAvailableRatings',
    description: 'Computes deterministic star rating breakdown (5 to 1 stars) and average rating strictly across eligible rated feedback plus Google Places summary.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getCustomerComplaints',
    description: 'Aggregates real complaint categories from negative feedback/mentions with sample complaint summaries.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
        dateRange: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getTrendingTopics',
    description: 'Lists top recurring topics extracted from analyzed brand news articles and mentions.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
      },
    },
  },
  {
    name: 'compareBrands',
    description: 'Compares primary brand performance against persisted competitor brands or another workspace brand over an equal period.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        competitorName: { type: 'STRING' },
        dateRange: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getReputationRisks',
    description: 'Evaluates reputation risk level, negative/critical ratios, high-risk news articles, and persisted DetectedIssues with verification status.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getPriorityIssues',
    description: 'Retrieves open DetectedIssues, active ActionTasks, and urgent priority mentions.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getNotifications',
    description: 'Retrieves recent unread and priority notifications belonging strictly to the authenticated user.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getAvailableReports',
    description: 'Lists generated Executive Reports and manual reports for a brand with scores and creation timestamps.',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
        brandName: { type: 'STRING' },
      },
    },
  },
  {
    name: 'getIntegrationStatus',
    description: 'Inspects safe integration connectivity statuses (NewsAPI, Google News RSS, Google Places, YouTube, Reddit, Meta, X, n8n, Gemini, database connectivity).',
    parameters: {
      type: 'OBJECT',
      properties: {
        brandId: { type: 'STRING' },
      },
    },
  },
  {
    name: 'searchProjectHelp',
    description: 'Searches verified BrandPulse AI documentation & troubleshooting steps for user questions about how features work.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'User feature or troubleshooting question' },
      },
      required: ['query'],
    },
  },
  {
    name: 'getSupportedNavigation',
    description: 'Returns valid UI module tabs allowed for the current user so the assistant never invents routes.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'proposeWriteAction',
    description: 'Creates a structured confirmation proposal for a supported safe action (create_action_task, fetch_latest_news, evaluate_brand_issues, navigate_module, prepare_brand_form, prepare_report_form). Never auto-executes writes.',
    parameters: {
      type: 'OBJECT',
      properties: {
        actionType: {
          type: 'STRING',
          description: 'One of create_action_task, fetch_latest_news, evaluate_brand_issues, navigate_module, prepare_brand_form, prepare_report_form',
        },
        title: { type: 'STRING' },
        description: { type: 'STRING' },
        brandId: { type: 'STRING' },
        priority: { type: 'STRING' },
        tabId: { type: 'STRING' },
        dateRange: { type: 'STRING' },
      },
      required: ['actionType', 'title'],
    },
  },
];

/**
 * Executes a validated server-side tool cleanly scoped to req.user and verified context.
 */
export const executeCopilotTool = async ({ toolName, args = {}, user, activeContext = {}, collector }) => {
  const fallbackBrandId = activeContext.brandId || null;

  const run = async () => {
    switch (toolName) {
      case 'getWorkspaceOverview': {
        const brands = await Brand.find(
          buildTenantScope(user, { isDeleted: { $ne: true }, isCompetitor: { $ne: true } })
        )
          .select('_id name industry monitoringStatus lastSyncedAt')
          .lean();
        const brandIds = brands.map((b) => b._id);

        const [mentionCount, newsCount, unreadNotifs, openHighIssues] = await Promise.all([
          brandIds.length
            ? BrandMention.countDocuments(buildRealMentionFilter({ brand: { $in: brandIds } }))
            : 0,
          brandIds.length ? NewsArticle.countDocuments({ brandId: { $in: brandIds }, isRelevant: { $ne: false } }) : 0,
          Notification.countDocuments({ userId: user._id, isRead: false, isDeleted: { $ne: true } }),
          brandIds.length
            ? DetectedIssue.countDocuments({
                brand: { $in: brandIds },
                status: { $in: ['open', 'acknowledged', 'investigating'] },
                severity: { $in: ['high', 'critical'] },
              })
            : 0,
        ]);

        return {
          brandCount: brands.length,
          brands: brands.map((b) => ({ id: String(b._id), name: b.name, industry: b.industry || '', status: b.monitoringStatus })),
          realMentionsTotal: mentionCount,
          realNewsArticlesTotal: newsCount,
          unreadNotifications: unreadNotifs,
          openHighPriorityIssues: openHighIssues,
        };
      }

      case 'getAvailableBrands': {
        const brands = await Brand.find(buildTenantScope(user, { isDeleted: { $ne: true } }))
          .select('_id name industry website isCompetitor primaryBrand placeId monitoringStatus lastSyncedAt')
          .sort({ isCompetitor: 1, name: 1 })
          .lean();
        return {
          count: brands.length,
          brands: brands.map((b) => ({
            id: String(b._id),
            name: b.name,
            industry: b.industry || 'Unspecified',
            isCompetitor: Boolean(b.isCompetitor),
            hasGooglePlaceLinked: Boolean(b.placeId),
            monitoringStatus: b.monitoringStatus || 'idle',
            lastSyncedAt: b.lastSyncedAt || null,
          })),
        };
      }

      case 'getBrandDetails': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'Brand not found or not accessible in your workspace.' };
        return {
          id: String(brand._id),
          name: brand.name,
          industry: brand.industry || 'Unspecified',
          website: brand.website || '',
          keywords: brand.keywords || [],
          city: brand.city || 'Unspecified',
          country: brand.country || 'Unspecified',
          placeLinked: Boolean(brand.placeId),
          placeName: brand.placeName || '',
          formattedAddress: brand.formattedAddress || '',
          monitoringStatus: brand.monitoringStatus || 'idle',
          lastSyncedAt: brand.lastSyncedAt || null,
          alertRules: brand.alertRules || { negativeSpikePct: 40, minSampleSize: 3, ratingDropThreshold: 3.5 },
        };
      }

      case 'getBrandPerformance':
      case 'getSentimentMetrics': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };
        const range = args.dateRange || activeContext.dateRange || '30d';
        const { cutoff } = getCutoffFromRange(range);

        const [mentions, articles] = await Promise.all([
          BrandMention.find(
            buildRealMentionFilter({
              brand: brand._id,
              publishedAt: { $gte: cutoff },
              source: { $ne: 'google_reviews' },
            })
          )
            .select('sentiment source rating analysisStatus publishedAt')
            .lean(),
          NewsArticle.find({
            brandId: brand._id,
            isRelevant: { $ne: false },
            publishedAt: { $gte: cutoff },
          })
            .select('sentiment riskLevel analysisStatus publishedAt')
            .lean(),
        ]);

        const counts = { positive: 0, neutral: 0, negative: 0 };
        let unanalyzedCount = 0;

        for (const m of mentions) {
          if (m.analysisStatus === 'pending' || m.analysisStatus === 'failed') {
            unanalyzedCount += 1;
          } else if (counts[m.sentiment] !== undefined) {
            counts[m.sentiment] += 1;
          }
        }
        for (const a of articles) {
          if (a.analysisStatus === 'completed' && counts[a.sentiment] !== undefined) {
            counts[a.sentiment] += 1;
          } else if (a.analysisStatus !== 'completed') {
            unanalyzedCount += 1;
          }
        }

        const totalAnalyzed = counts.positive + counts.neutral + counts.negative;
        const healthScore = computeDeterministicHealth(counts);

        const result = {
          brandName: brand.name,
          brandId: String(brand._id),
          dateRange: range,
          sampleSize: mentions.length + articles.length,
          analyzedSampleSize: totalAnalyzed,
          unanalyzedCount,
          mentionsCount: mentions.length,
          newsArticlesCount: articles.length,
          sentimentCounts: counts,
          sentimentSharePct:
            totalAnalyzed > 0
              ? {
                  positive: Math.round((counts.positive / totalAnalyzed) * 100),
                  neutral: Math.round((counts.neutral / totalAnalyzed) * 100),
                  negative: Math.round((counts.negative / totalAnalyzed) * 100),
                }
              : null,
          brandHealthScore: healthScore,
          calculationBasis:
            totalAnalyzed > 0
              ? `Normalized polarity index (0-100) across ${totalAnalyzed} analyzed items in window "${range}".`
              : 'Insufficient analyzed mentions/articles in selected window.',
          lastSyncedAt: brand.lastSyncedAt || null,
        };

        collector?.metrics?.push(
          { label: 'Brand Health', value: healthScore !== null ? `${healthScore}/100` : 'Insufficient Data', tone: healthScore !== null && healthScore >= 60 ? 'positive' : 'neutral' },
          { label: 'Real Sample', value: String(result.sampleSize), tone: 'indigo' },
          { label: 'Positive', value: String(counts.positive), tone: 'positive' },
          { label: 'Negative', value: String(counts.negative), tone: counts.negative > 0 ? 'negative' : 'muted' }
        );

        if (totalAnalyzed > 0) {
          collector?.charts?.push({
            type: 'chart',
            title: `${brand.name} Sentiment Split (${range})`,
            data: {
              chartType: 'bar',
              items: [
                { label: 'Positive', value: counts.positive, color: '#10B981' },
                { label: 'Neutral', value: counts.neutral, color: '#F59E0B' },
                { label: 'Negative', value: counts.negative, color: '#E11D48' },
              ],
            },
          });
        }

        return result;
      }

      case 'getRecentMentions': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };
        const limit = Math.min(15, Math.max(1, Number(args.limit) || 10));

        const filter = buildRealMentionFilter({
          brand: brand._id,
          source: { $ne: 'google_reviews' },
        });
        if (['positive', 'neutral', 'negative'].includes(String(args.sentiment || '').toLowerCase())) {
          filter.sentiment = String(args.sentiment).toLowerCase();
        }
        if (args.source && String(args.source).trim()) {
          filter.source = String(args.source).trim().toLowerCase();
        }

        const docs = await BrandMention.find(filter).sort({ publishedAt: -1 }).limit(limit).lean();
        const items = docs.map((d) => {
          const url = isSafeExternalUrl(d.sourceUrl || d.url) ? d.sourceUrl || d.url : '';
          if (url && collector?.citations?.length < 8) {
            collector.citations.push({
              title: sanitizeText(d.content, 80),
              source: d.source,
              publishedAt: d.publishedAt ? new Date(d.publishedAt).toISOString().slice(0, 10) : '',
              url,
              kind: 'mention',
            });
          }
          return {
            source: d.source,
            author: sanitizeText(d.author || 'Anonymous', 60),
            sentiment: d.sentiment,
            complaintCategory: d.complaintCategory || 'None',
            location: d.location?.city && d.location.city !== 'Unknown' ? d.location.city : 'Unknown Location',
            publishedAt: d.publishedAt ? new Date(d.publishedAt).toISOString().slice(0, 10) : '',
            url,
            excerpt: sanitizeText(d.content, 240),
          };
        });

        return { brandName: brand.name, count: items.length, mentions: items };
      }

      case 'getLatestNews': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };
        const limit = Math.min(12, Math.max(1, Number(args.limit) || 8));

        const filter = { brandId: brand._id, isRelevant: { $ne: false } };
        if (['positive', 'neutral', 'negative'].includes(String(args.sentiment || '').toLowerCase())) {
          filter.sentiment = String(args.sentiment).toLowerCase();
        }

        const docs = await NewsArticle.find(filter).sort({ publishedAt: -1 }).limit(limit).lean();
        const articles = docs.map((a) => {
          const url = isSafeExternalUrl(a.url) ? a.url : '';
          if (url && collector?.citations?.length < 8) {
            collector.citations.push({
              title: sanitizeText(a.title, 100),
              source: sanitizeText(a.publisherName || a.source || 'News', 50),
              publishedAt: a.publishedAt ? new Date(a.publishedAt).toISOString().slice(0, 10) : '',
              url,
              kind: 'news',
            });
          }
          return {
            headline: sanitizeText(a.title, 160),
            publisher: sanitizeText(a.publisherName || a.source || 'Unknown Publisher', 60),
            publishedAt: a.publishedAt ? new Date(a.publishedAt).toISOString().slice(0, 10) : '',
            sentiment: a.sentiment,
            riskLevel: a.riskLevel,
            url,
            summary: sanitizeText(a.aiSummary || a.description || '', 220),
          };
        });

        return { brandName: brand.name, count: articles.length, articles };
      }

      case 'getCustomerReviews':
      case 'getAvailableRatings': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };

        const [placesSnapshot, authorizedReviews] = await Promise.all([
          brand.placeId ? fetchPlaceDetailsAndSampleReviews(brand.placeId) : Promise.resolve({ ok: false, place: null }),
          BrandMention.find(
            buildRealMentionFilter({
              brand: brand._id,
              source: { $in: ['csv_import', 'google_business_profile'] },
            })
          )
            .sort({ publishedAt: -1 })
            .limit(40)
            .lean(),
        ]);

        const starDist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        let sum = 0;
        let ratedCount = 0;
        for (const r of authorizedReviews) {
          if (typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5) {
            starDist[Math.round(r.rating)] = (starDist[Math.round(r.rating)] || 0) + 1;
            sum += r.rating;
            ratedCount += 1;
          }
        }

        const googlePlaceSummary =
          placesSnapshot?.ok && placesSnapshot.place
            ? {
                attribution: 'Powered by Google',
                placeName: placesSnapshot.place.name,
                formattedAddress: placesSnapshot.place.formattedAddress,
                rating: placesSnapshot.place.rating,
                userRatingCount: placesSnapshot.place.userRatingCount,
                googleMapsUri: placesSnapshot.place.googleMapsUri,
                policyNotice:
                  'Google Places supplies aggregate rating & total volume (sample text snippets are not persisted or forwarded to external AI per Google Places policy).',
              }
            : null;

        if (googlePlaceSummary?.googleMapsUri && collector?.citations?.length < 8) {
          collector.citations.push({
            title: `${googlePlaceSummary.placeName} (${googlePlaceSummary.rating ?? 'N/A'}★ / ${googlePlaceSummary.userRatingCount ?? 0} Google reviews)`,
            source: 'Google Places (Powered by Google)',
            publishedAt: new Date().toISOString().slice(0, 10),
            url: googlePlaceSummary.googleMapsUri,
            kind: 'place',
          });
        }

        return {
          brandName: brand.name,
          googlePlaceSummary,
          authorizedImportedReviewsCount: authorizedReviews.length,
          firstPartyRatedCount: ratedCount,
          firstPartyAverageRating: ratedCount > 0 ? Number((sum / ratedCount).toFixed(2)) : null,
          starDistribution: ratedCount > 0 ? starDist : null,
          recentAuthorizedReviews: authorizedReviews.slice(0, Number(args.limit) || 6).map((r) => ({
            author: sanitizeText(r.author || 'Verified Customer', 50),
            rating: r.rating,
            sentiment: r.sentiment,
            complaintCategory: r.complaintCategory || 'None',
            publishedAt: r.publishedAt ? new Date(r.publishedAt).toISOString().slice(0, 10) : '',
            excerpt: sanitizeText(r.content, 200),
          })),
        };
      }

      case 'getCustomerComplaints': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };
        const { cutoff } = getCutoffFromRange(args.dateRange || '30d');

        const negDocs = await BrandMention.find(
          buildRealMentionFilter({
            brand: brand._id,
            sentiment: 'negative',
            publishedAt: { $gte: cutoff },
            source: { $ne: 'google_reviews' },
          })
        )
          .sort({ publishedAt: -1 })
          .limit(100)
          .lean();

        const counts = new Map();
        for (const d of negDocs) {
          const cat = d.complaintCategory && d.complaintCategory !== 'None' ? d.complaintCategory : 'General Negative Feedback';
          counts.set(cat, (counts.get(cat) || 0) + 1);
        }

        const categories = Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([category, count]) => ({ category, count }));

        if (categories.length > 0) {
          collector?.tables?.push({
            type: 'table',
            title: `${brand.name} Top Customer Complaints`,
            data: {
              headers: ['Complaint Category', 'Count'],
              rows: categories.slice(0, 6).map((c) => [c.category, String(c.count)]),
            },
          });
        }

        return {
          brandName: brand.name,
          totalNegativeItems: negDocs.length,
          categories,
          examples: negDocs.slice(0, 5).map((d) => ({
            source: d.source,
            category: d.complaintCategory || 'General Negative Feedback',
            excerpt: sanitizeText(d.content, 180),
            publishedAt: d.publishedAt ? new Date(d.publishedAt).toISOString().slice(0, 10) : '',
          })),
        };
      }

      case 'getTrendingTopics': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };

        const [mentions, articles] = await Promise.all([
          BrandMention.find(buildRealMentionFilter({ brand: brand._id, source: { $ne: 'google_reviews' } }))
            .select('aiTopics topics')
            .limit(150)
            .lean(),
          NewsArticle.find({ brandId: brand._id, isRelevant: { $ne: false } })
            .select('topics')
            .limit(60)
            .lean(),
        ]);

        const topicMap = new Map();
        for (const m of mentions) {
          for (const t of [...(m.aiTopics || []), ...(m.topics || [])]) {
            const k = sanitizeText(t, 40);
            if (k) topicMap.set(k, (topicMap.get(k) || 0) + 1);
          }
        }
        for (const a of articles) {
          for (const t of a.topics || []) {
            const k = sanitizeText(t, 40);
            if (k) topicMap.set(k, (topicMap.get(k) || 0) + 1);
          }
        }

        const topics = Array.from(topicMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([topic, count]) => ({ topic, count }));

        return { brandName: brand.name, topics };
      }

      case 'compareBrands': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, null, fallbackBrandId);
        if (!brand) return { error: 'No primary brand found.' };
        const range = args.dateRange || '30d';
        const { cutoff } = getCutoffFromRange(range);

        const competitors = await Brand.find(
          buildTenantScope(user, { isCompetitor: true, primaryBrand: brand._id, isDeleted: { $ne: true } })
        ).lean();

        const extraNamed =
          args.competitorName && competitors.length === 0
            ? await Brand.find(
                buildTenantScope(user, {
                  name: { $regex: String(args.competitorName).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' },
                  isDeleted: { $ne: true },
                })
              ).lean()
            : [];

        const candidates = [brand, ...competitors, ...extraNamed].slice(0, 5);
        const comparison = await Promise.all(
          candidates.map(async (b) => {
            const [mCount, aList, placeRes] = await Promise.all([
              BrandMention.find(
                buildRealMentionFilter({ brand: b._id, publishedAt: { $gte: cutoff }, source: { $ne: 'google_reviews' } })
              )
                .select('sentiment analysisStatus')
                .lean(),
              NewsArticle.find({ brandId: b._id, isRelevant: { $ne: false }, publishedAt: { $gte: cutoff } })
                .select('sentiment analysisStatus')
                .lean(),
              b.placeId ? fetchPlaceDetailsAndSampleReviews(b.placeId) : Promise.resolve(null),
            ]);

            const counts = { positive: 0, neutral: 0, negative: 0 };
            for (const m of mCount) {
              if (m.analysisStatus !== 'pending' && m.analysisStatus !== 'failed' && counts[m.sentiment] !== undefined) {
                counts[m.sentiment] += 1;
              }
            }
            for (const a of aList) {
              if (a.analysisStatus === 'completed' && counts[a.sentiment] !== undefined) {
                counts[a.sentiment] += 1;
              }
            }

            return {
              name: b.name,
              isCompetitor: Boolean(b.isCompetitor),
              collectedTotal: mCount.length + aList.length,
              healthScore: computeDeterministicHealth(counts),
              positiveCount: counts.positive,
              negativeCount: counts.negative,
              googlePlacesRating: placeRes?.ok && placeRes.place ? placeRes.place.rating : null,
            };
          })
        );

        if (comparison.length > 1) {
          collector?.tables?.push({
            type: 'table',
            title: `Brand Comparison (${range})`,
            data: {
              headers: ['Brand', 'Collected Items', 'Health Score', 'Google Rating'],
              rows: comparison.map((c) => [
                c.name,
                String(c.collectedTotal),
                c.healthScore !== null ? `${c.healthScore}/100` : 'Insufficient Data',
                c.googlePlacesRating !== null ? `${c.googlePlacesRating}/5` : 'N/A',
              ]),
            },
          });
        }

        return {
          window: range,
          disclaimer: 'Reflects volume captured in BrandPulse AI sources only — not total global market share.',
          brandsCompared: comparison,
        };
      }

      case 'getReputationRisks':
      case 'getPriorityIssues': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };

        const [issues, tasks, highNews] = await Promise.all([
          DetectedIssue.find({ brand: brand._id }).sort({ status: 1, latestActivityAt: -1 }).limit(10).lean(),
          ActionTask.find({ brand: brand._id, status: { $ne: 'resolved' } }).sort({ createdAt: -1 }).limit(10).lean(),
          NewsArticle.find({
            brandId: brand._id,
            isRelevant: { $ne: false },
            riskLevel: { $in: ['High', 'Critical'] },
          })
            .sort({ publishedAt: -1 })
            .limit(6)
            .lean(),
        ]);

        for (const n of highNews.slice(0, 3)) {
          if (isSafeExternalUrl(n.url) && collector?.citations?.length < 8) {
            collector.citations.push({
              title: sanitizeText(n.title, 100),
              source: sanitizeText(n.publisherName || 'News', 50),
              publishedAt: n.publishedAt ? new Date(n.publishedAt).toISOString().slice(0, 10) : '',
              url: n.url,
              kind: 'news',
            });
          }
        }

        return {
          brandName: brand.name,
          persistedIssuesCount: issues.length,
          issues: issues.map((i) => ({
            id: String(i._id),
            title: i.title,
            category: i.category,
            severity: i.severity,
            status: i.status,
            isUnverifiedAllegation: Boolean(i.isUnverifiedAllegation),
            sampleCount: i.sampleCount,
            ruleTriggered: i.ruleTriggered,
          })),
          openTasksCount: tasks.length,
          openTasks: tasks.map((t) => ({
            id: String(t._id),
            title: t.title,
            priority: t.priority,
            status: t.status,
          })),
          highRiskNews: highNews.map((n) => ({
            headline: sanitizeText(n.title, 150),
            publisher: n.publisherName || 'News',
            riskLevel: n.riskLevel,
            url: isSafeExternalUrl(n.url) ? n.url : '',
          })),
        };
      }

      case 'getNotifications': {
        const query = { userId: user._id, isDeleted: { $ne: true } };
        if (args.brandId && mongoose.Types.ObjectId.isValid(String(args.brandId))) {
          query.brandId = args.brandId;
        }
        const items = await Notification.find(query).sort({ createdAt: -1 }).limit(10).lean();
        return {
          unreadCount: items.filter((n) => !n.isRead).length,
          notifications: items.map((n) => ({
            title: n.title,
            message: sanitizeText(n.message, 160),
            priority: n.priority,
            category: n.category,
            isRead: Boolean(n.isRead),
            createdAt: n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : '',
          })),
        };
      }

      case 'getAvailableReports': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, args.brandName, fallbackBrandId);
        if (!brand) return { error: 'No accessible brand found.' };
        const [execReports, manualReports] = await Promise.all([
          ExecutiveReport.find({ brand: brand._id }).sort({ createdAt: -1 }).limit(6).lean(),
          Report.find({ brand: brand._id }).sort({ createdAt: -1 }).limit(6).lean(),
        ]);

        return {
          brandName: brand.name,
          executiveReports: execReports.map((r) => ({
            id: String(r._id),
            name: r.name,
            healthScore: r.stats?.brandHealthScore ?? null,
            totalMentions: r.stats?.totalMentions ?? 0,
            createdAt: r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : '',
          })),
          manualReports: manualReports.map((r) => ({
            id: String(r._id),
            name: r.name,
            createdAt: r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : '',
          })),
        };
      }

      case 'getIntegrationStatus': {
        const brand = await resolveAuthorizedBrand(user, args.brandId, null, fallbackBrandId);
        const caps = getProviderCapabilities({
          brandWebsite: brand?.website || '',
          placeId: brand?.placeId || '',
        });
        const isAdmin = user?.role === 'admin';
        const base = {
          providers: caps.map((c) => ({
            id: c.id,
            name: c.name,
            status: c.status,
            label: c.label,
            description: c.description,
          })),
          databaseStatus: mongoose.connection.readyState === 1 ? 'connected' : 'unavailable',
          smtpPolicy:
            process.env.NODE_ENV === 'production'
              ? 'Optional SMTP disabled in production; direct password + JWT login active without email dependency.'
              : 'Direct password + JWT login active; optional SMTP alerts available when configured.',
        };
        if (isAdmin) {
          base.adminDiagnostics = {
            missingEnvVarNames: caps.flatMap((c) => c.missingEnv || []),
            environmentMode: process.env.NODE_ENV || 'development',
          };
        }
        return base;
      }

      case 'searchProjectHelp': {
        const results = searchHelpKnowledgeBase(args.query || '', user);
        if (results.routes?.length && collector?.navigationSuggestions?.length < 3) {
          for (const r of results.routes.slice(0, 2)) {
            collector.navigationSuggestions.push({
              tabId: r.tabId,
              label: `Open ${r.name}`,
              reason: r.description,
            });
          }
        }
        return results;
      }

      case 'getSupportedNavigation': {
        return { routes: getSupportedRoutesForUser(user) };
      }

      case 'proposeWriteAction': {
        const allowedTypes = new Set([
          'create_action_task',
          'fetch_latest_news',
          'evaluate_brand_issues',
          'navigate_module',
          'prepare_brand_form',
          'prepare_report_form',
        ]);
        const actionType = String(args.actionType || '');
        if (!allowedTypes.has(actionType)) {
          return { error: `Action "${actionType}" is not allowed.` };
        }
        const brand = await resolveAuthorizedBrand(user, args.brandId, null, fallbackBrandId);
        const proposal = {
          proposalId: crypto.randomUUID(),
          actionType,
          title: sanitizeText(args.title || 'Confirm Proposed Action', 120),
          description: sanitizeText(
            args.description || `Requires explicit confirmation before executing ${actionType}.`,
            300
          ),
          details: {
            brandId: brand ? String(brand._id) : null,
            brandName: brand ? brand.name : null,
            priority: ['low', 'medium', 'high', 'critical'].includes(args.priority) ? args.priority : 'medium',
            tabId: args.tabId || null,
            dateRange: args.dateRange || '7d',
          },
          status: 'pending',
        };
        if (collector) {
          collector.actionProposal = proposal;
        }
        return {
          proposed: true,
          requiresUserConfirmation: true,
          proposal,
        };
      }

      default:
        return { error: `Unknown or unauthorized tool "${toolName}"` };
    }
  };

  try {
    return await withTimeout(run(), `Tool:${toolName}`);
  } catch (err) {
    logger.warn(`[Copilot Tools] Tool "${toolName}" error: ${err.message}`);
    return { error: err.message || 'Tool execution failed.' };
  }
};

/**
 * Validates and executes an explicitly user-confirmed safe action proposal.
 * Prevents unauthorized writes, cross-tenant writes, and duplicate replays.
 */
export const executeConfirmedCopilotAction = async ({ proposal, thread, user, reqMeta = {} }) => {
  if (!proposal || typeof proposal !== 'object') {
    return { ok: false, status: 400, message: 'Invalid action proposal payload.' };
  }
  const { proposalId, actionType, title, description, details = {} } = proposal;

  if (FORBIDDEN_COPILOT_ACTIONS.has(actionType)) {
    return { ok: false, status: 403, message: `Action "${actionType}" is strictly forbidden for AI automation.` };
  }

  if (thread && proposalId && thread.executedProposalIds?.includes(proposalId)) {
    return { ok: false, status: 409, message: 'This confirmed action was already executed.' };
  }

  let executionMessage = '';
  let navigationTab = null;

  switch (actionType) {
    case 'create_action_task': {
      const brand = await resolveAuthorizedBrand(user, details.brandId, details.brandName, thread?.brandId);
      if (!brand) return { ok: false, status: 404, message: 'Target brand not found or unauthorized.' };

      const task = await ActionTask.create({
        brand: brand._id,
        organization: brand.organization || user.organization || null,
        title: sanitizeText(title || 'Follow-up Brand Task', 180),
        description: sanitizeText(description || '', 1200),
        priority: ['low', 'medium', 'high', 'critical'].includes(details.priority) ? details.priority : 'medium',
        status: 'todo',
        assignedToName: user.name || 'User',
        resolutionHistory: [
          {
            status: 'todo',
            note: 'Created via confirmed BrandPulse Copilot proposal',
            changedAt: new Date(),
            changedByName: user.name || 'User',
          },
        ],
        createdBy: user._id,
      });
      executionMessage = `Created action task "${task.title}" under ${brand.name}.`;
      navigationTab = 'action-center';
      break;
    }

    case 'fetch_latest_news': {
      const brand = await resolveAuthorizedBrand(user, details.brandId, details.brandName, thread?.brandId);
      if (!brand) return { ok: false, status: 404, message: 'Target brand not found or unauthorized.' };
      const syncResult = await syncAndAnalyzeNewsForBrand({
        brandDoc: brand,
        user,
        dateRange: ['24h', '7d', '30d'].includes(details.dateRange) ? details.dateRange : '7d',
        force: true,
      });
      executionMessage = `Synced latest news for ${brand.name} (${syncResult.newlyFetched || 0} new articles processed).`;
      navigationTab = 'news-media';
      break;
    }

    case 'evaluate_brand_issues': {
      const brand = await resolveAuthorizedBrand(user, details.brandId, details.brandName, thread?.brandId);
      if (!brand) return { ok: false, status: 404, message: 'Target brand not found or unauthorized.' };
      navigationTab = 'action-center';
      executionMessage = `Open the Action Center for ${brand.name} and click Evaluate Evidence to trigger fresh rule evaluation.`;
      break;
    }

    case 'navigate_module':
    case 'prepare_brand_form':
    case 'prepare_report_form': {
      const validRoutes = new Set(getSupportedRoutesForUser(user).map((r) => r.tabId));
      const fallbackTab =
        actionType === 'prepare_brand_form'
          ? 'brands'
          : actionType === 'prepare_report_form'
            ? 'reports'
            : 'dashboard';
      navigationTab = validRoutes.has(details.tabId) ? details.tabId : fallbackTab;
      executionMessage = `Ready to open "${navigationTab}".`;
      break;
    }

    default:
      return { ok: false, status: 400, message: `Unsupported action type "${actionType}".` };
  }

  if (thread && proposalId) {
    thread.executedProposalIds.push(proposalId);
    const targetMsg = thread.messages.find((m) => m.actionProposal?.proposalId === proposalId);
    if (targetMsg && targetMsg.actionProposal) {
      targetMsg.actionProposal.status = 'executed';
      targetMsg.actionProposal.executionMessage = executionMessage;
    }
    await thread.save();
  }

  await AuditLog.create({
    user: user._id,
    action: `COPILOT_CONFIRMED_${actionType.toUpperCase()}`,
    severity: 'low',
    details: { proposalId, brandId: details.brandId || null, executionMessage },
    ipAddress: reqMeta.ip || '',
    userAgent: reqMeta.userAgent || '',
  }).catch((e) => logger.warn(`[Copilot Audit] Audit log write skipped: ${e.message}`));

  return {
    ok: true,
    status: 200,
    message: executionMessage,
    navigationTab,
  };
};
