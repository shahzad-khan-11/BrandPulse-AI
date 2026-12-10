/**
 * Canonical verified navigation map and product help guide for BrandPulse AI.
 * Used by both Gemini tool calls and deterministic fallback responses so the Copilot
 * never invents routes or non-existent features.
 */

export const SUPPORTED_NAVIGATION_ROUTES = [
  {
    tabId: 'dashboard',
    name: 'Overview',
    category: 'Workspace',
    description: 'Executive summary of brand conversations, positive sentiment share, Brand Health score, proactive briefing, and urgent attention items.',
    keywords: ['overview', 'dashboard', 'home', 'summary', 'health', 'glance'],
  },
  {
    tabId: 'brands',
    name: 'My Brands',
    category: 'Workspace',
    description: 'Create and edit monitored brands, link a Google Business Place ID, check server provider statuses, and trigger full monitoring sync jobs.',
    keywords: ['brand', 'create brand', 'add brand', 'place id', 'monitor', 'keywords', 'website'],
  },
  {
    tabId: 'mentions',
    name: 'Mentions',
    category: 'Workspace',
    description: 'Unified conversation stream with filters for sentiment, priority, location, AI analysis summaries, and draft response workflows.',
    keywords: ['mentions', 'conversations', 'comments', 'analyze mention', 'reply'],
  },
  {
    tabId: 'news-media',
    name: 'News & Media',
    category: 'Listening Streams',
    description: 'Dedicated brand news aggregator combining Google News RSS, NewsAPI (in local development), and brand newsroom RSS with Gemini per-article sentiment and relevance analysis.',
    keywords: ['news', 'articles', 'media', 'press', 'fetch news', 'rss', 'newsapi'],
  },
  {
    tabId: 'social-listening',
    name: 'Social Listening',
    category: 'Listening Streams',
    description: 'Official YouTube & Reddit monitoring readiness, unconfigured social connector status, and authorized manual social mention capture.',
    keywords: ['social', 'youtube', 'reddit', 'instagram', 'facebook', 'twitter', 'x', 'connect source'],
  },
  {
    tabId: 'reviews-ratings',
    name: 'Reviews & Ratings',
    category: 'Listening Streams',
    description: 'Google Places live rating snapshot (Powered by Google), Google Business Place linking, first-party customer feedback CSV upload, and complaint categorization.',
    keywords: ['reviews', 'ratings', 'google places', 'stars', 'csv', 'upload feedback', 'complaints'],
  },
  {
    tabId: 'analytics',
    name: 'Analytics',
    category: 'Workspace',
    description: 'Sentiment trends, top positive/negative drivers, AI recommendations, and cross-channel conversation metrics.',
    keywords: ['analytics', 'charts', 'trends', 'drivers', 'metrics'],
  },
  {
    tabId: 'ai-hub',
    name: 'AI Insights',
    category: 'Workspace',
    description: 'AI Intelligence Hub combining Reputation Risk Radar, Viral Issue Detector, Location Intelligence, Customer Voice, and Persistent Action Center.',
    keywords: ['ai', 'insights', 'hub', 'intelligence'],
  },
  {
    tabId: 'competitors',
    name: 'Competitors',
    category: 'Intelligence Modules',
    description: 'Track persistent MongoDB competitor brands over equal 7d/30d/90d collection windows across collected news, mentions, and Google Places ratings.',
    keywords: ['competitor', 'compare', 'benchmark', 'rival', 'market share'],
  },
  {
    tabId: 'customer-voice',
    name: 'Customer Voice',
    category: 'Intelligence Modules',
    description: 'Qualitative customer praise, critical feedback highlights, average customer rating, and recurring complaint category counts.',
    keywords: ['customer voice', 'voice of customer', 'complaints', 'praise'],
  },
  {
    tabId: 'location-intel',
    name: 'Location Intelligence',
    category: 'Intelligence Modules',
    description: 'City and regional breakdown strictly from explicitly identified geographic references.',
    keywords: ['location', 'city', 'region', 'india', 'map'],
  },
  {
    tabId: 'priority-queue',
    name: 'Priority Queue',
    category: 'Intelligence Modules',
    description: 'High-severity customer issues and urgent conversations ranked for fast team triage.',
    keywords: ['priority', 'queue', 'urgent', 'triage'],
  },
  {
    tabId: 'viral-issues',
    name: 'Viral Issues',
    category: 'Intelligence Modules',
    description: 'Detects emerging topic spikes by comparing recent 7-day volume against a prior 21-day historical baseline (shows Insufficient History when baseline lacks data).',
    keywords: ['viral', 'spike', 'surge', 'trending issue'],
  },
  {
    tabId: 'risk-center',
    name: 'Risk & Crisis Center',
    category: 'Intelligence Modules',
    description: 'Weighted reputation exposure score calculated from real negative ratios, critical flags, and corroborated negative alerts.',
    keywords: ['risk', 'crisis', 'threat', 'reputation risk'],
  },
  {
    tabId: 'action-center',
    name: 'Action Center',
    category: 'Intelligence Modules',
    description: 'Database-backed issue lifecycle (open/acknowledged/investigating/resolved), configurable alert thresholds, and follow-up team tasks.',
    keywords: ['action', 'task', 'todo', 'resolve', 'alert rules'],
  },
  {
    tabId: 'reports',
    name: 'Reports',
    category: 'Workspace',
    description: 'Generate custom executive intelligence reports and download verified PDF or CSV exports.',
    keywords: ['report', 'pdf', 'csv', 'export', 'executive summary'],
  },
  {
    tabId: 'profile-view',
    name: 'My Profile',
    category: 'Account',
    description: 'View account details, verification badge, and change or crop your profile picture.',
    keywords: ['profile', 'avatar', 'photo', 'picture', 'account'],
  },
  {
    tabId: 'profile-edit',
    name: 'Edit Profile',
    category: 'Account',
    description: 'Update your display name, username, phone number, company, and bio.',
    keywords: ['edit profile', 'username', 'name', 'bio'],
  },
  {
    tabId: 'profile-password',
    name: 'Change Password',
    category: 'Account',
    description: 'Rotate your account password securely.',
    keywords: ['password', 'security', 'reset password'],
  },
  {
    tabId: 'profile-settings',
    name: 'Settings',
    category: 'Account',
    description: 'Configure workspace label, time zone, language, market region, and notification alert preferences.',
    keywords: ['settings', 'preferences', 'timezone', 'notifications', 'email'],
  },
  {
    tabId: 'admin',
    name: 'Admin Panel',
    category: 'Admin Only',
    description: 'Organization administration, user roles, and system controls (visible only to admin role).',
    keywords: ['admin', 'users', 'roles', 'permissions'],
    adminOnly: true,
  },
];

