import mongoose from 'mongoose';

const resolutionHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['todo', 'in_progress', 'resolved'], required: true },
    note: { type: String, default: '', trim: true },
    changedAt: { type: Date, default: Date.now },
    changedByName: { type: String, default: 'System', trim: true },
  },
  { _id: false }
);

const actionTaskSchema = new mongoose.Schema(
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
      maxlength: 1500,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'resolved'],
      default: 'todo',
      index: true,
    },
    linkedIssue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DetectedIssue',
      default: null,
    },
    linkedMention: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BrandMention',
      default: null,
    },
    sourceUrl: {
      type: String,
      default: '',
      trim: true,
    },
    assignedToName: {
      type: String,
      default: '',
      trim: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    resolutionHistory: {
      type: [resolutionHistorySchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

actionTaskSchema.index({ brand: 1, status: 1, priority: 1 });

const ActionTask = mongoose.model('ActionTask', actionTaskSchema);
export default ActionTask;
