import crypto from 'crypto';
import DetectedIssue from '../models/DetectedIssue.js';
import ActionTask from '../models/ActionTask.js';
import BrandMention from '../models/BrandMention.js';
import NewsArticle from '../models/NewsArticle.js';
import Notification from '../models/Notification.js';
import BrandRepository from '../repositories/BrandRepository.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { buildRealMentionFilter } from '../utils/mentionQueryFilter.js';
import { pushNotification } from '../services/notificationService.js';
import { buildTenantScope } from '../utils/tenantScope.js';
import { isSafeExternalUrl } from '../services/providerRegistry.js';

const makeFingerprint = (brandId, key) =>
  crypto.createHash('sha1').update(`${String(brandId)}|${String(key).toLowerCase()}`).digest('hex');

/**
 * Evaluates real recent mentions and news for evidence-backed issues without fabricating fake crises.
 * Deduplicates notifications so the bell does not flood on repeat evaluations.
 */
const evaluateIssuesForBrandDoc = async (brand, user) => {
  const rules = brand.alertRules || { negativeSpikePct: 40, minSampleSize: 3, ratingDropThreshold: 3.5 };
  const minSample = Math.max(2, Number(rules.minSampleSize) || 3);
  const recentCutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const [mentions, newsArticles] = await Promise.all([
    BrandMention.find(
      buildRealMentionFilter({
        brand: brand._id,
        publishedAt: { $gte: recentCutoff },
      })
    )
      .sort({ publishedAt: -1 })
      .limit(200)
      .lean(),
    NewsArticle.find({
      brandId: brand._id,
      isRelevant: { $ne: false },
      publishedAt: { $gte: recentCutoff },
    })
      .sort({ publishedAt: -1 })
      .limit(100)
      .lean(),
  ]);

  const detectedSpecs = [];

  // 1. Recurring complaint clusters (>= minSample real negative items)
  const negByCategory = new Map();
  for (const m of mentions) {
    if (m.sentiment !== 'negative') continue;
    const cat = m.complaintCategory && m.complaintCategory !== 'None' ? m.complaintCategory : 'Negative Feedback';
    if (!negByCategory.has(cat)) negByCategory.set(cat, []);
    negByCategory.get(cat).push(m);
  }

  for (const [category, items] of negByCategory.entries()) {
    if (items.length >= minSample) {
      detectedSpecs.push({
        fingerprint: makeFingerprint(brand._id, `complaint:${category}`),
        title: `Recurring ${category} Issues (${items.length} mentions)`,
        description: `${items.length} real negative items mention "${category}" over the last 14 days.`,
        category,
        severity: items.length >= minSample * 2 ? 'high' : 'medium',
        isUnverifiedAllegation: false,
        sampleCount: items.length,
        supportingUrls: items
          .slice(0, 4)
          .map((i) => ({
            title: String(i.content || '').slice(0, 100),
            url: i.sourceUrl || '',
            source: i.source || 'feedback',
          })),
        latestActivityAt: items[0]?.publishedAt || new Date(),
        ruleTriggered: `Complaint cluster >= ${minSample} records`,
      });
    }
  }

  // 2. High-severity / reputational risk news alerts (single corroborated source marked clearly if single-source)
  const severeNews = newsArticles.filter(
    (a) => a.analysisStatus === 'completed' && (a.riskLevel === 'High' || a.riskLevel === 'Critical')
  );
  if (severeNews.length > 0) {
    const isSingle = severeNews.length === 1;
    detectedSpecs.push({
      fingerprint: makeFingerprint(brand._id, `news-risk:${severeNews[0].normalizedTitle || severeNews[0].title}`),
      title: severeNews[0].title,
      description:
        severeNews[0].brandImpact ||
        severeNews[0].aiSummary ||
        `Elevated news risk flagged by ${severeNews[0].publisherName}.`,
      category: 'Media & PR Risk',
      severity: severeNews.some((n) => n.riskLevel === 'Critical') ? 'critical' : 'high',
      isUnverifiedAllegation: isSingle,
      sampleCount: severeNews.length,
      supportingUrls: severeNews.slice(0, 4).map((a) => ({
        title: a.title,
        url: a.url,
        source: a.publisherName || a.retrievalProvider || 'News',
      })),
      latestActivityAt: severeNews[0]?.publishedAt || new Date(),
      ruleTriggered: isSingle ? 'Single high-risk media alert (needs corroboration)' : 'Multi-article elevated media risk',
    });
  }

  // 3. Elevated negative share threshold across sufficient total sample
  const totalEvaluated = mentions.length + newsArticles.length;
  const totalNeg =
    mentions.filter((m) => m.sentiment === 'negative').length +
    newsArticles.filter((a) => a.sentiment === 'negative').length;
  if (totalEvaluated >= Math.max(4, minSample)) {
    const negPct = Math.round((totalNeg / totalEvaluated) * 100);
    if (negPct >= (rules.negativeSpikePct || 40)) {
      detectedSpecs.push({
        fingerprint: makeFingerprint(brand._id, 'sentiment-spike-14d'),
        title: `Elevated Negative Sentiment (${negPct}% of last 14 days)`,
        description: `${totalNeg} of ${totalEvaluated} real mentions/articles show negative sentiment (threshold: ${rules.negativeSpikePct}%).`,
        category: 'Sentiment Spike',
        severity: negPct >= 65 ? 'critical' : 'high',
        isUnverifiedAllegation: false,
        sampleCount: totalNeg,
        supportingUrls: [],
        latestActivityAt: new Date(),
        ruleTriggered: `Negative sentiment share >= ${rules.negativeSpikePct}% (sample=${totalEvaluated})`,
      });
    }
  }

  // Persist / update without overriding user's 'resolved' or 'acknowledged' state unless brand new
  let createdNotifications = 0;
  for (const spec of detectedSpecs) {
    const existing = await DetectedIssue.findOne({ brand: brand._id, fingerprint: spec.fingerprint });
    if (!existing) {
      await DetectedIssue.create({
        brand: brand._id,
        organization: brand.organization || user?.organization || null,
        ...spec,
        status: 'open',
        firstDetectedAt: new Date(),
        createdBy: user?._id || null,
      });

      // Deduplicated 24h notification
      const recentBell = await Notification.findOne({
        brandId: brand._id,
        'metadata.issueFingerprint': spec.fingerprint,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }).lean();

      if (!recentBell) {
        await pushNotification({
          userId: brand.organization ? null : user._id,
          organizationId: brand.organization || null,
          brandId: brand._id,
          title: `${brand.name}: ${spec.title}`,
          message: spec.description,
          category: 'threat',
          priority: spec.severity === 'critical' || spec.severity === 'high' ? 'HIGH' : 'MEDIUM',
          actionUrl: 'priority-queue',
          metadata: { issueFingerprint: spec.fingerprint, category: spec.category },
        });
        createdNotifications += 1;
      }
    } else {
      existing.sampleCount = spec.sampleCount;
      existing.latestActivityAt = spec.latestActivityAt;
      if (spec.supportingUrls?.length) existing.supportingUrls = spec.supportingUrls;
      await existing.save();
    }
  }

  return { evaluatedMentions: mentions.length, evaluatedNews: newsArticles.length, issuesDetected: detectedSpecs.length, createdNotifications };
};

