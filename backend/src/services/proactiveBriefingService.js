import crypto from 'crypto';
import NewsArticle from '../models/NewsArticle.js';
import DetectedIssue from '../models/DetectedIssue.js';
import ProactiveBriefing from '../models/ProactiveBriefing.js';
import { getCanonicalBrandAnalytics } from './canonicalAnalyticsService.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { geminiQueue } from '../utils/geminiQueue.js';
import logger from '../config/logger.js';

const BRIEFING_MODEL_ID = 'gemini-3.1-flash-lite';
const BRIEFING_MEM_TTL_MS = 15 * 60 * 1000;
const briefingMemCache = new Map();

const SHOPPING_AD_REGEX = /\b(deal|deals|discount|offer|offers|coupon|promo\s+code|cashback|price\s+drop|under\s+rs\.?|sale\s+live)\b/i;

/**
 * Ranks brand news strictly by brand centrality, severity, and reputation relevance,
 * pushing generic shopping/promotional articles behind actual developments.
 */
const rankArticlesForBriefing = (articles = []) =>
  [...articles].sort((a, b) => {
    const scoreArticle = (art) => {
      let s = 0;
      if (art.primarySubject) s += 40;
      if (art.riskLevel === 'Critical') s += 50;
      else if (art.riskLevel === 'High') s += 35;
      else if (art.riskLevel === 'Medium') s += 15;
      if (art.sentiment === 'negative') s += 12;
      if (SHOPPING_AD_REGEX.test(art.title || '')) s -= 45;
      s += (Number(art.confidence) || 50) * 0.2;
      return s;
    };
    return scoreArticle(b) - scoreArticle(a);
  });

/**
 * Generates or retrieves a cached real-data dashboard briefing for a brand
 * using the canonical analytics engine so KPIs & briefing numbers match identically.
 */
