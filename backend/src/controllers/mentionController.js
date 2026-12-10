import BrandRepository from '../repositories/BrandRepository.js';
import BrandMentionRepository from '../repositories/BrandMentionRepository.js';
import { analyzeRegionalContent, analyzeSpamAndPriority, generateAIReply } from '../services/aiService.js';
import { analyzeMentionThreats } from '../services/threatService.js';
import { resolveLocationForMention, getCityRegistry } from '../services/locationService.js';
import { dispatchWebhook } from '../services/webhookService.js';
import { pushNotification } from '../services/notificationService.js';
import { sendCriticalThreatAlertEmail } from '../services/emailService.js';
import { syncAndAnalyzeNewsForBrand } from '../services/newsService.js';
import BrandResponse from '../models/BrandResponse.js';
import ReportCase from '../models/ReportCase.js';
import RestrictionRecord from '../models/RestrictionRecord.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';
import { getCanonicalBrandAnalytics, invalidateBrandBriefingCache } from '../services/canonicalAnalyticsService.js';
import { isSafeExternalUrl } from '../services/providerRegistry.js';
import logger from '../config/logger.js';

const SOURCE_GROUP_MAP = {
  news: ['news'],
  social: ['youtube', 'reddit', 'x', 'twitter', 'facebook', 'instagram', 'linkedin', 'quora', 'web'],
  reviews: ['csv_import', 'google_business_profile'],
  manual: ['custom', 'manual'],
};