/**
 * GET /api/actions/brand/:brandId
 * Returns persistent DetectedIssues, ActionTasks, and configurable alert thresholds.
 */
export const getBrandActionCenter = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  let evaluation = null;
  if (req.query.evaluate === 'true') {
    evaluation = await evaluateIssuesForBrandDoc(brand, req.user);
  }

  const [issues, tasks] = await Promise.all([
    DetectedIssue.find({ brand: brand._id }).sort({ status: 1, latestActivityAt: -1 }).lean(),
    ActionTask.find({ brand: brand._id }).sort({ status: 1, createdAt: -1 }).lean(),
  ]);

  res.status(200).json({
    success: true,
    brand: {
      _id: brand._id,
      name: brand.name,
      alertRules: brand.alertRules || { negativeSpikePct: 40, minSampleSize: 3, ratingDropThreshold: 3.5 },
    },
    issues,
    tasks,
    evaluation,
  });
});

/**
 * POST /api/actions/brand/:brandId/evaluate
 * Runs issue detection against real mentions & news and emits deduplicated notifications.
 */
export const evaluateBrandIssues = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const evaluation = await evaluateIssuesForBrandDoc(brand, req.user);
  const issues = await DetectedIssue.find({ brand: brand._id }).sort({ status: 1, latestActivityAt: -1 }).lean();

  res.status(200).json({
    success: true,
    message: `Evaluated ${evaluation.evaluatedMentions} mentions and ${evaluation.evaluatedNews} articles.`,
    evaluation,
    issues,
  });
});

/**
 * PUT /api/actions/issues/:issueId
 * Transitions issue workflow status (open -> acknowledged -> investigating -> resolved).
 */
export const updateIssueStatus = asyncHandler(async (req, res) => {
  const { issueId } = req.params;
  const { status } = req.body || {};
  if (!['open', 'acknowledged', 'investigating', 'resolved'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid issue status.' });
  }

  const issue = await DetectedIssue.findOne(buildTenantScope(req.user, { _id: issueId }));
  // Fallback lookup checking brand ownership if organization was null
  const doc = issue || (await DetectedIssue.findById(issueId));
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Issue not found' });
  }

  const ownsBrand = await BrandRepository.findOneForUser(req.user, { _id: doc.brand });
  if (!ownsBrand) {
    return res.status(403).json({ success: false, message: 'Not authorized to modify this issue.' });
  }

  doc.status = status;
  doc.updatedBy = req.user._id;
  await doc.save();

  res.status(200).json({ success: true, issue: doc });
});

