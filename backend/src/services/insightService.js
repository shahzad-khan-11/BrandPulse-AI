import crypto from 'crypto';
import { GoogleGenerativeAI } from '@google/generative-ai';
import logger from '../config/logger.js';
import AIInsight from '../models/AIInsight.js';
import BrandRepository from '../repositories/BrandRepository.js';
import { geminiQueue } from '../utils/geminiQueue.js';

const INSIGHT_MODEL_ID = 'gemini-3.1-flash-lite';
const insightFingerprintCache = new Map();

let genAI = null;

const getGenAIClient = () => {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is missing.');
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
};

export const generateInsightFallback = (mentions, brandContext = {}) => {
  const total = mentions.length;
  const negative = mentions.filter((m) => m.sentiment === 'negative').length;
  const positive = mentions.filter((m) => m.sentiment === 'positive').length;
  const neutral = total - negative - positive;

  const targetCity = brandContext.targetCity && brandContext.targetCity !== 'Unknown'
    ? brandContext.targetCity
    : null;

  if (total === 0) {
    return {
      brandHealthScore: 0,
      insufficientData: true,
      brandHealthSummary: `Insufficient monitored data for ${brandContext.name || 'this brand'}. Sync news or import customer feedback to generate insights.`,
      customerSatisfactionTrend: 'Insufficient Data',
      positiveVsNegativeTrend: '0 positive vs 0 negative real mentions.',
      emergingIssues: [],
      mostDiscussedTopics: [],
      mostAffectedLocations: [],
      topComplaintCategories: [],
      reputationRiskSummary: 'Insufficient Data — no real mentions collected yet.',
      recommendations: [],
      generatedAt: new Date(),
    };
  }

  const brandHealthScore = Math.max(
    0,
    Math.min(100, Math.round(((positive * 100 + neutral * 55 + negative * 10) / total)))
  );

  const locSet = new Set();
  const topicCounts = {};
  mentions.forEach((m) => {
    if (m.location?.city && m.location.city !== 'Unknown') {
      locSet.add(`${m.location.city}${m.location.state && m.location.state !== 'Unknown' ? `, ${m.location.state}` : ''}`);
    }
    const theme = Array.isArray(m.aiAnalysis?.keyThemes) ? m.aiAnalysis.keyThemes[0] : null;
    if (theme && !/^fallback/i.test(theme)) {
      topicCounts[theme] = (topicCounts[theme] || 0) + 1;
    }
  });

  const topTopics = Object.entries(topicCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t]) => t);

  return {
    brandHealthScore,
    insufficientData: false,
    brandHealthSummary: `${brandContext.name || 'This brand'} has an empirical score of ${brandHealthScore}/100 across ${total} real monitored mention(s).`,
    customerSatisfactionTrend:
      negative > positive
        ? `Negative sentiment (${negative}) outweighs positive (${positive}) in collected items.`
        : positive > negative
        ? `Positive sentiment (${positive}) leads negative (${negative}) in collected items.`
        : `Balanced sentiment across ${total} collected mention(s).`,
    positiveVsNegativeTrend: `${positive} positive vs ${negative} negative real mentions (${neutral} neutral).`,
    emergingIssues:
      negative > 0
        ? [
            JSON.stringify({
              title: 'Negative Feedback Cluster',
              mentionCount: negative,
              priority: negative >= 3 ? 'high' : 'medium',
              summary: `${negative} negative real mention(s) detected${targetCity ? ` (brand location: ${targetCity})` : ''}.`,
            }),
          ]
        : [],
    mostDiscussedTopics: topTopics,
    mostAffectedLocations: Array.from(locSet).slice(0, 5),
    topComplaintCategories: [],
    reputationRiskSummary:
      negative > 0
        ? `${negative} negative real mention(s) require manual review.`
        : 'No negative mentions detected in the analyzed sample.',
    recommendations: negative > 0
      ? [
          {
            title: 'Investigate Negative Mentions',
            description: `Review the ${negative} negative real mention(s) collected for ${brandContext.name || 'this brand'} and trace root causes.`,
            priority: negative >= 3 ? 'high' : 'medium',
            reason: `${negative} out of ${total} real mentions carried negative sentiment.`,
            suggestedAction: 'Open Priority Queue to inspect supporting URLs and log follow-up actions.',
          },
        ]
      : [],
    generatedAt: new Date(),
  };
};

