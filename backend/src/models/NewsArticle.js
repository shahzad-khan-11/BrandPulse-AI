import mongoose from 'mongoose';

/**
 * NewsArticle — persists real, deduplicated brand news articles and their per-article Gemini analysis.
 * Strictly isolated by brandId and organization / createdBy.
 */
const newsArticleSchema = new mongoose.Schema(
  {
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    brand: { type: String, required: true, index: true },

    // Core article metadata
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    contentSnippet: { type: String, default: '' },
    publisherName: { type: String, default: 'Unknown Publisher', index: true },
    publisherDomain: { type: String, default: '' },
    source: { type: String, default: '' },
    retrievalProvider: {
      type: String,
      enum: ['NewsAPI', 'Google News RSS', 'Official Newsroom RSS', 'n8n Webhook', 'Legacy Cache'],
      default: 'NewsAPI',
      index: true,
    },
    author: { type: String, default: '' },
    url: { type: String, required: true, trim: true },
    normalizedUrl: { type: String, default: '', index: true },
    normalizedTitle: { type: String, default: '', index: true },
    image: { type: String, default: '' },
    publishedAt: { type: Date, required: true, index: true },
    fetchedAt: { type: Date, default: Date.now, index: true },
    language: { type: String, default: 'en' },
    country: { type: String, default: '' },

    // Relevance & Per-Article Gemini Analysis
    isRelevant: { type: Boolean, default: true, index: true },
    primarySubject: { type: Boolean, default: false, index: true },
    confidence: { type: Number, default: 0, index: true }, // 0–100 brand relevance score
    aiReason: { type: String, default: '' },

    analysisStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    analysisError: { type: String, default: '' },
    analysisLimitation: { type: String, default: '' },

    aiSummary: { type: String, default: '' },
    sentiment: {
      type: String,
      enum: ['positive', 'neutral', 'negative'],
      default: 'neutral',
      index: true,
    },
    sentimentConfidence: { type: Number, default: 0 }, // 0.0–1.0
    riskLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Low',
      index: true,
    },
    brandImpact: { type: String, default: '' },
    topics: [{ type: String }],
    recommendedAction: { type: String, default: '' },
    analyzedAt: { type: Date, default: null, index: true },

    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

newsArticleSchema.index({ brandId: 1, publishedAt: -1 });
newsArticleSchema.index({ brandId: 1, normalizedUrl: 1 });
newsArticleSchema.index({ brandId: 1, normalizedTitle: 1 });
newsArticleSchema.index({ organization: 1, brandId: 1, sentiment: 1, publishedAt: -1 });
newsArticleSchema.index({ brand: 1, isRelevant: 1, analyzedAt: -1 });

const NewsArticle =
  mongoose.models.NewsArticle || mongoose.model('NewsArticle', newsArticleSchema);
export default NewsArticle;
