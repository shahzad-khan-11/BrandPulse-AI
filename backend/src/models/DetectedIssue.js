import mongoose from 'mongoose';

const detectedIssueSchema = new mongoose.Schema(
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
    fingerprint: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    category: {
      type: String,
      default: 'Reputation Alert',
      trim: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'acknowledged', 'investigating', 'resolved'],
      default: 'open',
      index: true,
    },
    isUnverifiedAllegation: {
      type: Boolean,
      default: false,
    },
    sampleCount: {
      type: Number,
      default: 1,
    },
    supportingUrls: [
      {
        title: { type: String, trim: true },
        url: { type: String, trim: true },
        source: { type: String, trim: true },
      },
    ],
    firstDetectedAt: {
      type: Date,
      default: Date.now,
    },
    latestActivityAt: {
      type: Date,
      default: Date.now,
    },
    ruleTriggered: {
      type: String,
      default: '',
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

detectedIssueSchema.index({ brand: 1, fingerprint: 1 }, { unique: true });

const DetectedIssue = mongoose.model('DetectedIssue', detectedIssueSchema);
export default DetectedIssue;
