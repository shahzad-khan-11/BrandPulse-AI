import mongoose from 'mongoose';

const providerRunSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: [
        'connected',
        'not_configured',
        'authorization_required',
        'rate_limited',
        'unavailable',
        'restricted',
        'unsupported',
        'completed',
        'failed',
      ],
      default: 'unavailable',
    },
    fetchedCount: { type: Number, default: 0 },
    savedCount: { type: Number, default: 0 },
    duplicatesSkipped: { type: Number, default: 0 },
    error: { type: String, default: null },
  },
  { _id: false }
);

const monitoringJobSchema = new mongoose.Schema(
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
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    triggerType: {
      type: String,
      enum: ['onboarding', 'manual', 'scheduled', 'n8n', 'csv_import'],
      default: 'manual',
    },
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'partial', 'failed'],
      default: 'queued',
      index: true,
    },
    progressPct: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    currentStep: {
      type: String,
      default: 'Queued for synchronization',
    },
    providers: {
      type: [providerRunSchema],
      default: [],
    },
    recordsFetched: { type: Number, default: 0 },
    recordsSaved: { type: Number, default: 0 },
    duplicatesSkipped: { type: Number, default: 0 },
    analyzedCount: { type: Number, default: 0 },
    analysisFailures: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

monitoringJobSchema.index({ brand: 1, createdAt: -1 });
monitoringJobSchema.index({ organization: 1, createdAt: -1 });

const MonitoringJob = mongoose.model('MonitoringJob', monitoringJobSchema);
export default MonitoringJob;
