import mongoose from 'mongoose';
import softDeletePlugin from '../database/helpers/softDelete.js';

const brandSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a brand name'],
      trim: true,
      index: true,
    },
    keywords: {
      type: [String],
      default: [],
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    industry: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    website: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    state: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    region: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    country: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    language: {
      type: String,
      trim: true,
      default: 'English',
      index: true,
    },
    // Verified external identity fields (e.g. Google Places business association)
    placeId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    placeName: {
      type: String,
      trim: true,
      default: '',
    },
    formattedAddress: {
      type: String,
      trim: true,
      default: '',
    },
    placeUrl: {
      type: String,
      trim: true,
      default: '',
    },
    placeLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    businessScope: {
      type: String,
      enum: ['global_brand', 'local_business', 'unspecified'],
      default: 'unspecified',
    },
    // Competitor tracking relation (stored in MongoDB, scoped to same tenant)
    isCompetitor: {
      type: Boolean,
      default: false,
      index: true,
    },
    primaryBrand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      default: null,
      index: true,
    },
    monitoringStatus: {
      type: String,
      enum: ['idle', 'syncing', 'completed', 'partial', 'failed'],
      default: 'idle',
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
    alertRules: {
      negativeSpikePct: { type: Number, default: 40, min: 10, max: 100 },
      minSampleSize: { type: Number, default: 3, min: 2, max: 50 },
      ratingDropThreshold: { type: Number, default: 3.5, min: 1, max: 5 },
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

brandSchema.pre('validate', function (next) {
  if (!Array.isArray(this.keywords) || this.keywords.length === 0) {
    if (this.name && this.name.trim()) {
      this.keywords = [this.name.trim()];
    }
  } else {
    this.keywords = this.keywords.map((k) => String(k || '').trim()).filter(Boolean);
    if (this.keywords.length === 0 && this.name && this.name.trim()) {
      this.keywords = [this.name.trim()];
    }
  }
  next();
});

brandSchema.plugin(softDeletePlugin);

brandSchema.index({ organization: 1, isDeleted: 1, isCompetitor: 1 });
brandSchema.index({ createdBy: 1, isDeleted: 1, isCompetitor: 1 });

// Virtual field for mentions under this brand
brandSchema.virtual('mentions', {
  ref: 'BrandMention',
  localField: '_id',
  foreignField: 'brand',
});

const Brand = mongoose.model('Brand', brandSchema);
export default Brand;