export const HELP_ARTICLES = [
  {
    id: 'create-brand',
    title: 'How to Create a Brand',
    keywords: ['create brand', 'add brand', 'new brand', 'setup brand'],
    steps: [
      'Open **My Brands** from the left sidebar.',
      'Click **Add Brand** and enter your Brand Name (required), plus optional Website URL and Business Category.',
      'For local storefronts or clinics/restaurants, use **Verify Business on Google Places** inside optional settings to link the exact Place ID.',
      'Click **Create Brand**. BrandPulse AI immediately starts discovering eligible recent news articles.',
    ],
    routeTab: 'brands',
  },
  {
    id: 'monitor-competitors',
    title: 'How to Monitor Competitors',
    keywords: ['competitor', 'compare brand', 'benchmark', 'add competitor'],
    steps: [
      'Open **Intelligence Modules → Competitors** in the left sidebar.',
      'Select your primary brand and desired comparison window (**7 Days**, **30 Days**, or **90 Days**).',
      'Click **Add Competitor**, enter the competitor name (plus optional website/Place ID), and submit.',
      'BrandPulse AI persists the competitor in MongoDB and collects equivalent news and Places rating data so you can compare volume and sentiment side-by-side.',
    ],
    routeTab: 'competitors',
  },
  {
    id: 'fetch-news',
    title: 'How to Fetch Latest Brand News',
    keywords: ['fetch news', 'news articles', 'sync news', 'news media'],
    steps: [
      'Open **Listening Streams → News & Media**.',
      'Confirm your target brand is selected at the top.',
      'Choose a date range (**24h**, **7d**, or **30d**) and click **Fetch Latest News**.',
      'BrandPulse AI pulls articles from Google News RSS, NewsAPI (in local development), and official brand RSS feeds, deduplicates URLs/titles, and analyzes each article with Gemini AI.',
    ],
    routeTab: 'news-media',
  },
  {
    id: 'analyze-mention',
    title: 'How Mentions & Feedback Are Analyzed',
    keywords: ['analyze mention', 'sentiment', 'retry ai', 'gemini analysis'],
    steps: [
      'Open **Mentions** or **Reviews & Ratings** for first-party imported feedback.',
      'Newly synced mentions and CSV feedback imports are queued through Gemini AI to tag sentiment, emotion, complaint category, severity, and recommended action.',
      'If any items show **AI Pending** or **Failed** (for example due to temporary API rate limits), click **Retry AI** to re-run analysis without re-importing duplicates.',
    ],
    routeTab: 'mentions',
  },
  {
    id: 'profile-picture',
    title: 'How to Change Your Profile Picture',
    keywords: ['profile picture', 'avatar', 'change photo', 'upload image'],
    steps: [
      'Click your name/avatar in the top-right header or open **Settings** in the sidebar.',
      'Click **Change Photo** on the profile header card.',
      'Upload an image or choose a preset avatar, preview the crop, and click **Save Photo**.',
    ],
    routeTab: 'profile-view',
  },
  {
    id: 'generate-report',
    title: 'How to Generate & Export Reports',
    keywords: ['generate report', 'pdf', 'csv', 'executive report', 'export'],
    steps: [
      'Open **Reports** from the sidebar and select your target brand.',
      'Click **Generate Executive Report**, choose your reporting window (`Today`, `7 Days`, `30 Days`, or `Custom`) and optional filters.',
      'Once compiled from real MongoDB metrics, open the report card to export a formatted **PDF** or **CSV** file (restricted Google Maps review bodies are excluded automatically).',
    ],
    routeTab: 'reports',
  },
  {
    id: 'brand-health-meaning',
    title: 'What Brand Health Score Means',
    keywords: ['brand health', 'health score', 'score calculation', 'insufficient data'],
    steps: [
      'Brand Health is a normalized `0–100` score computed deterministically from real average sentiment polarity (`-1` to `+1`) across eligible analyzed mentions and feedback for the selected brand.',
      'If no eligible analyzed mentions exist yet, BrandPulse AI displays **Insufficient Data** (or `—`) instead of inventing a default number.',
    ],
    routeTab: 'dashboard',
  },
  {
    id: 'priority-queue-viral',
    title: 'Priority Queue, Action Center & Viral Issue Detection',
    keywords: ['priority queue', 'viral issue', 'action center', 'risk center'],
    steps: [
      '**Priority Queue**: Ranks negative or high/critical-urgency conversations for rapid support or PR triage.',
      '**Viral Issue Detection**: Compares keyword/topic volume in the last 7 days against the previous 21 days (requiring at least 3 baseline and 3 recent mentions; otherwise reports **Insufficient History**).',
      '**Action Center**: Lets your team click **Evaluate Evidence**, acknowledge/investigate/resolve detected issues, customize alert thresholds, and assign persistent follow-up tasks.',
    ],
    routeTab: 'action-center',
  },
  {
    id: 'empty-dashboard-or-reviews',
    title: 'Why Dashboard Metrics or Reviews Might Be Empty / Limited',
    keywords: ['empty', 'reviews unavailable', 'why no reviews', 'missing reviews', 'connect source', 'disabled'],
    steps: [
      'BrandPulse AI strictly excludes fabricated or demo records. A brand created moments ago needs an initial sync or first-party CSV import before KPI cards populate.',
      '**Google Places Reviews**: The server uses `GOOGLE_PLACES_API_KEY` for aggregate Google rating and total review count (`Powered by Google`). Some API tiers omit individual text snippets, and Google Maps review text cannot be permanently stored or sent to third-party AI.',
      '**How to populate full customer review AI insights**: Go to **Reviews & Ratings → Import Feedback CSV** to upload your customer survey or Google Business Profile export, or configure API credentials (`YOUTUBE_API_KEY`, `REDDIT_CLIENT_ID`/`SECRET`, `META_ACCESS_TOKEN`, `X_BEARER_TOKEN`) in `backend/.env` for social listening.',
    ],
    routeTab: 'reviews-ratings',
  },
  {
    id: 'email-production-policy',
    title: 'How Authentication & Email Notifications Work',
    keywords: ['smtp', 'email', 'otp', 'forgot password', 'production email', 'disabled'],
    steps: [
      'Registration and sign-in use direct email + password authentication with bcrypt hashing and JWT sessions—no OTP or email verification is required.',
      'In hosted production environments (such as Render Free), outbound SMTP may be disabled; all workspace intelligence and in-app alerts remain fully active.',
    ],
    routeTab: 'profile-settings',
  },
];