/**
 * POST /api/actions/brand/:brandId/tasks
 * Creates a persistent ActionTask (from AI insight, detected issue, or user workflow).
 */
export const createActionTask = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const {
    title,
    description = '',
    priority = 'medium',
    linkedIssue = null,
    linkedMention = null,
    sourceUrl = '',
    assignedToName = '',
    dueDate = null,
    notes = '',
  } = req.body || {};

  if (!title || String(title).trim().length < 3) {
    return res.status(400).json({ success: false, message: 'Task title must be at least 3 characters.' });
  }

  if (sourceUrl && !isSafeExternalUrl(String(sourceUrl))) {
    return res.status(400).json({ success: false, message: 'Unsafe sourceUrl rejected.' });
  }

  const task = await ActionTask.create({
    brand: brand._id,
    organization: brand.organization || req.user.organization || null,
    title: String(title).trim(),
    description: String(description || '').trim(),
    priority: ['low', 'medium', 'high', 'critical'].includes(priority) ? priority : 'medium',
    status: 'todo',
    linkedIssue: linkedIssue || null,
    linkedMention: linkedMention || null,
    sourceUrl: String(sourceUrl || '').trim(),
    assignedToName: String(assignedToName || req.user.name || '').trim(),
    dueDate: dueDate ? new Date(dueDate) : null,
    notes: String(notes || '').trim(),
    resolutionHistory: [
      {
        status: 'todo',
        note: 'Task created',
        changedAt: new Date(),
        changedByName: req.user.name || 'User',
      },
    ],
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, task });
});

/**
 * PUT /api/actions/tasks/:taskId
 * Updates ActionTask status, notes, priority, assignee, and logs resolution history.
 */
export const updateActionTask = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  const task = await ActionTask.findById(taskId);
  if (!task) {
    return res.status(404).json({ success: false, message: 'Action task not found' });
  }

  const ownsBrand = await BrandRepository.findOneForUser(req.user, { _id: task.brand });
  if (!ownsBrand) {
    return res.status(403).json({ success: false, message: 'Not authorized to modify this task.' });
  }

  const { status, priority, notes, assignedToName, dueDate, title, description } = req.body || {};

  if (title !== undefined && String(title).trim().length >= 3) task.title = String(title).trim();
  if (description !== undefined) task.description = String(description).trim();
  if (priority && ['low', 'medium', 'high', 'critical'].includes(priority)) task.priority = priority;
  if (notes !== undefined) task.notes = String(notes).trim();
  if (assignedToName !== undefined) task.assignedToName = String(assignedToName).trim();
  if (dueDate !== undefined) task.dueDate = dueDate ? new Date(dueDate) : null;

  if (status && ['todo', 'in_progress', 'resolved'].includes(status) && status !== task.status) {
    task.status = status;
    task.resolutionHistory.push({
      status,
      note: notes !== undefined ? String(notes).trim() : `Status changed to ${status}`,
      changedAt: new Date(),
      changedByName: req.user.name || 'User',
    });
  }

  await task.save();
  res.status(200).json({ success: true, task });
});

/**
 * DELETE /api/actions/tasks/:taskId
 */
export const deleteActionTask = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  const task = await ActionTask.findById(taskId);
  if (!task) {
    return res.status(404).json({ success: false, message: 'Action task not found' });
  }

  const ownsBrand = await BrandRepository.findOneForUser(req.user, { _id: task.brand });
  if (!ownsBrand) {
    return res.status(403).json({ success: false, message: 'Not authorized to delete this task.' });
  }

  await task.deleteOne();
  res.status(200).json({ success: true, message: 'Task removed.' });
});

/**
 * PUT /api/actions/brand/:brandId/rules
 * Updates configurable alert rules per brand.
 */
export const updateBrandAlertRules = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
  const brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found' });
  }

  const { negativeSpikePct, minSampleSize, ratingDropThreshold } = req.body || {};
  brand.alertRules = {
    negativeSpikePct: Math.min(100, Math.max(10, Number(negativeSpikePct) || brand.alertRules?.negativeSpikePct || 40)),
    minSampleSize: Math.min(50, Math.max(2, Number(minSampleSize) || brand.alertRules?.minSampleSize || 3)),
    ratingDropThreshold: Math.min(5, Math.max(1, Number(ratingDropThreshold) || brand.alertRules?.ratingDropThreshold || 3.5)),
  };
  await brand.save();

  res.status(200).json({ success: true, alertRules: brand.alertRules });
});