// @desc    Get mentions for a brand with filters, date windows, sorting, and batched replyStats
// @route   GET /api/mentions/brand/:brandId
// @access  Private
export const getMentions = async (req, res, next) => {
  const { brandId } = req.params;
  const {
    source,
    sourceGroup,
    sentiment,
    language,
    search,
    priority,
    city,
    dateRange = 'all',
    dataSource,
    page = 1,
    limit = 15,
    sort = 'newest',
  } = req.query;

  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    const rawFilters = {
      brand: brandId,
      source: { $ne: 'google_reviews' },
    };

    if (sourceGroup && SOURCE_GROUP_MAP[String(sourceGroup).toLowerCase()]) {
      rawFilters.source = { $in: SOURCE_GROUP_MAP[String(sourceGroup).toLowerCase()] };
    } else if (source) {
      rawFilters.source = String(source).toLowerCase();
    }

    if (sentiment) rawFilters.sentiment = String(sentiment).toLowerCase();
    if (language) rawFilters.language = language;
    if (priority) rawFilters.priority = String(priority).toLowerCase();
    if (city) rawFilters['location.city'] = city;
    if (dataSource && dataSource !== 'demo') rawFilters.dataSource = dataSource;

    if (dateRange && dateRange !== 'all') {
      const days = dateRange === 'today' || dateRange === '24h' ? 1 : dateRange === '7d' ? 7 : 30;
      rawFilters.publishedAt = { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) };
    }

    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      rawFilters.$or = [
        { content: { $regex: escaped, $options: 'i' } },
        { author: { $regex: escaped, $options: 'i' } },
        { aiSummary: { $regex: escaped, $options: 'i' } },
      ];
    }

    const sortSpec =
      sort === 'oldest'
        ? { publishedAt: 1 }
        : sort === 'highest_risk'
          ? { priority: 1, publishedAt: -1 }
          : { publishedAt: -1, createdAt: -1 };

    const filters = buildRealMentionFilter(rawFilters);
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 15));

    const [docs, total] = await Promise.all([
      BrandMentionRepository.model
        .find(filters)
        .sort(sortSpec)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      BrandMentionRepository.model.countDocuments(filters),
    ]);

    // Single batch BrandResponse summary query (eliminates N+1 HTTP calls from UI)
    const mentionIds = docs.map((d) => d._id);
    const responseStatsRows =
      mentionIds.length > 0
        ? await BrandResponse.aggregate([
            { $match: { mention: { $in: mentionIds }, isDemo: { $ne: true } } },
            {
              $group: {
                _id: '$mention',
                total: { $sum: 1 },
                dispatched: { $sum: { $cond: [{ $eq: ['$status', 'DISPATCHED'] }, 1, 0] } },
              },
            },
          ])
        : [];

    const statsByMentionId = new Map(
      responseStatsRows.map((row) => [
        String(row._id),
        {
          total: row.total || 0,
          dispatched: row.dispatched || 0,
          statusSummary:
            row.dispatched > 0
              ? `${row.dispatched} prepared`
              : row.total > 0
                ? `${row.total} draft(s)`
                : 'No drafts yet',
        },
      ])
    );

    const enriched = docs.map((d) => ({
      ...d,
      replyStats: statsByMentionId.get(String(d._id)) || {
        total: 0,
        dispatched: 0,
        statusSummary: 'No drafts yet',
      },
    }));

    res.json({
      success: true,
      data: enriched,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Manually add a mention and analyze with AI
// @route   POST /api/mentions/brand/:brandId
// @access  Private
export const createMention = async (req, res, next) => {
  const { brandId } = req.params;
  const { source, content, author, url } = req.body;

  try {
    // Verify brand ownership scope
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    // Call Gemini AI analysis first, then threat & spam analysis concurrently
    logger.info(`Analyzing regional sentiment for brand ${brand.name}...`);
    const analysis = await analyzeRegionalContent(content);

    logger.info(`Analyzing threat levels & spam classification...`);
    const [threatInfo, spamInfo] = await Promise.all([
      analyzeMentionThreats(content, analysis.sentiment),
      analyzeSpamAndPriority(content, analysis.sentiment),
    ]);

    // Resolve hyperlocal location
    const locationInfo = resolveLocationForMention(content, analysis.language, source || 'custom', req.body.location);

    // Extract hashtags
    const extractedHashtags = (content.match(/#\w+/g) || []).map(tag => tag.toLowerCase());

    const mention = await BrandMentionRepository.create({
      brand: brandId,
      source: source || 'custom',
      content,
      translatedContent: analysis.translatedContent || '',
      author: author || 'Anonymous',
      url,
      publishedAt: new Date(),
      sentiment: analysis.sentiment,
      sentimentScore: analysis.sentimentScore,
      language: analysis.language,
      confidence: analysis.confidence,
      emotion: analysis.emotion,
      summary: analysis.summary,
      aiAnalysis: analysis.aiAnalysis,
      location: locationInfo,
      sourcePlatform: locationInfo.sourcePlatform,
      priority: threatInfo.priority,
      priorityReason: threatInfo.explanation || '',
      aiClassification: spamInfo.aiClassification,
      aiConfidence: spamInfo.aiConfidence,
      aiReason: spamInfo.aiReason,
      hashtags: extractedHashtags,
      threatAnalysis: {
        detectedThreats: threatInfo.detectedThreats,
        explanation: threatInfo.explanation
      }
    });

    // Send email alert for Critical priority threat
    if (mention.priority === 'critical') {
      try {
        await sendCriticalThreatAlertEmail(
          req.user.email,
          req.user.name,
          brand.name,
          threatInfo.explanation || 'Critical brand safety threat detected in mention',
          analysis.sentiment,
          analysis.aiAnalysis?.suggestedAction || 'Review immediate crisis plan'
        );
      } catch (emailErr) {
        logger.error(`[MentionController] Critical threat alert email failed for ${req.user.email}: ${emailErr.message}`);
      }
    }

    // Dispatch general mention created event and negative alert webhook to n8n triggers
    if (process.env.N8N_WEBHOOK_URL) {
      dispatchWebhook(process.env.N8N_WEBHOOK_URL, {
        event: 'mention.created',
        timestamp: new Date().toISOString(),
        brandName: brand.name,
        mention: {
          _id: mention._id,
          brand: mention.brand,
          author: mention.author,
          source: mention.source,
          content: mention.content,
        }
      }).catch(err => logger.error('n8n general webhook dispatch error:', err));

      if (mention.sentiment === 'negative') {
        dispatchWebhook(process.env.N8N_WEBHOOK_URL, {
          event: 'mention.alert.negative',
          timestamp: new Date().toISOString(),
          brandName: brand.name,
          data: {
            id: mention._id,
            author: mention.author,
            source: mention.source,
            content: mention.content,
            sentimentScore: mention.sentimentScore,
            emotionalTone: analysis.aiAnalysis.emotionalTone,
            suggestedAction: analysis.aiAnalysis.suggestedAction,
          },
        }).catch(err => logger.error('n8n negative webhook dispatch error:', err));
      }
    }

    await invalidateBrandBriefingCache(brand._id);

    res.status(201).json({ success: true, data: mention });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all Indian cities list
// @route   GET /api/mentions/cities
// @access  Private
export const getCities = async (req, res, next) => {
  try {
    const registry = getCityRegistry();
    res.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.json({ success: true, data: registry });
  } catch (error) {
    next(error);
  }
};

// @desc    Get canonical aggregated sentiment metrics for dashboard charts (consistent with Briefing & Copilot)
// @route   GET /api/mentions/brand/:brandId/metrics
// @access  Private
export const getSentimentMetrics = async (req, res, next) => {
  const { brandId } = req.params;
  const { city = '', dateRange = '7d' } = req.query;

  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    const canonical = await getCanonicalBrandAnalytics({
      brandId,
      brandDoc: brand,
      dateRange,
      city,
    });

    res.json({
      success: true,
      data: canonical,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Simulate brand web monitoring (Scrape & Analyze)
// @desc    Sync real news and brand coverage feeds into workspace
// @route   POST /api/mentions/brand/:brandId/sync
// @access  Private
export const syncBrandMentions = async (req, res, next) => {
  const { brandId } = req.params;

  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    const syncResult = await syncAndAnalyzeNewsForBrand({
      brandDoc: brand,
      user: req.user,
      dateRange: '7d',
      force: true,
    });

    const latestNewsMentions = (
      await BrandMentionRepository.find(
        { brand: brand._id, source: 'news', isDeleted: false },
        '-publishedAt'
      )
    ).slice(0, 15);

    if (syncResult.mentionsInserted > 0) {
      try {
        await pushNotification({
          userId: req.user._id,
          organizationId: req.user.organization || null,
          brandId: brand._id,
          title: 'Live Feeds Synchronized',
          message: `Collected ${syncResult.newlyFetched} new article(s) and synced ${syncResult.mentionsInserted} brand mention(s) for ${brand.name}.`,
          category: 'monitoring',
          priority: 'INFO',
          actionUrl: '/news-media',
          metadata: { brandName: brand.name },
        });
      } catch (notifErr) {
        logger.error(`[Sync Mentions] Notification generation failed: ${notifErr.message}`);
      }
    }

    res.json({
      success: true,
      inserted: syncResult.mentionsInserted,
      newlyFetched: syncResult.newlyFetched,
      duplicatesSkipped: syncResult.duplicatesSkipped,
      analysisFailures: syncResult.analysisFailures,
      providers: syncResult.providers,
      message:
        syncResult.newlyFetched > 0
          ? `Fetched ${syncResult.newlyFetched} new article(s) for ${brand.name}.`
          : `No new unread articles detected (${syncResult.duplicatesSkipped} already tracked).`,
      data: latestNewsMentions,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Demo seeding disabled — platform uses real monitored records only
// @route   POST /api/mentions/brand/:brandId/seed-demo
// @access  Private
export const seedDemoMentions = async (_req, res) => {
  return res.status(403).json({
    success: false,
    code: 'DEMO_SEEDING_DISABLED',
    message: 'Sample/demo conversation seeding is disabled. Connect a supported data source or import first-party CSV feedback instead.',
  });
};

// @desc    Get priority classified mentions
// @route   GET /api/mentions/priority
// @access  Private
export const getPriorityMentions = async (req, res, next) => {
  const { brandId, priority } = req.query;
  if (!brandId) return res.status(400).json({ success: false, message: 'brandId parameter is required' });

  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) return res.status(404).json({ success: false, message: 'Brand not found' });

    const filter = buildRealMentionFilter({ brand: brandId });
    if (priority) {
      filter.priority = priority.toLowerCase();
    }

    const mentions = await BrandMentionRepository.model
      .find(filter)
      .populate('brand', 'name')
      .sort({ publishedAt: -1 })
      .limit(100)
      .lean();

    const priorityWeight = { critical: 4, high: 3, medium: 2, low: 1 };
    mentions.sort((a, b) => (priorityWeight[b.priority || 'low'] || 1) - (priorityWeight[a.priority || 'low'] || 1));

    res.json({ success: true, count: mentions.length, data: mentions });
  } catch (error) {
    next(error);
  }
};

// @desc    Get spam / potentially fake classified mentions
// @route   GET /api/mentions/spam-fake
// @access  Private
export const getSpamFakeMentions = async (req, res, next) => {
  const { brandId, classification } = req.query;
  if (!brandId) return res.status(400).json({ success: false, message: 'brandId parameter is required' });

  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) return res.status(404).json({ success: false, message: 'Brand not found' });

    const filter = buildRealMentionFilter({ brand: brandId });
    if (classification) {
      filter.$or = [
        { aiClassification: classification },
        { userClassification: classification },
      ];
    } else {
      filter.$or = [
        { aiClassification: { $in: ['SPAM', 'POTENTIALLY_FAKE'] } },
        { userClassification: { $in: ['SPAM', 'POTENTIALLY_FAKE'] } },
      ];
    }

    const mentions = await BrandMentionRepository.model
      .find(filter)
      .populate('brand', 'name')
      .sort({ publishedAt: -1 })
      .limit(100)
      .lean();

    res.json({ success: true, count: mentions.length, data: mentions });
  } catch (error) {
    next(error);
  }
};

// @desc    Manually change user classification (GENUINE, SPAM, POTENTIALLY_FAKE) without overwriting AI classification
// @route   POST /api/mentions/:id/classification
// @access  Private
export const updateClassification = async (req, res, next) => {
  const { id } = req.params;
  const { userClassification, userClassificationReason } = req.body;

  if (!['GENUINE', 'SPAM', 'POTENTIALLY_FAKE'].includes(userClassification)) {
    return res.status(400).json({ success: false, message: 'userClassification must be GENUINE, SPAM, or POTENTIALLY_FAKE' });
  }

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    mention.userClassification = userClassification;
    mention.userClassificationReason = userClassificationReason || 'Manually reviewed by brand administrator.';
    mention.updatedBy = req.user._id;
    await mention.save();

    res.json({
      success: true,
      message: 'Classification updated successfully',
      data: {
        id: mention._id,
        aiClassification: mention.aiClassification,
        aiConfidence: mention.aiConfidence,
        aiReason: mention.aiReason,
        userClassification: mention.userClassification,
        userClassificationReason: mention.userClassificationReason,
        updatedBy: mention.updatedBy,
        updatedAt: mention.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate AI replies for a mention (returns 4 suggestions)
// @route   POST /api/mentions/:id/generate-replies
// @access  Private
export const generateReplies = async (req, res, next) => {
  const { id } = req.params;
  const { tone = 'Professional', language = 'Auto Detect' } = req.body;

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    const suggestions = await generateAIReply({
      content: mention.content,
      sentiment: mention.sentiment,
      emotion: mention.emotion || mention.aiAnalysis?.emotionalTone || 'neutral',
      priority: mention.priority || 'low',
      classification: mention.userClassification !== 'UNSET' ? mention.userClassification : (mention.aiClassification || 'GENUINE'),
      language,
      brandName: brand.name,
      tone,
      location: mention.location?.city ? `${mention.location.city}, ${mention.location.state}` : '',
      author: mention.author || 'Anonymous'
    });

    // Dispatch n8n event
    if (process.env.N8N_WEBHOOK_URL) {
      dispatchWebhook(process.env.N8N_WEBHOOK_URL, {
        event: 'reply.generated',
        timestamp: new Date().toISOString(),
        brandName: brand.name,
        mentionId: mention._id,
        suggestionsCount: suggestions.length
      }).catch(err => logger.error('n8n reply.generated webhook error:', err));
    }

    res.json({
      success: true,
      data: {
        mentionId: mention._id,
        brandId: brand._id,
        suggestions,
        tone,
        language
      }
    });
  } catch (error) {
    next(error);
  }
};

// Legacy single reply endpoint compatibility wrapper
export const generateMentionReply = async (req, res, next) => {
  const { id } = req.params;
  const { tone, language } = req.body;

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    const suggestions = await generateAIReply({
      content: mention.content,
      sentiment: mention.sentiment,
      language: language || mention.language || 'English',
      brandName: brand.name,
      tone: tone || 'Professional',
      author: mention.author
    });

    const replyText = Array.isArray(suggestions) ? (suggestions[0]?.text || '') : suggestions;

    res.json({
      success: true,
      data: {
        mentionId: mention._id,
        reply: replyText,
        suggestions,
        tone: tone || 'Professional',
        language: language || mention.language || 'English',
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Select a generated reply for a mention
// @route   POST /api/mentions/:id/select-reply
// @access  Private
export const selectReply = async (req, res, next) => {
  const { id } = req.params;
  const { selectedReply } = req.body;

  if (!selectedReply) {
    return res.status(400).json({ success: false, message: 'selectedReply text is required' });
  }

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    // Store in BrandResponse as GENERATED
    const responseDoc = await BrandResponse.create({
      mention: mention._id,
      brand: brand._id,
      user: req.user._id,
      platform: mention.source || 'web',
      content: selectedReply,
      aiGeneratedResponse: selectedReply,
      finalResponse: selectedReply,
      status: 'GENERATED',
      mode: mention.isDemo ? 'DEMO' : 'LIVE',
      isDemo: mention.isDemo,
    });

    // Dispatch n8n event
    if (process.env.N8N_WEBHOOK_URL) {
      dispatchWebhook(process.env.N8N_WEBHOOK_URL, {
        event: 'reply.selected',
        timestamp: new Date().toISOString(),
        brandName: brand.name,
        mentionId: mention._id,
        responseId: responseDoc._id,
        selectedReply
      }).catch(err => logger.error('n8n reply.selected webhook error:', err));
    }

    res.json({
      success: true,
      message: 'Reply selected successfully',
      data: responseDoc
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Save reply draft / edited text
// @route   POST /api/mentions/:id/save-reply
// @access  Private
export const saveReply = async (req, res, next) => {
  const { id } = req.params;
  const { content, aiGeneratedResponse, responseId } = req.body;

  if (!content) return res.status(400).json({ success: false, message: 'Reply content is required' });

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    let responseDoc;
    if (responseId) {
      responseDoc = await BrandResponse.findById(responseId);
      if (responseDoc) {
        responseDoc.content = content;
        responseDoc.finalResponse = content;
        if (aiGeneratedResponse) responseDoc.aiGeneratedResponse = aiGeneratedResponse;
        responseDoc.status = 'DRAFT';
        await responseDoc.save();
      }
    }

    if (!responseDoc) {
      responseDoc = await BrandResponse.create({
        mention: mention._id,
        brand: brand._id,
        user: req.user._id,
        platform: mention.source || 'web',
        content,
        aiGeneratedResponse: aiGeneratedResponse || content,
        finalResponse: content,
        status: 'DRAFT',
        mode: mention.isDemo ? 'DEMO' : 'LIVE',
        isDemo: mention.isDemo,
      });
    }

    res.json({
      success: true,
      message: 'Reply draft saved successfully',
      data: responseDoc
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve reply
// @route   POST /api/mentions/:id/approve-reply
// @access  Private
export const approveReply = async (req, res, next) => {
  const { id } = req.params;
  const { content, aiGeneratedResponse, responseId } = req.body;

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    let responseDoc;
    if (responseId) {
      responseDoc = await BrandResponse.findById(responseId);
      if (responseDoc) {
        if (content) {
          responseDoc.content = content;
          responseDoc.finalResponse = content;
        }
        responseDoc.status = 'APPROVED';
        await responseDoc.save();
      }
    }

    if (!responseDoc) {
      responseDoc = await BrandResponse.create({
        mention: mention._id,
        brand: brand._id,
        user: req.user._id,
        platform: mention.source || 'web',
        content: content || 'Approved response',
        aiGeneratedResponse: aiGeneratedResponse || content || 'Approved response',
        finalResponse: content || 'Approved response',
        status: 'APPROVED',
        mode: mention.isDemo ? 'DEMO' : 'LIVE',
        isDemo: mention.isDemo,
      });
    }

    // Dispatch n8n event
    if (process.env.N8N_WEBHOOK_URL) {
      dispatchWebhook(process.env.N8N_WEBHOOK_URL, {
        event: 'reply.approved',
        timestamp: new Date().toISOString(),
        brandName: brand.name,
        mentionId: mention._id,
        responseId: responseDoc._id
      }).catch(err => logger.error('n8n reply.approved webhook error:', err));
    }

    res.json({
      success: true,
      message: 'Reply approved successfully',
      data: responseDoc
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Dispatch reply to platform or demo simulation
// @route   POST /api/mentions/:id/dispatch
// @access  Private
export const dispatchReply = async (req, res, next) => {
  const { id } = req.params;
  const { content, aiGeneratedResponse, responseId, isPlatformConnected = false } = req.body;

  if (!content) return res.status(400).json({ success: false, message: 'Reply content is required for dispatch' });

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    let finalStatus = 'DRAFT';
    let errorMsg = '';

    if (isPlatformConnected) {
      finalStatus = 'SENT';
    } else {
      // Do not simulate sending external replies when no platform publishing connector is configured
      finalStatus = 'DRAFT';
      errorMsg = 'External platform publishing API is not connected. Reply saved as draft for manual response.';
    }

    let responseDoc;
    if (responseId) {
      responseDoc = await BrandResponse.findById(responseId);
      if (responseDoc) {
        responseDoc.content = content;
        responseDoc.finalResponse = content;
        responseDoc.status = finalStatus;
        responseDoc.mode = 'LIVE';
        responseDoc.isDemo = false;
        responseDoc.sentAt = finalStatus === 'SENT' ? new Date() : null;
        responseDoc.error = errorMsg;
        await responseDoc.save();
      }
    }

    if (!responseDoc) {
      responseDoc = await BrandResponse.create({
        mention: mention._id,
        brand: brand._id,
        user: req.user._id,
        platform: mention.source || 'web',
        content,
        aiGeneratedResponse: aiGeneratedResponse || content,
        finalResponse: content,
        status: finalStatus,
        mode: 'LIVE',
        isDemo: false,
        sentAt: finalStatus === 'SENT' ? new Date() : null,
        error: errorMsg,
      });
    }

    // Dispatch n8n event
    if (process.env.N8N_WEBHOOK_URL) {
      dispatchWebhook(process.env.N8N_WEBHOOK_URL, {
        event: finalStatus === 'FAILED' ? 'reply.failed' : 'reply.dispatched',
        timestamp: new Date().toISOString(),
        brandName: brand.name,
        mentionId: mention._id,
        responseId: responseDoc._id,
        status: finalStatus,
        content
      }).catch(err => logger.error('n8n reply dispatch webhook error:', err));
    }

    // Email notification if critical or dispatched/failed per existing email architecture
    if (mention.priority === 'critical' || finalStatus === 'SENT' || finalStatus === 'FAILED') {
      try {
        await sendCriticalThreatAlertEmail(
          req.user.email,
          req.user.name,
          brand.name,
          `Reply ${finalStatus.toLowerCase()} for ${mention.priority || 'standard'} mention by @${mention.author}`,
          mention.sentiment,
          `Dispatch Status: ${finalStatus}. Content: "${content}"`
        );
      } catch (emailErr) {
        logger.error(`[MentionController] Reply email alert error: ${emailErr.message}`);
      }
    }

    if (!isPlatformConnected) {
      return res.status(400).json({
        success: false,
        code: 'PLATFORM_NOT_CONNECTED',
        message: 'External platform publishing is unavailable because this social/review channel is not connected. Your reply was saved as a draft.',
        data: responseDoc,
      });
    }

    res.status(201).json({
      success: true,
      message: 'Reply dispatched successfully.',
      data: responseDoc,
    });
  } catch (error) {
    next(error);
  }
};

// Legacy sendMentionReply wrapper mapped to dispatchReply logic
export const sendMentionReply = async (req, res, next) => {
  return dispatchReply(req, res, next);
};

// @desc    Get response history for a specific mention
// @route   GET /api/mentions/:id/responses
// @access  Private
export const getMentionResponses = async (req, res, next) => {
  const { id } = req.params;

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    const responses = await BrandResponse.find({ mention: mention._id })
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    const historyStats = {
      generatedCount: responses.filter(r => ['GENERATED', 'DRAFT', 'APPROVED', 'SENT', 'SIMULATED', 'FAILED'].includes(r.status)).length,
      selectedCount: responses.filter(r => ['APPROVED', 'SENT', 'SIMULATED', 'FAILED'].includes(r.status)).length,
      dispatchedCount: responses.filter(r => ['SENT', 'SIMULATED'].includes(r.status)).length,
    };

    res.json({
      success: true,
      count: responses.length,
      stats: historyStats,
      data: responses
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all brand response records (Draft, Approved, Sent, Failed)
// @route   GET /api/responses
// @access  Private
export const getResponses = async (req, res, next) => {
  const { brandId, status } = req.query;

  try {
    const filter = {};
    if (brandId) {
      filter.brand = brandId;
    } else {
      const brands = await BrandRepository.findForUser(req.user);
      filter.brand = { $in: brands.map(b => b._id) };
    }

    if (status) {
      filter.status = status.toUpperCase();
    }

    const responses = await BrandResponse.find(filter)
      .populate('mention', 'content author source sentiment')
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: responses.length, data: responses });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a response record (e.g. edit draft or approve)
// @route   PATCH /api/responses/:id
// @access  Private
export const updateResponse = async (req, res, next) => {
  const { id } = req.params;
  const { content, status } = req.body;

  try {
    const responseDoc = await BrandResponse.findById(id);
    if (!responseDoc) return res.status(404).json({ success: false, message: 'Response record not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: responseDoc.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    if (content !== undefined) {
      responseDoc.content = content;
      responseDoc.finalResponse = content;
    }
    if (status !== undefined) responseDoc.status = status;
    await responseDoc.save();

    res.json({ success: true, data: responseDoc });
  } catch (error) {
    next(error);
  }
};

// @desc    Retry sending a failed response
// @route   POST /api/responses/:id/retry
// @access  Private
export const retryResponse = async (req, res, next) => {
  const { id } = req.params;

  try {
    const responseDoc = await BrandResponse.findById(id);
    if (!responseDoc) return res.status(404).json({ success: false, message: 'Response record not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: responseDoc.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    return res.status(400).json({
      success: false,
      code: 'PLATFORM_NOT_CONNECTED',
      message: 'External reply dispatch requires a connected platform integration. Use the draft response to reply directly on the source platform.',
      data: responseDoc,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit a Report Case for a mention (Internal Case Tracking)
// @route   POST /api/mentions/:id/report
// @access  Private
export const createReportCase = async (req, res, next) => {
  const { id } = req.params;
  const { reason = 'Spam', notes = '' } = req.body;

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    const reportCase = await ReportCase.create({
      brand: brand._id,
      mention: mention._id,
      user: req.user._id,
      reason,
      notes,
      status: 'OPEN',
      mode: 'LIVE',
      isDemo: false,
    });

    if (process.env.N8N_WEBHOOK_URL) {
      dispatchWebhook(process.env.N8N_WEBHOOK_URL, {
        event: 'report.created',
        timestamp: new Date().toISOString(),
        brandName: brand.name,
        reportId: reportCase._id,
        reason,
        status: reportCase.status
      }).catch(err => logger.error('n8n report.created webhook error:', err));
    }

    res.status(201).json({
      success: true,
      message: 'Internal report case recorded for investigation.',
      data: reportCase
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record an internal workspace visibility restriction
// @route   POST /api/mentions/:id/restrict
// @access  Private
export const createRestrictionRecord = async (req, res, next) => {
  const { id } = req.params;
  const { actionType = 'INTERNAL_BLOCK' } = req.body;

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    const message = 'Internal workspace restriction recorded (external platform moderation requires direct platform permissions).';

    const restriction = await RestrictionRecord.create({
      brand: brand._id,
      mention: mention._id,
      user: req.user._id,
      actionType,
      status: 'ACTIVE',
      mode: 'LIVE',
      isDemo: false,
      message,
    });

    res.status(201).json({
      success: true,
      message,
      data: restriction
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get report cases history
// @route   GET /api/mentions/reports/cases
// @access  Private
export const getReportCases = async (req, res, next) => {
  const { brandId } = req.query;

  try {
    const filter = {};
    if (brandId) {
      filter.brand = brandId;
    } else {
      const brands = await BrandRepository.findForUser(req.user);
      filter.brand = { $in: brands.map(b => b._id) };
    }

    const cases = await ReportCase.find(filter)
      .populate('mention', 'content author source')
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: cases.length, data: cases });
  } catch (error) {
    next(error);
  }
};

// @desc    Clear all demo data (removes only isDemo=true records)
// @route   DELETE /api/mentions/brand/:brandId/demo-data
// @access  Private
export const clearDemoData = async (req, res, next) => {
  const { brandId } = req.params;

  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    if (!brand) return res.status(404).json({ success: false, message: 'Brand not found' });

    const deletedMentions = await BrandMentionRepository.model.deleteMany({ brand: brandId, isDemo: true });
    await BrandResponse.deleteMany({ brand: brandId, isDemo: true });
    await ReportCase.deleteMany({ brand: brandId, isDemo: true });
    await RestrictionRecord.deleteMany({ brand: brandId, isDemo: true });

    res.json({
      success: true,
      message: `Cleared ${deletedMentions.deletedCount || 0} demo records for ${brand.name}. Live data remains untouched.`,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Edit a manual/user-submitted mention and refresh AI metadata safely
// @route   PUT /api/mentions/:id
// @access  Private
export const updateMention = async (req, res, next) => {
  const { id } = req.params;
  const { content, author, url, source } = req.body || {};

  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    if (!['custom', 'manual', 'web', 'twitter', 'reddit', 'x', 'facebook', 'instagram'].includes(mention.source)) {
      return res.status(400).json({
        success: false,
        message: 'Only manual or editable user-logged mentions can be modified directly.',
      });
    }

    if (url !== undefined && url !== '' && !isSafeExternalUrl(String(url))) {
      return res.status(400).json({ success: false, message: 'Invalid or blocked source URL.' });
    }

    if (content !== undefined) {
      const trimmed = String(content).trim();
      if (trimmed.length < 3) {
        return res.status(400).json({ success: false, message: 'Mention content must be at least 3 characters.' });
      }
      mention.content = trimmed;
    }
    if (author !== undefined) mention.author = String(author).trim() || 'Anonymous';
    if (url !== undefined) mention.url = String(url).trim();
    if (source !== undefined && ['web', 'reddit', 'twitter', 'custom', 'manual', 'x'].includes(source)) {
      mention.source = source;
    }
    mention.updatedBy = req.user._id;
    await mention.save();
    await invalidateBrandBriefingCache(brand._id);

    res.json({ success: true, data: mention });
  } catch (error) {
    next(error);
  }
};

// @desc    Re-run Gemini sentiment, threat, and spam analysis on an eligible mention
// @route   POST /api/mentions/:id/retry-analysis
// @access  Private
export const retryMentionAnalysis = async (req, res, next) => {
  const { id } = req.params;
  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    if (mention.source === 'google_reviews') {
      return res.status(403).json({ success: false, message: 'Google Maps review text cannot be processed by AI.' });
    }

    const analysis = await analyzeRegionalContent(mention.content);
    const threatInfo = await analyzeMentionThreats(mention.content, analysis.sentiment);
    const spamInfo = await analyzeSpamAndPriority(mention.content, analysis.sentiment);

    mention.sentiment = analysis.sentiment;
    mention.sentimentScore = analysis.sentimentScore;
    mention.language = analysis.language;
    mention.confidence = analysis.confidence;
    mention.emotion = analysis.emotion;
    mention.summary = analysis.summary;
    mention.aiAnalysis = analysis.aiAnalysis;
    mention.priority = threatInfo.priority;
    mention.priorityReason = threatInfo.explanation || '';
    mention.aiClassification = spamInfo.aiClassification;
    mention.aiConfidence = spamInfo.aiConfidence;
    mention.aiReason = spamInfo.aiReason;
    mention.analysisStatus = 'completed';
    mention.analysisError = '';
    await mention.save();
    await invalidateBrandBriefingCache(brand._id);

    res.json({ success: true, data: mention });
  } catch (error) {
    next(error);
  }
};

// @desc    Soft-delete a mention cleanly scoped to the tenant
// @route   DELETE /api/mentions/:id
// @access  Private
export const deleteMention = async (req, res, next) => {
  const { id } = req.params;
  try {
    const mention = await BrandMentionRepository.findById(id);
    if (!mention) return res.status(404).json({ success: false, message: 'Mention not found' });

    const brand = await BrandRepository.findOneForUser(req.user, { _id: mention.brand });
    if (!brand) return res.status(403).json({ success: false, message: 'Not authorized' });

    await BrandMentionRepository.model.updateOne({ _id: mention._id }, { $set: { isDeleted: true } });
    await invalidateBrandBriefingCache(brand._id);
    res.json({ success: true, message: 'Mention deleted cleanly.' });
  } catch (error) {
    next(error);
  }
};