export const getSupportedRoutesForUser = (user) => {
  const isAdmin = user?.role === 'admin';
  return SUPPORTED_NAVIGATION_ROUTES.filter((r) => !r.adminOnly || isAdmin);
};

export const searchHelpKnowledgeBase = (query = '', user = null) => {
  const clean = String(query || '').toLowerCase().trim();
  const routes = getSupportedRoutesForUser(user);

  const matchedArticles = HELP_ARTICLES.filter((art) => {
    if (!clean) return true;
    return (
      art.title.toLowerCase().includes(clean) ||
      art.keywords.some((kw) => clean.includes(kw) || kw.includes(clean)) ||
      art.steps.some((st) => st.toLowerCase().includes(clean))
    );
  }).slice(0, 4);

  const matchedRoutes = routes
    .filter((r) => {
      if (!clean) return true;
      return (
        r.name.toLowerCase().includes(clean) ||
        r.description.toLowerCase().includes(clean) ||
        r.keywords.some((kw) => clean.includes(kw) || kw.includes(clean))
      );
    })
    .slice(0, 5);

  return {
    articles: matchedArticles.length > 0 ? matchedArticles : HELP_ARTICLES.slice(0, 3),
    routes: matchedRoutes.map((r) => ({ tabId: r.tabId, name: r.name, category: r.category, description: r.description })),
  };
};
