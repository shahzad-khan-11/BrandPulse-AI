import BrandRepository from '../repositories/BrandRepository.js';
import BrandMentionRepository from '../repositories/BrandMentionRepository.js';
import MonitoringJob from '../models/MonitoringJob.js';
import { buildTenantScope } from '../utils/tenantScope.js';
import { pushNotification } from '../services/notificationService.js';
import { sendBrandCreatedEmail, sendBrandUpdatedEmail, sendBrandDeletedEmail } from '../services/emailService.js';
import { syncAndAnalyzeNewsForBrand } from '../services/newsService.js';
import { getProviderCapabilities, isSafeExternalUrl } from '../services/providerRegistry.js';
import { searchBusinessPlaces } from '../services/placesService.js';
import logger from '../config/logger.js';

const activeBrandJobs = new Map();

/**
 * Executes a persistent MonitoringJob in MongoDB while preventing concurrent duplicate syncs per brand.
 */
export const runBrandMonitoringJob = async ({ brand, user, triggerType = 'manual', dateRange = '7d' }) => {
  const brandKey = String(brand._id);
  if (activeBrandJobs.has(brandKey)) {
    return activeBrandJobs.get(brandKey);
  }

  const job = await MonitoringJob.create({
    brand: brand._id,
    organization: brand.organization || user?.organization || null,
    triggeredBy: user?._id || null,
    triggerType,
    status: 'running',
    progressPct: 15,
    currentStep: 'Collecting real data from configured providers...',
    startedAt: new Date(),
  });

  await BrandRepository.model.updateOne(
    { _id: brand._id },
    { $set: { monitoringStatus: 'syncing' } }
  );

  const runner = (async () => {
    try {
      const syncResult = await syncAndAnalyzeNewsForBrand({
        brandDoc: brand,
        user,
        dateRange,
        force: true,
      });

      const providerRuns = (syncResult.providers || []).map((p) => ({
        name: p.name,
        status: p.status === 'connected' ? 'completed' : p.status === 'unavailable' ? 'unavailable' : 'failed',
        fetchedCount: Number(p.fetchedCount) || 0,
        savedCount: 0,
        duplicatesSkipped: 0,
        error: p.message || null,
      }));

      const totalFetched = providerRuns.reduce((s, p) => s + p.fetchedCount, 0);
      const anyFailed = providerRuns.some((p) => p.status === 'failed');
      const finalStatus = anyFailed && syncResult.newlyFetched === 0 ? 'partial' : 'completed';

      job.status = finalStatus;
      job.progressPct = 100;
      job.currentStep = `Retrieved ${syncResult.newlyFetched || 0} new record(s) across ${providerRuns.length} provider(s).`;
      job.providers = providerRuns;
      job.recordsFetched = totalFetched;
      job.recordsSaved = syncResult.newlyFetched || 0;
      job.duplicatesSkipped = syncResult.duplicatesSkipped || 0;
      job.analyzedCount = Math.max(0, (syncResult.newlyFetched || 0) - (syncResult.analysisFailures || 0));
      job.analysisFailures = syncResult.analysisFailures || 0;
      job.completedAt = new Date();
      await job.save();

      await BrandRepository.model.updateOne(
        { _id: brand._id },
        { $set: { monitoringStatus: finalStatus, lastSyncedAt: job.completedAt } }
      );

      return { job, syncResult };
    } catch (err) {
      job.status = 'failed';
      job.progressPct = 100;
      job.currentStep = 'Monitoring job encountered an error.';
      job.errorMessage = err.message;
      job.completedAt = new Date();
      await job.save();

      await BrandRepository.model.updateOne(
        { _id: brand._id },
        { $set: { monitoringStatus: 'failed' } }
      );
      throw err;
    } finally {
      activeBrandJobs.delete(brandKey);
    }
  })();

  activeBrandJobs.set(brandKey, runner);
  return runner;
};

// @desc    Get server provider capability statuses (real config check only)
// @route   GET /api/brands/providers/status
// @access  Private
export const getProvidersStatus = async (req, res, next) => {
  try {
    const { brandId } = req.query;
    let brand = null;
    if (brandId) {
      brand = await BrandRepository.findOneForUser(req.user, { _id: brandId });
    }
    const providers = getProviderCapabilities({
      brandWebsite: brand?.website || '',
      placeId: brand?.placeId || '',
    });
    res.json({ success: true, data: providers });
  } catch (error) {
    next(error);
  }
};

