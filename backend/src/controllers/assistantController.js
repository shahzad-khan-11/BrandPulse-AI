import CopilotThread from '../models/CopilotThread.js';
import BrandRepository from '../repositories/BrandRepository.js';
import asyncHandler from '../middleware/asyncHandler.js';
import {
  validateClientContext,
  runCopilotTurn,
} from '../services/geminiCopilotEngine.js';
import { executeConfirmedCopilotAction } from '../services/copilotToolsService.js';
import { getOrBuildProactiveBriefing } from '../services/proactiveBriefingService.js';

const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 30;
const userRateBuckets = new Map();

const checkUserCopilotRateLimit = (userId) => {
  const key = String(userId);
  const now = Date.now();
  const prev = (userRateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQUESTS) return false;
  prev.push(now);
  userRateBuckets.set(key, prev);
  return true;
};

const deriveThreadTitle = (text = '') => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Workspace Conversation';
  return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean;
};

/**
 * POST /api/assistant/chat
 * Context-aware, tool-calling BrandPulse Copilot endpoint with persistent scoped conversation memory.
 */
export const handleAssistantQuery = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }

  if (!checkUserCopilotRateLimit(req.user._id)) {
    return res.status(429).json({
      success: false,
      message: 'Copilot request rate limit reached. Please wait a few seconds before sending another question.',
    });
  }

  const { brandId, message, history = [], threadId = null, context: rawContext = {} } = req.body || {};
  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    return res.status(400).json({ success: false, message: 'Message text is required.' });
  }
  if (cleanMessage.length > 3000) {
    return res.status(400).json({ success: false, message: 'Message cannot exceed 3000 characters.' });
  }

  // Never trust client organization/permissions; validate page, brand, and selected items on backend
  const verifiedContext = await validateClientContext(
    {
      ...rawContext,
      brandId: rawContext?.brandId || brandId || null,
    },
    req.user
  );

  // Load or initialize tenant- and user-scoped CopilotThread
  let thread = null;
  if (threadId) {
    thread = await CopilotThread.findOne({
      _id: threadId,
      user: req.user._id,
      organization: req.user.organization || null,
    });
  }

  const threadHistory = thread
    ? thread.messages.slice(-16).map((m) => ({ role: m.role, text: m.text }))
    : Array.isArray(history)
      ? history
      : [];

  const turnResult = await runCopilotTurn({
    message: cleanMessage,
    threadHistory,
    context: verifiedContext,
    user: req.user,
  });

  // Pack structured cards cleanly for CopilotThread + UI widgets
  const structuredCards = [];
  if (turnResult.metrics?.length > 0) {
    structuredCards.push({ type: 'metrics', title: 'Verified Metrics', data: turnResult.metrics });
  }
  for (const t of turnResult.tables || []) {
    structuredCards.push(t);
  }
  for (const c of turnResult.charts || []) {
    structuredCards.push(c);
  }

  if (!thread) {
    thread = new CopilotThread({
      user: req.user._id,
      organization: req.user.organization || null,
      brandId: verifiedContext.brandId || null,
      title: deriveThreadTitle(cleanMessage),
      messages: [],
    });
  }

  thread.messages.push({
    role: 'user',
    text: cleanMessage,
    pageContext: verifiedContext.activePage,
  });

  thread.messages.push({
    role: 'model',
    text: turnResult.text,
    pageContext: verifiedContext.activePage,
    toolsUsed: turnResult.toolsUsed || [],
    structuredCards,
    citations: turnResult.citations || [],
    navigationSuggestions: turnResult.navigationSuggestions || [],
    actionProposal: turnResult.actionProposal || null,
  });

  thread.brandId = verifiedContext.brandId || thread.brandId;
  thread.lastActivityAt = new Date();
  await thread.save();

  const savedAssistantMsg = thread.messages[thread.messages.length - 1];

  res.status(200).json({
    success: true,
    response: turnResult.text,
    threadId: thread._id,
    threadTitle: thread.title,
    messageId: savedAssistantMsg?._id,
    contextVerified: {
      activePage: verifiedContext.activePage,
      activePageName: verifiedContext.activePageName,
      brandId: verifiedContext.brandId,
      brandName: verifiedContext.brandName,
      dateRange: verifiedContext.dateRange,
    },
    toolsUsed: turnResult.toolsUsed || [],
    structuredCards,
    citations: turnResult.citations || [],
    navigationSuggestions: turnResult.navigationSuggestions || [],
    actionProposal: turnResult.actionProposal || null,
    tokenUsage: turnResult.tokenUsage || null,
    fallbackNotice: turnResult.fallbackNotice || null,
  });
});

/**
 * GET /api/assistant/threads
 * Lists saved Copilot conversations strictly scoped to req.user & organization.
 */