export const getOrBuildProactiveBriefing = async ({ brand, dateRange = '7d', forceRefresh = false }) => {
  const recentCutoff = new Date(Date.now() - (dateRange === '30d' ? 30 : 7) * 24 * 60 * 60 * 1000);

  const [canonical, rawArticles, openIssues] = await Promise.all([
    getCanonicalBrandAnalytics({ brandId: brand._id, brandDoc: brand, dateRange }),
    NewsArticle.find({
      brandId: brand._id,
      isRelevant: { $ne: false },
      publishedAt: { $gte: recentCutoff },
    })
      .sort({ publishedAt: -1 })
      .limit(20)
      .select('title publisherName sentiment riskLevel primarySubject confidence url publishedAt analysisStatus topics')
      .lean(),
    DetectedIssue.find({
      brand: brand._id,
      status: { $in: ['open', 'acknowledged', 'investigating'] },
    })
      .sort({ latestActivityAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const rankedArticles = rankArticlesForBriefing(rawArticles);
  const topArticle = rankedArticles[0] || null;

  const fingerprintRaw = [
    String(brand._id),
    BRIEFING_MODEL_ID,
    canonical?.dateRange || '7d',
    canonical?.totalMentions || 0,
    canonical?.brandHealthScore ?? 'null',
    canonical?.sentimentBreakdown?.positive || 0,
    canonical?.sentimentBreakdown?.negative || 0,
    openIssues.length,
    brand.lastSyncedAt ? new Date(brand.lastSyncedAt).toISOString() : 'nosync',
    topArticle?._id ? String(topArticle._id) : 'none',
  ].join('|');
  const dataFingerprint = crypto.createHash('sha1').update(fingerprintRaw).digest('hex');
  const memCacheKey = `${String(brand._id)}:${canonical?.dateRange || '7d'}:${dataFingerprint}`;

  if (!forceRefresh) {
    const memHit = briefingMemCache.get(memCacheKey);
    if (memHit && memHit.expiresAt > Date.now()) {
      return { ...memHit.data, fromCache: true };
    }
    const cached = await ProactiveBriefing.findOne({
      brand: brand._id,
      organization: brand.organization || null,
      dataFingerprint,
      expiresAt: { $gt: new Date() },
    }).lean();
    if (cached) {
      briefingMemCache.set(memCacheKey, { expiresAt: Date.now() + BRIEFING_MEM_TTL_MS, data: cached });
      return { ...cached, fromCache: true };
    }
  }

  const pos = canonical?.sentimentBreakdown?.positive || 0;
  const neu = canonical?.sentimentBreakdown?.neutral || 0;
  const neg = canonical?.sentimentBreakdown?.negative || 0;
  const totalCount = canonical?.totalMentions || 0;
  const analyzedCount = canonical?.analyzedCount || 0;
  const healthScore = canonical?.brandHealthScore ?? null;
  const topComplaintList = (canonical?.complaintCategories || [])
    .slice(0, 3)
    .map((c) => `${c.category} (${c.count})`);

  const highIssues = openIssues.filter((i) => i.severity === 'high' || i.severity === 'critical');
  const highRiskArticle = rankedArticles.find((a) => a.riskLevel === 'High' || a.riskLevel === 'Critical');

  const topAlert =
    highIssues[0]
      ? {
          title: highIssues[0].title,
          severity: highIssues[0].severity,
          reason: highIssues[0].description || highIssues[0].ruleTriggered || 'Elevated issue detected.',
          url: highIssues[0].supportingUrls?.[0]?.url || '',
        }
      : highRiskArticle
        ? {
            title: highRiskArticle.title,
            severity: highRiskArticle.riskLevel.toLowerCase(),
            reason: `Flagged by ${highRiskArticle.publisherName || 'News'} (requires verification/review).`,
            url: highRiskArticle.url || '',
          }
        : { title: '', severity: '', reason: '', url: '' };

  const headline = `AI Brand Briefing`;
  let summary = `No eligible mentions or news articles found for ${brand.name} in the ${canonical?.dateRange || '7d'} window. Sync feeds or import customer feedback CSV to compile a briefing.`;
  const highlights = [];

  if (totalCount > 0) {
    summary =
      healthScore !== null
        ? `${brand.name} recorded ${totalCount} unique conversation(s) (${canonical.newsCount} news, ${canonical.mentionsCount} social/feedback) with a ${healthScore}/100 Brand Health score (${pos} positive, ${neu} neutral, ${neg} negative).`
        : `${brand.name} collected ${totalCount} unique item(s) in this window; AI sentiment analysis is pending.`;

    if (topArticle && !SHOPPING_AD_REGEX.test(topArticle.title || '')) {
      highlights.push(`Key news: "${topArticle.title}" (${topArticle.publisherName || 'News'})`);
    } else if (rankedArticles[0]) {
      highlights.push(`Recent news: "${rankedArticles[0].title}" (${rankedArticles[0].publisherName || 'News'})`);
    }
    if (topComplaintList.length > 0) {
      highlights.push(`Customer concerns: ${topComplaintList.join(', ')}`);
    }
    if (openIssues.length > 0) {
      highlights.push(`${openIssues.length} open issue(s) queued in Action Center.`);
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (apiKey && apiKey !== 'PLACEHOLDER' && !apiKey.startsWith('your_') && analyzedCount >= 2) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
          model: 'gemini-3.1-flash-lite',
          generationConfig: { responseMimeType: 'application/json', temperature: 0.15 },
        });
        const prompt = `Summarize the current brand performance and reputation developments for "${brand.name}" in 2 clear executive sentences.
Strictly use these canonical counts (NEVER change numbers):
- Window: ${canonical.dateRange}, Total conversations: ${totalCount} (${canonical.newsCount} news, ${canonical.mentionsCount} mentions/reviews), Health Score: ${healthScore}/100
- Sentiment: ${pos} positive, ${neu} neutral, ${neg} negative
- Top complaint themes: ${topComplaintList.join(', ') || 'None'}
- Top non-promotional news headline: ${topArticle?.title || 'None'}
- High-priority alert: ${topAlert.title || 'None'}
Return JSON only: { "summary": "..." }`;
        const res = await geminiQueue.enqueue(() => model.generateContent(prompt), {
          label: `Proactive Briefing (${brand.name})`,
        });
        const parsed = JSON.parse(res.response.text());
        if (parsed?.summary && typeof parsed.summary === 'string') {
          summary = parsed.summary.trim().slice(0, 460);
        }
      } catch (err) {
        logger.debug(`[Briefing] Using deterministic summary for ${brand.name}: ${err.message}`);
      }
    }
  }

  const suggestedActions = [];
  if (topAlert.title) {
    suggestedActions.push({
      label: 'Investigate Issue',
      tabId: 'action-center',
      prompt: `Investigate the alert "${topAlert.title}" for ${brand.name} and explain supporting evidence.`,
    });
  }
  if (rankedArticles.length > 0) {
    suggestedActions.push({
      label: 'View Supporting Sources',
      tabId: 'news-media',
      prompt: `Which news articles are affecting ${brand.name}'s reputation right now?`,
    });
  } else {
    suggestedActions.push({
      label: 'Fetch Latest News',
      tabId: 'news-media',
      prompt: `How do I fetch latest news for ${brand.name}?`,
    });
  }
  if (topComplaintList.length > 0) {
    suggestedActions.push({
      label: 'Inspect Complaints',
      tabId: 'reviews-ratings',
      prompt: `What are ${brand.name} customers complaining about most?`,
    });
  }

  const doc = await ProactiveBriefing.findOneAndUpdate(
    { brand: brand._id, organization: brand.organization || null },
    {
      $set: {
        dataFingerprint,
        headline,
        summary,
        stats: {
          totalMentions: totalCount,
          totalNews: canonical?.newsCount || 0,
          healthScore,
          openHighIssues: highIssues.length,
        },
        highlights,
        topAlert,
        suggestedActions,
        generatedAt: new Date(),
        expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
      },
    },
    { upsert: true, new: true }
  ).lean();

  if (briefingMemCache.size > 100) {
    const oldest = briefingMemCache.keys().next().value;
    briefingMemCache.delete(oldest);
  }
  const resultPayload = { ...doc, fromCache: false, dateRange: canonical?.dateRange || dateRange };
  briefingMemCache.set(memCacheKey, { expiresAt: Date.now() + BRIEFING_MEM_TTL_MS, data: resultPayload });
  return resultPayload;
};
