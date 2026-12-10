import crypto from 'crypto';
import axios from 'axios';
import BrandMention from '../models/BrandMention.js';
import logger from '../config/logger.js';
import { analyzeFeedbackBatch } from './geminiService.js';
import { resolveLocationForMention } from './locationService.js';

const hasKey = (envVar) => {
  const v = (process.env[envVar] || '').trim();
  return Boolean(v && v !== 'PLACEHOLDER' && !v.startsWith('your_'));
};

export const buildSocialDedupKey = (brandId, source, externalOrTextKey) =>
  crypto
    .createHash('sha256')
    .update(`${String(brandId)}|${String(source)}|${String(externalOrTextKey || '').trim()}`)
    .digest('hex');

const persistAnalyzedSocialItems = async (brand, rawItems) => {
  if (!rawItems || rawItems.length === 0) {
    return { fetched: 0, saved: 0, duplicatesSkipped: 0, analyzed: 0 };
  }

  const dedupedBatch = [];
  const seen = new Set();
  for (const item of rawItems) {
    if (!item.dedupKey || seen.has(item.dedupKey)) continue;
    seen.add(item.dedupKey);
    dedupedBatch.push(item);
  }

  const existing = new Set(
    (
      await BrandMention.find({
        brand: brand._id,
        dedupKey: { $in: dedupedBatch.map((d) => d.dedupKey) },
      })
        .select('dedupKey')
        .lean()
    ).map((d) => d.dedupKey)
  );

  const toInsert = dedupedBatch.filter((d) => !existing.has(d.dedupKey));
  const duplicatesSkipped = dedupedBatch.length - toInsert.length;

  if (toInsert.length === 0) {
    return { fetched: rawItems.length, saved: 0, duplicatesSkipped, analyzed: 0 };
  }

  const inserted = await BrandMention.insertMany(toInsert, { ordered: false });
  let analyzed = 0;

  for (let offset = 0; offset < inserted.length; offset += 10) {
    const chunk = inserted.slice(offset, offset + 10);
    const aiRes = await analyzeFeedbackBatch(
      brand.name,
      chunk.map((c) => ({ content: c.content, source: c.source, author: c.author }))
    );

    await Promise.all(
      chunk.map(async (doc, idx) => {
        const parsed = aiRes.resultsByIndex.get(idx);
        if (!parsed) {
          await BrandMention.updateOne(
            { _id: doc._id },
            {
              $set: {
                analysisStatus: 'failed',
                analysisError: aiRes.error || 'Gemini social analysis unavailable.',
              },
            }
          );
          return;
        }
        analyzed += 1;
        await BrandMention.updateOne(
          { _id: doc._id },
          {
            $set: {
              sentiment: parsed.sentiment,
              isMixedSentiment: parsed.isMixedSentiment,
              sentimentConfidence: parsed.sentimentConfidence,
              confidence: Math.round((parsed.sentimentConfidence || 0.75) * 100),
              brandRelevance: parsed.brandRelevance,
              aiTopics: parsed.keyTopics,
              topics: parsed.keyTopics,
              customerEmotion: parsed.customerEmotion,
              complaintCategory: parsed.complaintCategory,
              severity: parsed.severity,
              aiSummary: parsed.summary,
              recommendedAction: parsed.recommendedAction,
              analysisStatus: 'completed',
              analysisError: '',
            },
          }
        );
      })
    );
  }

  return { fetched: rawItems.length, saved: inserted.length, duplicatesSkipped, analyzed };
};

/**
 * Queries YouTube Data API v3 for videos & public top-level comments mentioning the brand.
 * Strictly guarded by YOUTUBE_API_KEY and never converts comments into star ratings.
 */
