import net from 'node:net';

const hasEnvKey = (key) => {
  const val = (process.env[key] || '').trim();
  return Boolean(val && val !== 'PLACEHOLDER' && !val.startsWith('your_'));
};

const PRIVATE_HOSTNAME_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^metadata\.google\.internal$/i,
];

/**
 * Validates external URLs and blocks loopback, link-local, or private network targets to mitigate SSRF.
 *
 * @param {string} rawUrl Candidate external URL
 * @returns {boolean} True when URL is a safe public http(s) URL
 */
export const isSafeExternalUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;

    const host = parsed.hostname.toLowerCase();
    if (!host) return false;
    if (PRIVATE_HOSTNAME_PATTERNS.some((re) => re.test(host))) return false;

    const ipType = net.isIP(host);
    if (ipType === 4) {
      const parts = host.split('.').map(Number);
      const [a, b] = parts;
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return false;
      }
    } else if (ipType === 6) {
      const norm = host.replace(/^\[|\]$/g, '');
      if (norm === '::1' || norm.startsWith('fc') || norm.startsWith('fd') || norm.startsWith('fe80')) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
};

/**
 * Computes honest real-time capability statuses for all data providers across BrandPulse AI.
 * Never exposes actual secret values or fabricates connected states when keys are absent.
 */
export const getProviderCapabilities = (options = {}) => {
  const { brandWebsite = '', placeId = '' } = options;
  const isProd = process.env.NODE_ENV === 'production';

  const newsApiSet = hasEnvKey('NEWS_API_KEY');
  const placesSet = hasEnvKey('GOOGLE_PLACES_API_KEY');
  const geminiSet = hasEnvKey('GEMINI_API_KEY');
  const youtubeSet = hasEnvKey('YOUTUBE_API_KEY');
  const redditSet = hasEnvKey('REDDIT_CLIENT_ID') && hasEnvKey('REDDIT_CLIENT_SECRET');
  const metaSet = hasEnvKey('META_ACCESS_TOKEN');
  const xSet = hasEnvKey('X_BEARER_TOKEN');
  const n8nSet = hasEnvKey('N8N_WEBHOOK_URL');
  const gbpSet = hasEnvKey('GOOGLE_BUSINESS_CLIENT_ID') && hasEnvKey('GOOGLE_BUSINESS_CLIENT_SECRET');

  return [
    {
      id: 'google_news_rss',
      name: 'Google News RSS',
      category: 'news',
      status: 'connected',
      label: 'Connected',
      description: 'Authorized public RSS feed search for recent brand headlines and publisher attribution.',
      missingEnv: [],
    },
    {
      id: 'newsapi',
      name: 'NewsAPI',
      category: 'news',
      status: !newsApiSet ? 'not_configured' : isProd ? 'restricted' : 'connected',
      label: !newsApiSet ? 'Not Configured' : isProd ? 'Restricted in Production (Developer Plan)' : 'Connected',
      description: isProd
        ? 'NewsAPI Developer keys are restricted in production deployments; Google News RSS remains active.'
        : 'Live article discovery via NewsAPI /v2/everything in local development.',
      missingEnv: newsApiSet ? [] : ['NEWS_API_KEY'],
    },
    {
      id: 'official_newsroom_rss',
      name: 'Official Brand Newsroom RSS',
      category: 'news',
      status: brandWebsite && isSafeExternalUrl(brandWebsite) ? 'connected' : 'unavailable',
      label: brandWebsite && isSafeExternalUrl(brandWebsite) ? 'Available' : 'No Brand Website Set',
      description: 'Checks the brand website directly for standard /feed, /rss, or /rss.xml newsroom feeds.',
      missingEnv: [],
    },
    {
      id: 'google_places',
      name: 'Google Places API',
      category: 'reviews',
      status: placesSet ? (placeId ? 'connected' : 'authorization_required') : 'not_configured',
      label: !placesSet
        ? 'Not Configured'
        : placeId
        ? 'Connected'
        : 'Select Business Place',
      description: !placesSet
        ? 'Add GOOGLE_PLACES_API_KEY on the server to look up business locations and place ratings.'
        : 'Retrieves business location metadata, overall rating, total review count, and up to 5 Google Places sample reviews (short-TTL display, policy compliant).',
      missingEnv: placesSet ? [] : ['GOOGLE_PLACES_API_KEY'],
    },
    {
      id: 'google_business_profile',
      name: 'Google Business Profile API',
      category: 'reviews',
      status: gbpSet ? 'connected' : 'not_configured',
      label: gbpSet ? 'Connected' : 'Not Configured',
      description: 'Authorized owner OAuth reviews integration for full business location review history.',
      missingEnv: gbpSet ? [] : ['GOOGLE_BUSINESS_CLIENT_ID', 'GOOGLE_BUSINESS_CLIENT_SECRET'],
    },
    {
      id: 'csv_feedback_import',
      name: 'First-Party Customer Feedback CSV',
      category: 'reviews',
      status: 'connected',
      label: 'Connected',
      description: 'Import authorized first-party customer surveys, support exports, and reviews for Gemini feedback intelligence.',
      missingEnv: [],
    },
    {
      id: 'youtube',
      name: 'YouTube Data API v3',
      category: 'social',
      status: youtubeSet ? 'connected' : 'not_configured',
      label: youtubeSet ? 'Connected' : 'Not Configured',
      description: 'Discovers public brand-related YouTube videos and public comment threads when configured.',
      missingEnv: youtubeSet ? [] : ['YOUTUBE_API_KEY'],
    },
    {
      id: 'reddit',
      name: 'Reddit API',
      category: 'social',
      status: redditSet ? 'connected' : 'not_configured',
      label: redditSet ? 'Connected' : 'Not Configured',
      description: 'Collects permitted public Reddit brand discussions via OAuth2 when configured.',
      missingEnv: redditSet ? [] : ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
    },
    {
      id: 'meta',
      name: 'Meta Graph API (Instagram / Facebook)',
      category: 'social',
      status: metaSet ? 'connected' : 'not_configured',
      label: metaSet ? 'Connected' : 'Not Configured',
      description: 'Requires Meta app review and page/IG access tokens for authorized social listening.',
      missingEnv: metaSet ? [] : ['META_ACCESS_TOKEN'],
    },
    {
      id: 'x_twitter',
      name: 'X (Twitter) API v2',
      category: 'social',
      status: xSet ? 'connected' : 'not_configured',
      label: xSet ? 'Connected' : 'Not Configured',
      description: 'Collects public X mentions within active API tier limits when bearer token is set.',
      missingEnv: xSet ? [] : ['X_BEARER_TOKEN'],
    },
    {
      id: 'n8n_webhook',
      name: 'n8n Scheduled Automation',
      category: 'automation',
      status: n8nSet ? 'connected' : 'not_configured',
      label: n8nSet ? 'Connected' : 'Not Configured',
      description: 'External n8n scheduler & inbound mention webhook pipeline.',
      missingEnv: n8nSet ? [] : ['N8N_WEBHOOK_URL'],
    },
    {
      id: 'gemini_ai',
      name: 'Gemini AI Intelligence Engine',
      category: 'ai',
      status: geminiSet ? 'connected' : 'not_configured',
      label: geminiSet ? 'Connected' : 'Not Configured',
      description: 'Structured sentiment, topic, complaint category, risk, and insight synthesis for eligible content.',
      missingEnv: geminiSet ? [] : ['GEMINI_API_KEY'],
    },
  ];
};