/**
 * Generates and saves AI Insights and Recommendations for a brand.
 * 
 * @param {string} brandId Mongoose Object ID of the brand
 * @param {Array} mentions List of Mongoose brand mention documents
 * @param {boolean} forceRefresh If true, recalculates even if cache exists
 * @returns {Promise<object>} The generated AIInsight document
 */
export const calculateBrandInsights = async (brandId, mentions, forceRefresh = false) => {
  const safeMentions = Array.isArray(mentions) ? mentions : [];
  const latestId = safeMentions[0]?._id ? String(safeMentions[0]._id) : 'none';
  const fingerprint = crypto
    .createHash('sha1')
    .update(`${String(brandId)}|${INSIGHT_MODEL_ID}|${safeMentions.length}|${latestId}`)
    .digest('hex');

  if (!forceRefresh) {
    const cached = await AIInsight.findOne({ brand: brandId }).sort({ createdAt: -1 }).lean();
    if (cached) {
      const sameData = insightFingerprintCache.get(String(brandId)) === fingerprint;
      const diffMs = Date.now() - new Date(cached.generatedAt).getTime();
      const diffHrs = diffMs / (1000 * 60 * 60);
      if (sameData || diffHrs < 1.0) {
        insightFingerprintCache.set(String(brandId), fingerprint);
        logger.info(`Returning cached AI insights for brand ${brandId}`);
        return cached;
      }
    }
  }

  logger.info(`Calculating fresh AI insights for brand ${brandId}...`);

  const brand = await BrandRepository.findOne({ _id: brandId });
  const brandContext = brand ? {
    targetCity: brand.city || 'Unknown',
    targetState: brand.state || 'Unknown',
    targetRegion: brand.region || 'Unknown',
    name: brand.name
  } : {};

  if (!mentions || mentions.length === 0) {
    const emptyInsights = generateInsightFallback([], brandContext);
    const updatedEmpty = await AIInsight.findOneAndUpdate(
      { brand: brandId },
      {
        brand: brandId,
        ...emptyInsights,
        generatedAt: new Date(),
      },
      { upsert: true, new: true }
    );
    return updatedEmpty;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'PLACEHOLDER' || apiKey.startsWith('your_')) {
    logger.warn('[Insight Service] GEMINI_API_KEY is missing or placeholder. Running local insights fallback...');
    const insights = generateInsightFallback(mentions, brandContext);
    
    // Save or update insights entry
    const updatedInsight = await AIInsight.findOneAndUpdate(
      { brand: brandId },
      {
        brand: brandId,
        brandHealthScore: insights.brandHealthScore,
        brandHealthSummary: insights.brandHealthSummary,
        customerSatisfactionTrend: insights.customerSatisfactionTrend,
        positiveVsNegativeTrend: insights.positiveVsNegativeTrend,
        emergingIssues: insights.emergingIssues,
        mostDiscussedTopics: insights.mostDiscussedTopics,
        mostAffectedLocations: insights.mostAffectedLocations,
        topComplaintCategories: insights.topComplaintCategories,
        reputationRiskSummary: insights.reputationRiskSummary,
        recommendations: insights.recommendations,
        generatedAt: new Date()
      },
      { upsert: true, new: true }
    );
    insightFingerprintCache.set(String(brandId), fingerprint);
  return updatedInsight;
  }

  // Map minimal dataset for prompt limit & token hygiene (max 30 items, truncated text, compact JSON)
  const mentionsData = safeMentions.slice(0, 30).map((m) => ({
    c: String(m.content || '').slice(0, 220),
    s: m.sentiment,
    l: m.language,
    p: m.priority || 'low',
    loc: m.location?.city && m.location.city !== 'Unknown' ? `${m.location.city}, ${m.location.state}` : 'Unknown',
  }));

  const client = getGenAIClient();

  const model = client.getGenerativeModel({
    model: INSIGHT_MODEL_ID,
    generationConfig: {
      responseMimeType: 'application/json',
    },
  });

  const prompt = `
    You are an elite enterprise brand strategist and regional Indian market analyst.
    Analyze the following brand mentions data and target location context to generate structured regional insights and branding recommendations.
    
    Target Location Context:
    ${JSON.stringify(brandContext)}
    
    Brand Mentions Data (c=content, s=sentiment, l=language, p=priority, loc=location):
    ${JSON.stringify(mentionsData)}
    
    You MUST formulate branding recommendations tailored specifically to the regional context of the brand.
    Recommendations MUST consider:
    - Target City and Region (leveraging city-wise insights)
    - Regional Language preferences (Hindi, Bhojpuri, Bengali, Marathi, Gujarati, Punjabi, Tamil, Telugu, Kannada, Malayalam, Odia, Assamese)
    - Sentiment patterns observed in the mentions
    - Local culture, local events (such as regional festivals, holidays, or seasonal events), and localized trending topics/issues.
    
    Return the output as a valid JSON object matching this schema:
    {
      "brandHealthScore": integer between 0 and 100,
      "brandHealthSummary": "A short summary of overall brand health.",
      "customerSatisfactionTrend": "A summary of how satisfaction is trending.",
      "positiveVsNegativeTrend": "A comparison of positive vs negative sentiments.",
      "emergingIssues": [
        {
          "title": "Short title of the emerging issue",
          "mentionCount": integer (number of mentions referencing this issue),
          "priority": "high" | "medium" | "low",
          "summary": "1-2 sentence description explaining the issue"
        }
      ],
      "mostDiscussedTopics": ["topic 1", "topic 2"],
      "mostAffectedLocations": ["city, state 1", "city, state 2"],
      "topComplaintCategories": ["category 1", "category 2"],
      "reputationRiskSummary": "A summary of any active reputation risks.",
      "recommendations": [
        {
          "title": "Regional Branding Campaign: [Specific Theme/Event/Festival]",
          "description": "Detailed recommendations specifying how to adapt brand messaging to local culture, local events, or regional languages.",
          "priority": "high" | "medium" | "low",
          "reason": "Why this recommendation is necessary based on regional data (city, language, sentiment, local culture, events).",
          "suggestedAction": "Concrete next steps, such as launching regional social campaigns, sponsoring local events, or adapting support into local languages."
        }
      ]
    }
  `;

  const result = await geminiQueue.enqueue(() => model.generateContent(prompt), { label: 'Brand Insights Generation' });
  const text = result.response.text();
  logger.info(`[Insight Service] Raw Gemini response: ${text.trim()}`);
  const insights = JSON.parse(text);

  const formattedEmergingIssues = (insights.emergingIssues || []).map(issue => {
    if (typeof issue === 'object' && issue !== null) {
      return JSON.stringify(issue);
    }
    return JSON.stringify({
      title: String(issue),
      mentionCount: 1,
      priority: 'medium',
      summary: 'An emerging regional issue.'
    });
  });

  const fallbackCalc = generateInsightFallback(mentions, brandContext);
  // Update or save new insights entry
  const updatedInsight = await AIInsight.findOneAndUpdate(
    { brand: brandId },
    {
      brand: brandId,
      brandHealthScore:
        typeof insights.brandHealthScore === 'number'
          ? insights.brandHealthScore
          : fallbackCalc.brandHealthScore,
      brandHealthSummary: insights.brandHealthSummary || fallbackCalc.brandHealthSummary,
      customerSatisfactionTrend:
        insights.customerSatisfactionTrend || fallbackCalc.customerSatisfactionTrend,
      positiveVsNegativeTrend:
        insights.positiveVsNegativeTrend || fallbackCalc.positiveVsNegativeTrend,
      emergingIssues: formattedEmergingIssues,
      mostDiscussedTopics: insights.mostDiscussedTopics || [],
      mostAffectedLocations: insights.mostAffectedLocations || [],
      topComplaintCategories: insights.topComplaintCategories || [],
      reputationRiskSummary: insights.reputationRiskSummary || fallbackCalc.reputationRiskSummary,
      recommendations: insights.recommendations || [],
      generatedAt: new Date()
    },
    { upsert: true, new: true }
  );

  insightFingerprintCache.set(String(brandId), fingerprint);
  return updatedInsight;
};
