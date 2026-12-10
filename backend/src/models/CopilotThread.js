import mongoose from 'mongoose';

const structuredCardSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['metrics', 'table', 'chart', 'list', 'alert'],
      required: true,
    },
    title: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const citationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    source: { type: String, default: '', trim: true },
    publishedAt: { type: String, default: '', trim: true },
    url: { type: String, default: '', trim: true },
    kind: { type: String, enum: ['news', 'review', 'mention', 'issue', 'place', 'report'], default: 'mention' },
  },
  { _id: false }
);

const navigationSuggestionSchema = new mongoose.Schema(
  {
    tabId: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    reason: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const actionProposalSchema = new mongoose.Schema(
  {
    proposalId: { type: String, required: true, trim: true },
    actionType: {
      type: String,
      enum: [
        'create_action_task',
        'fetch_latest_news',
        'evaluate_brand_issues',
        'navigate_module',
        'prepare_brand_form',
        'prepare_report_form',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['pending', 'confirmed', 'executed', 'cancelled'], default: 'pending' },
    executionMessage: { type: String, default: '' },
  },
  { _id: false }
);

const copilotMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'model'], required: true },
    text: { type: String, required: true, maxlength: 16000 },
    pageContext: { type: String, default: '' },
    toolsUsed: [{ type: String }],
    structuredCards: { type: [structuredCardSchema], default: [] },
    citations: { type: [citationSchema], default: [] },
    navigationSuggestions: { type: [navigationSuggestionSchema], default: [] },
    actionProposal: { type: actionProposalSchema, default: null },
    feedback: { type: String, enum: ['up', 'down', null], default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const copilotThreadSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      default: null,
      index: true,
    },
    title: {
      type: String,
      default: 'New Workspace Conversation',
      trim: true,
      maxlength: 120,
    },
    messages: {
      type: [copilotMessageSchema],
      default: [],
    },
    executedProposalIds: {
      type: [String],
      default: [],
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

copilotThreadSchema.index({ user: 1, organization: 1, lastActivityAt: -1 });

// Retention limit: keep the most recent 60 messages per thread
copilotThreadSchema.pre('save', function (next) {
  if (Array.isArray(this.messages) && this.messages.length > 60) {
    this.messages = this.messages.slice(-60);
  }
  if (Array.isArray(this.executedProposalIds) && this.executedProposalIds.length > 50) {
    this.executedProposalIds = this.executedProposalIds.slice(-50);
  }
  next();
});

const CopilotThread = mongoose.model('CopilotThread', copilotThreadSchema);
export default CopilotThread;
