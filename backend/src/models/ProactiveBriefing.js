import mongoose from 'mongoose';

const proactiveBriefingSchema = new mongoose.Schema(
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
    dataFingerprint: {
      type: String,
      required: true,
      trim: true,
    },
    headline: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    stats: {
      totalMentions: { type: Number, default: 0 },
      totalNews: { type: Number, default: 0 },
      healthScore: { type: Number, default: null },
      openHighIssues: { type: Number, default: 0 },
    },
    highlights: [{ type: String }],
    topAlert: {
      title: { type: String, default: '' },
      severity: { type: String, default: '' },
      reason: { type: String, default: '' },
      url: { type: String, default: '' },
    },
    suggestedActions: [
      {
        label: { type: String, trim: true },
        tabId: { type: String, trim: true },
        prompt: { type: String, trim: true },
      },
    ],
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 6 * 60 * 60 * 1000),
      index: true,
    },
  },
  { timestamps: true }
);

proactiveBriefingSchema.index({ brand: 1, organization: 1 }, { unique: true });

const ProactiveBriefing = mongoose.model('ProactiveBriefing', proactiveBriefingSchema);
export default ProactiveBriefing;
