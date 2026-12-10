import mongoose from 'mongoose';
import softDeletePlugin from '../database/helpers/softDelete.js';

const brandMentionSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      required: true,
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    source: {
      type: String,
      required: true,
      enum: [
        'twitter',
        'reddit',
        'news',
        'web',
        'custom',
        'local_news',
        'rss',
        'regional_news',
        'regional_blogs',
        'google_reviews',
        'google_business_profile',
        'csv_import',
        'youtube',
        'facebook',
        'instagram',
        'x',
      ],
      default: 'web',
      index: true,
    },
    externalId: {
      type: String,
      default: '',
      index: true,
    },
    dedupKey: {
      type: String,
      default: '',
      index: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    translatedContent: {
      type: String,
      default: '',
    },
    author: {
      type: String,
      default: 'Anonymous',
    },
    url: {
      type: String,
      trim: true,
    },
    publishedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    collectedAt: {
      type: Date,
      default: Date.now,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    sentiment: {
      type: String,
      required: true,
      enum: ['positive', 'neutral', 'negative'],
      default: 'neutral',
      index: true,
    },
    sentimentScore: {
      type: Number,
      required: true,
      default: 0.0,
      index: true,
    },
    language: {
      type: String,
      default: 'English',
      index: true,
    },
    confidence: {
      type: Number,
      default: 1.0,
    },
    emotion: {
      type: String,
      default: 'neutral',
    },
    complaintCategory: {
      type: String,
      default: '',
      index: true,
    },
    summary: {
      type: String,
      default: '',
    },
    analysisStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'skipped_policy'],
      default: 'completed',
      index: true,
    },
    analysisError: {
      type: String,
      default: '',
    },
    aiAnalysis: {
      keyThemes: [String],
      emotionalTone: String,
      suggestedAction: String,
      explanation: String,
      isMixedSentiment: { type: Boolean, default: false },
      evidenceReferences: [String],
      suggestedReplies: {
        hindiReply: { type: String, default: '' },
        englishReply: { type: String, default: '' },
        friendlyReply: { type: String, default: '' },
        professionalReply: { type: String, default: '' },
      },
    },
    priority: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      default: 'low',
      index: true,
    },
    priorityReason: {
      type: String,
      default: '',
    },
    aiClassification: {
      type: String,
      enum: ['GENUINE', 'POTENTIALLY_FAKE', 'SPAM'],
      default: 'GENUINE',
      index: true,
    },
    aiConfidence: {
      type: Number,
      default: 0.9,
    },
    aiReason: {
      type: String,
      default: '',
    },
    userClassification: {
      type: String,
      enum: ['GENUINE', 'POTENTIALLY_FAKE', 'SPAM', 'UNSET'],
      default: 'UNSET',
      index: true,
    },
    userClassificationReason: {
      type: String,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    hashtags: {
      type: [String],
      default: [],
      index: true,
    },
    threatAnalysis: {
      detectedThreats: [String],
      explanation: String,
    },
    location: {
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      region: { type: String, default: '' },
      tier: { type: Number, default: null },
      country: { type: String, default: '' },
      latitude: { type: Number, default: 0.0 },
      longitude: { type: Number, default: 0.0 },
      sourcePlatform: { type: String, default: '' },
    },
    provenance: {
      provider: { type: String, default: '' },
      retentionPolicy: { type: String, default: 'standard' },
      isEligibleForAi: { type: Boolean, default: true },
      engagementMetrics: {
        likes: { type: Number, default: null },
        replies: { type: Number, default: null },
        shares: { type: Number, default: null },
        views: { type: Number, default: null },
      },
    },
    sourcePlatform: {
      type: String,
      default: '',
      index: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    dataSource: {
      type: String,
      default: 'live',
      index: true,
    },
    isPublic: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

brandMentionSchema.plugin(softDeletePlugin);

brandMentionSchema.index({ brand: 1, publishedAt: -1 });
brandMentionSchema.index({ brand: 1, sentiment: 1 });
brandMentionSchema.index({ brand: 1, source: 1, publishedAt: -1 });
brandMentionSchema.index({ brand: 1, dedupKey: 1 });
brandMentionSchema.index({ brand: 1, isDeleted: 1, isDemo: 1, publishedAt: -1 });
brandMentionSchema.index({ brand: 1, isDeleted: 1, isDemo: 1, source: 1, publishedAt: -1 });
brandMentionSchema.index({ brand: 1, isDeleted: 1, 'location.city': 1 });
brandMentionSchema.index({ brand: 1, isDeleted: 1, sentiment: 1 });

const BrandMention = mongoose.model('BrandMention', brandMentionSchema);
export default BrandMention;