// @desc    Search real Google Places candidates for business identity confirmation
// @route   GET /api/brands/places/search
// @access  Private
export const searchPlacesForBrandIdentity = async (req, res, next) => {
  try {
    const { query, location } = req.query;
    if (!query || !String(query).trim()) {
      return res.status(400).json({ success: false, message: 'Brand or business name query is required.' });
    }
    const result = await searchBusinessPlaces(String(query).trim(), String(location || '').trim());
    res.json({
      success: result.ok,
      providerStatus: result.providerStatus,
      message: result.message,
      data: result.candidates,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new brand (simple universal onboarding + automatic monitoring start)
// @route   POST /api/brands
// @access  Private
export const createBrand = async (req, res, next) => {
  const {
    name,
    keywords,
    industry,
    description,
    website,
    country,
    state,
    city,
    region,
    language,
    placeId,
    placeName,
    formattedAddress,
    placeUrl,
    placeLocation,
    businessScope,
    isCompetitor,
    primaryBrand,
  } = req.body;

  try {
    if (website && website.trim() && !isSafeExternalUrl(website.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Website URL must be a valid public http:// or https:// address.',
      });
    }

    const cleanKeywords = Array.isArray(keywords) && keywords.length > 0
      ? keywords.map((k) => String(k || '').trim()).filter(Boolean)
      : [name.trim()];

    if (isCompetitor && primaryBrand) {
      const parent = await BrandRepository.findOneForUser(req.user, { _id: primaryBrand });
      if (!parent) {
        return res.status(404).json({ success: false, message: 'Primary brand not found in workspace.' });
      }
    }

    const brand = await BrandRepository.create({
      name: name.trim(),
      keywords: cleanKeywords,
      industry: (industry || '').trim(),
      description: (description || '').trim(),
      website: (website || '').trim(),
      organization: req.user.organization || null,
      createdBy: req.user._id,
      country: (country || '').trim(),
      state: (state || '').trim(),
      city: (city || '').trim(),
      region: (region || '').trim(),
      language: (language || 'English').trim(),
      placeId: (placeId || '').trim(),
      placeName: (placeName || '').trim(),
      formattedAddress: (formattedAddress || '').trim(),
      placeUrl: placeUrl && isSafeExternalUrl(placeUrl) ? placeUrl.trim() : '',
      placeLocation: placeLocation || { lat: null, lng: null },
      businessScope: businessScope || (placeId ? 'local_business' : 'unspecified'),
      isCompetitor: Boolean(isCompetitor),
      primaryBrand: isCompetitor && primaryBrand ? primaryBrand : null,
      monitoringStatus: 'syncing',
    });

    void pushNotification({
      userId: req.user._id,
      organizationId: req.user.organization || null,
      brandId: brand._id,
      title: isCompetitor ? 'Competitor Brand Added' : 'Brand Created',
      message: `${isCompetitor ? 'Competitor' : 'Brand'} "${brand.name}" added and initial monitoring started.`,
      category: 'workspace',
      priority: 'INFO',
    }).catch((err) => logger.warn(`[BrandController] Notification failed: ${err.message}`));

    void sendBrandCreatedEmail(req.user.email, req.user.name, brand.name, region || city || 'Workspace').catch(
      (emailErr) => logger.error(`[BrandController] Brand created email failed for ${req.user.email}: ${emailErr.message}`)
    );

    res.status(201).json({ success: true, data: brand });

    // Start real monitoring job cleanly in background
    const triggeringUser = req.user;
    setTimeout(() => {
      runBrandMonitoringJob({
        brand,
        user: triggeringUser,
        triggerType: 'onboarding',
        dateRange: '7d',
      }).catch((err) => {
        logger.error(`[BrandController] Onboarding monitoring failed for ${brand.name}: ${err.message}`);
      });
    }, 50);
  } catch (error) {
    next(error);
  }
};

// @desc    Trigger manual monitoring job for a brand
// @route   POST /api/brands/:id/monitor
// @access  Private
export const triggerBrandMonitoring = async (req, res, next) => {
  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: req.params.id });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    const { dateRange = '7d' } = req.body || {};
    const { job, syncResult } = await runBrandMonitoringJob({
      brand,
      user: req.user,
      triggerType: 'manual',
      dateRange,
    });

    res.json({
      success: true,
      data: {
        job,
        syncSummary: syncResult,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get persistent monitoring jobs for a brand
// @route   GET /api/brands/:id/jobs
// @access  Private
export const getBrandMonitoringJobs = async (req, res, next) => {
  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: req.params.id });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    const jobs = await MonitoringJob.find({ brand: brand._id })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();

    res.json({ success: true, data: jobs });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all user brands (with optional isCompetitor filter, pagination, sort, search)
// @route   GET /api/brands
// @access  Private
export const getBrands = async (req, res, next) => {
  const { page, limit, sort, search, includeCompetitors, isCompetitor } = req.query;

  try {
    const filters = buildTenantScope(req.user);

    if (isCompetitor === 'true') {
      filters.isCompetitor = true;
    } else if (includeCompetitors !== 'true') {
      filters.isCompetitor = { $ne: true };
    }

    if (search) {
      filters.name = { $regex: search, $options: 'i' };
    }

    const results = await BrandRepository.paginate(filters, { page, limit, sort });
    res.json({
      success: true,
      ...results,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single brand by ID
// @route   GET /api/brands/:id
// @access  Private
export const getBrandById = async (req, res, next) => {
  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: req.params.id });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }
    res.json({ success: true, data: brand });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a brand and associated mentions (Soft Delete)
// @route   DELETE /api/brands/:id
// @access  Private
export const deleteBrand = async (req, res, next) => {
  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: req.params.id });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    await Promise.all([
      BrandMentionRepository.model.updateMany(
        { brand: brand._id, isDeleted: { $ne: true } },
        { $set: { isDeleted: true, deletedAt: new Date() } }
      ),
      BrandRepository.delete(brand._id),
    ]);

    void pushNotification({
      userId: req.user._id,
      organizationId: req.user.organization || null,
      brandId: brand._id,
      title: 'Brand Deleted',
      message: `Brand "${brand.name}" and associated mentions were successfully deleted.`,
      category: 'workspace',
      priority: 'MEDIUM',
    }).catch((err) => logger.warn(`[BrandController] Notification failed: ${err.message}`));

    void sendBrandDeletedEmail(req.user.email, req.user.name, brand.name).catch((emailErr) =>
      logger.error(`[BrandController] Brand deleted email failed for ${req.user.email}: ${emailErr.message}`)
    );

    res.json({ success: true, message: 'Brand and all associated mentions soft-deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a brand
// @route   PUT /api/brands/:id
// @access  Private
export const updateBrand = async (req, res, next) => {
  try {
    const brand = await BrandRepository.findOneForUser(req.user, { _id: req.params.id });
    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found' });
    }

    const {
      name,
      keywords,
      industry,
      website,
      description,
      country,
      city,
      state,
      region,
      language,
      placeId,
      placeName,
      formattedAddress,
      placeUrl,
      placeLocation,
      businessScope,
    } = req.body;

    if (website !== undefined && website.trim() && !isSafeExternalUrl(website.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Website URL must be a valid public http:// or https:// address.',
      });
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (keywords !== undefined) updateData.keywords = keywords;
    if (industry !== undefined) updateData.industry = industry;
    if (website !== undefined) updateData.website = website.trim();
    if (description !== undefined) updateData.description = description;
    if (country !== undefined) updateData.country = country;
    if (city !== undefined) updateData.city = city;
    if (state !== undefined) updateData.state = state;
    if (region !== undefined) updateData.region = region;
    if (language !== undefined) updateData.language = language;
    if (placeId !== undefined) updateData.placeId = placeId;
    if (placeName !== undefined) updateData.placeName = placeName;
    if (formattedAddress !== undefined) updateData.formattedAddress = formattedAddress;
    if (placeUrl !== undefined) updateData.placeUrl = placeUrl && isSafeExternalUrl(placeUrl) ? placeUrl : '';
    if (placeLocation !== undefined) updateData.placeLocation = placeLocation;
    if (businessScope !== undefined) updateData.businessScope = businessScope;

    const updatedBrand = await BrandRepository.update(brand._id, updateData);

    void pushNotification({
      userId: req.user._id,
      organizationId: req.user.organization || null,
      brandId: updatedBrand._id,
      title: 'Brand Updated',
      message: `Brand configuration for "${updatedBrand.name}" has been updated.`,
      category: 'workspace',
      priority: 'INFO',
    }).catch((err) => logger.warn(`[BrandController] Notification failed: ${err.message}`));

    void sendBrandUpdatedEmail(req.user.email, req.user.name, updatedBrand.name).catch((emailErr) =>
      logger.error(`[BrandController] Brand updated email failed for ${req.user.email}: ${emailErr.message}`)
    );

    res.json({ success: true, data: updatedBrand });
  } catch (error) {
    next(error);
  }
};