export const listCopilotThreads = asyncHandler(async (req, res) => {
  const threads = await CopilotThread.find({
    user: req.user._id,
    organization: req.user.organization || null,
  })
    .select('_id title brandId lastActivityAt createdAt messages')
    .sort({ lastActivityAt: -1 })
    .limit(25)
    .lean();

  res.status(200).json({
    success: true,
    data: threads.map((t) => ({
      _id: t._id,
      title: t.title,
      brandId: t.brandId,
      messageCount: t.messages?.length || 0,
      lastMessagePreview:
        t.messages && t.messages.length > 0
          ? String(t.messages[t.messages.length - 1].text || '').slice(0, 90)
          : '',
      lastActivityAt: t.lastActivityAt,
    })),
  });
});

/**
 * GET /api/assistant/threads/:threadId
 */
export const getCopilotThread = asyncHandler(async (req, res) => {
  const thread = await CopilotThread.findOne({
    _id: req.params.threadId,
    user: req.user._id,
    organization: req.user.organization || null,
  }).lean();

  if (!thread) {
    return res.status(404).json({ success: false, message: 'Conversation thread not found.' });
  }
  res.status(200).json({ success: true, data: thread });
});

/**
 * PATCH /api/assistant/threads/:threadId (rename conversation)
 */
export const renameCopilotThread = asyncHandler(async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 120);
  if (title.length < 2) {
    return res.status(400).json({ success: false, message: 'Thread title must be at least 2 characters.' });
  }

  const thread = await CopilotThread.findOneAndUpdate(
    {
      _id: req.params.threadId,
      user: req.user._id,
      organization: req.user.organization || null,
    },
    { $set: { title } },
    { new: true }
  );

  if (!thread) {
    return res.status(404).json({ success: false, message: 'Conversation thread not found.' });
  }
  res.status(200).json({ success: true, data: { _id: thread._id, title: thread.title } });
});

/**
 * DELETE /api/assistant/threads/:threadId
 */
export const deleteCopilotThread = asyncHandler(async (req, res) => {
  const deleted = await CopilotThread.findOneAndDelete({
    _id: req.params.threadId,
    user: req.user._id,
    organization: req.user.organization || null,
  });
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Conversation thread not found.' });
  }
  res.status(200).json({ success: true, message: 'Conversation deleted.' });
});

/**
 * DELETE /api/assistant/threads (clear all conversations for current user)
 */
export const clearCopilotThreads = asyncHandler(async (req, res) => {
  await CopilotThread.deleteMany({
    user: req.user._id,
    organization: req.user.organization || null,
  });
  res.status(200).json({ success: true, message: 'Conversation history cleared.' });
});

/**
 * POST /api/assistant/threads/:threadId/feedback
 * Records helpful ('up') or unhelpful ('down') feedback on an assistant message.
 */
export const submitCopilotFeedback = asyncHandler(async (req, res) => {
  const { messageId, feedback } = req.body || {};
  if (!['up', 'down', null].includes(feedback)) {
    return res.status(400).json({ success: false, message: 'Invalid feedback value.' });
  }

  const thread = await CopilotThread.findOne({
    _id: req.params.threadId,
    user: req.user._id,
    organization: req.user.organization || null,
  });
  if (!thread) {
    return res.status(404).json({ success: false, message: 'Conversation thread not found.' });
  }

  const msg = thread.messages.id(messageId);
  if (!msg) {
    return res.status(404).json({ success: false, message: 'Message not found in thread.' });
  }

  msg.feedback = feedback;
  await thread.save();
  res.status(200).json({ success: true, feedback });
});

/**
 * POST /api/assistant/actions/confirm
 * Executes a proposed write action ONLY after explicit user confirmation with permission validation.
 */
export const confirmCopilotAction = asyncHandler(async (req, res) => {
  const { threadId, proposal } = req.body || {};
  let thread = null;
  if (threadId) {
    thread = await CopilotThread.findOne({
      _id: threadId,
      user: req.user._id,
      organization: req.user.organization || null,
    });
  }

  const result = await executeConfirmedCopilotAction({
    proposal,
    thread,
    user: req.user,
    reqMeta: { ip: req.ip, userAgent: req.get('user-agent') || '' },
  });

  if (!result.ok) {
    return res.status(result.status || 400).json({ success: false, message: result.message });
  }

  res.status(200).json({
    success: true,
    message: result.message,
    navigationTab: result.navigationTab || null,
  });
});

/**
 * GET /api/assistant/briefing/:brandId
 * Returns cached or freshly compiled proactive briefing grounded strictly in real 7-day data.
 */
export const getBrandProactiveBriefing = asyncHandler(async (req, res) => {
  const brand = await BrandRepository.findOneForUser(req.user, { _id: req.params.brandId });
  if (!brand) {
    return res.status(404).json({ success: false, message: 'Brand not found.' });
  }

  const forceRefresh = req.query.refresh === 'true';
  const dateRange = req.query.dateRange || '7d';
  const briefing = await getOrBuildProactiveBriefing({ brand, dateRange, forceRefresh });
  res.status(200).json({ success: true, data: briefing });
});