export const syncYouTubeForBrand = async (brand) => {
  if (!hasKey('YOUTUBE_API_KEY')) {
    return {
      provider: 'youtube',
      status: 'not_configured',
      message: 'YOUTUBE_API_KEY is not configured on the server.',
      fetched: 0,
      saved: 0,
    };
  }

  const apiKey = process.env.YOUTUBE_API_KEY.trim();
  try {
    const searchRes = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      timeout: 10000,
      params: {
        part: 'snippet',
        type: 'video',
        q: `"${brand.name}"`,
        maxResults: 8,
        order: 'date',
        key: apiKey,
      },
    });

    const items = Array.isArray(searchRes.data?.items) ? searchRes.data.items : [];
    const videoIds = items.map((v) => v.id?.videoId).filter(Boolean);
    const statsByVideo = new Map();

    if (videoIds.length > 0) {
      const statsRes = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
        timeout: 10000,
        params: {
          part: 'statistics',
          id: videoIds.join(','),
          key: apiKey,
        },
      });
      for (const vid of statsRes.data?.items || []) {
        statsByVideo.set(vid.id, vid.statistics || {});
      }
    }

    const candidates = [];
    for (const item of items) {
      const videoId = item.id?.videoId;
      if (!videoId) continue;
      const snip = item.snippet || {};
      const stats = statsByVideo.get(videoId) || {};
      const content = [snip.title, snip.description].filter(Boolean).join(' — ').trim();
      if (!content) continue;
      const loc = resolveLocationForMention(content, 'en', 'youtube');

      candidates.push({
        brand: brand._id,
        organization: brand.organization || null,
        source: 'youtube',
        dataSource: 'real',
        isDemo: false,
        externalId: videoId,
        dedupKey: buildSocialDedupKey(brand._id, 'youtube', `video:${videoId}`),
        author: snip.channelTitle || 'YouTube Channel',
        content: content.slice(0, 4000),
        rating: null,
        sentiment: 'neutral',
        location: loc.location,
        city: loc.city,
        state: loc.state,
        country: loc.country,
        sourceUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
        engagement: {
          likes: stats.likeCount !== undefined ? Number(stats.likeCount) : null,
          comments: stats.commentCount !== undefined ? Number(stats.commentCount) : null,
          shares: null,
          views: stats.viewCount !== undefined ? Number(stats.viewCount) : null,
        },
        publishedAt: snip.publishedAt ? new Date(snip.publishedAt) : new Date(),
        collectedAt: new Date(),
        provenance: 'YouTube Data API v3',
        analysisStatus: 'pending',
      });
    }

    // Fetch public comments for up to top 2 videos concurrently when enabled
    await Promise.all(
      videoIds.slice(0, 2).map(async (vid) => {
        try {
          const commRes = await axios.get('https://www.googleapis.com/youtube/v3/commentThreads', {
            timeout: 8000,
            params: {
              part: 'snippet',
              videoId: vid,
              maxResults: 5,
              order: 'relevance',
              key: apiKey,
            },
          });
          for (const thread of commRes.data?.items || []) {
            const top = thread.snippet?.topLevelComment;
            const cSnip = top?.snippet || {};
            const text = String(cSnip.textOriginal || cSnip.textDisplay || '').trim();
            if (text.length < 5) continue;
            const loc = resolveLocationForMention(text, 'en', 'youtube');
            candidates.push({
              brand: brand._id,
              organization: brand.organization || null,
              source: 'youtube',
              dataSource: 'real',
              isDemo: false,
              externalId: top?.id || thread.id,
              dedupKey: buildSocialDedupKey(brand._id, 'youtube', `comment:${top?.id || thread.id}`),
              author: cSnip.authorDisplayName || 'YouTube Commenter',
              content: text.slice(0, 3000),
              rating: null,
              sentiment: 'neutral',
              location: loc.location,
              city: loc.city,
              state: loc.state,
              country: loc.country,
              sourceUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}&lc=${encodeURIComponent(top?.id || '')}`,
              engagement: {
                likes: typeof cSnip.likeCount === 'number' ? cSnip.likeCount : null,
                comments: typeof thread.snippet?.totalReplyCount === 'number' ? thread.snippet.totalReplyCount : null,
                shares: null,
                views: null,
              },
              publishedAt: cSnip.publishedAt ? new Date(cSnip.publishedAt) : new Date(),
              collectedAt: new Date(),
              provenance: 'YouTube Data API v3 (Public Comment)',
              analysisStatus: 'pending',
            });
          }
        } catch (commErr) {
          logger.debug(`[Social/YouTube] Comment thread unavailable for ${vid}: ${commErr.message}`);
        }
      })
    );

    const result = await persistAnalyzedSocialItems(brand, candidates);
    return {
      provider: 'youtube',
      status: 'connected',
      message: `Synced ${result.saved} new YouTube items (${result.duplicatesSkipped} duplicates skipped).`,
      ...result,
    };
  } catch (err) {
    logger.warn(`[Social/YouTube] Sync failed for "${brand.name}": ${err.message}`);
    return {
      provider: 'youtube',
      status: 'unavailable',
      message: err?.response?.data?.error?.message || err.message || 'YouTube API request failed.',
      fetched: 0,
      saved: 0,
    };
  }
};

/**
 * Queries official Reddit OAuth API when REDDIT_CLIENT_ID & REDDIT_CLIENT_SECRET are configured.
 */
export const syncRedditForBrand = async (brand) => {
  if (!hasKey('REDDIT_CLIENT_ID') || !hasKey('REDDIT_CLIENT_SECRET')) {
    return {
      provider: 'reddit',
      status: 'not_configured',
      message: 'REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET are not configured on the server.',
      fetched: 0,
      saved: 0,
    };
  }

  try {
    const basicAuth = Buffer.from(
      `${process.env.REDDIT_CLIENT_ID.trim()}:${process.env.REDDIT_CLIENT_SECRET.trim()}`
    ).toString('base64');

    const tokenRes = await axios.post(
      'https://www.reddit.com/api/v1/access_token',
      'grant_type=client_credentials',
      {
        timeout: 10000,
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'BrandPulseAI/2.0 (Brand Monitoring App)',
        },
      }
    );

    const accessToken = tokenRes.data?.access_token;
    if (!accessToken) {
      throw new Error('Reddit OAuth token missing.');
    }

    const searchRes = await axios.get('https://oauth.reddit.com/search', {
      timeout: 10000,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'BrandPulseAI/2.0 (Brand Monitoring App)',
      },
      params: {
        q: `"${brand.name}"`,
        sort: 'new',
        limit: 15,
        type: 'link',
      },
    });

    const children = searchRes.data?.data?.children || [];
    const candidates = [];

    for (const child of children) {
      const p = child?.data;
      if (!p?.id) continue;
      const content = [p.title, p.selftext].filter(Boolean).join(' — ').trim();
      if (content.length < 5) continue;
      const loc = resolveLocationForMention(content, 'en', 'reddit');

      candidates.push({
        brand: brand._id,
        organization: brand.organization || null,
        source: 'reddit',
        dataSource: 'real',
        isDemo: false,
        externalId: p.id,
        dedupKey: buildSocialDedupKey(brand._id, 'reddit', p.id),
        author: p.author ? `u/${p.author}` : 'Reddit User',
        content: content.slice(0, 4000),
        rating: null,
        sentiment: 'neutral',
        location: loc.location,
        city: loc.city,
        state: loc.state,
        country: loc.country,
        sourceUrl: p.permalink ? `https://www.reddit.com${p.permalink}` : p.url || '',
        engagement: {
          likes: typeof p.score === 'number' ? p.score : null,
          comments: typeof p.num_comments === 'number' ? p.num_comments : null,
          shares: null,
          views: null,
        },
        publishedAt: p.created_utc ? new Date(p.created_utc * 1000) : new Date(),
        collectedAt: new Date(),
        provenance: p.subreddit_name_prefixed ? `Reddit (${p.subreddit_name_prefixed})` : 'Reddit OAuth API',
        analysisStatus: 'pending',
      });
    }

    const result = await persistAnalyzedSocialItems(brand, candidates);
    return {
      provider: 'reddit',
      status: 'connected',
      message: `Synced ${result.saved} new Reddit discussions (${result.duplicatesSkipped} duplicates skipped).`,
      ...result,
    };
  } catch (err) {
    logger.warn(`[Social/Reddit] Sync failed for "${brand.name}": ${err.message}`);
    return {
      provider: 'reddit',
      status: 'unavailable',
      message: err.message || 'Reddit API request failed.',
      fetched: 0,
      saved: 0,
    };
  }
};

/**
 * Orchestrates all configured real social channel syncs cleanly.
 */
export const syncSocialChannelsForBrand = async (brand) => {
  const [youtube, reddit] = await Promise.all([syncYouTubeForBrand(brand), syncRedditForBrand(brand)]);

  const channels = [
    youtube,
    reddit,
    {
      provider: 'meta',
      status: hasKey('META_ACCESS_TOKEN') ? 'authorization_required' : 'not_configured',
      message: hasKey('META_ACCESS_TOKEN')
        ? 'Meta Graph API requires page-level OAuth onboarding for automated polling.'
        : 'META_ACCESS_TOKEN is not configured on the server.',
      fetched: 0,
      saved: 0,
    },
    {
      provider: 'x_twitter',
      status: hasKey('X_BEARER_TOKEN') ? 'authorization_required' : 'not_configured',
      message: hasKey('X_BEARER_TOKEN')
        ? 'X API search connector requires active Basic/Pro tier quota.'
        : 'X_BEARER_TOKEN is not configured on the server.',
      fetched: 0,
      saved: 0,
    },
  ];

  const totalSaved = channels.reduce((acc, c) => acc + (c.saved || 0), 0);
  const totalFetched = channels.reduce((acc, c) => acc + (c.fetched || 0), 0);

  return {
    channels,
    totalFetched,
    totalSaved,
    configuredCount: channels.filter((c) => c.status === 'connected').length,
  };
};
