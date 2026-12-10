import express from 'express';
import {
  createBrand,
  getBrands,
  getBrandById,
  deleteBrand,
  updateBrand,
  getProvidersStatus,
  searchPlacesForBrandIdentity,
  triggerBrandMonitoring,
  getBrandMonitoringJobs,
} from '../controllers/brandController.js';
import protect from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { createBrandSchema } from '../validators/brandValidator.js';

const router = express.Router();

router.use(protect);

router.get('/providers/status', getProvidersStatus);
router.get('/places/search', searchPlacesForBrandIdentity);

router
  .route('/')
  .post(validate(createBrandSchema), createBrand)
  .get(getBrands);

router.post('/:id/monitor', triggerBrandMonitoring);
router.get('/:id/jobs', getBrandMonitoringJobs);

router
  .route('/:id')
  .get(getBrandById)
  .put(updateBrand)
  .delete(deleteBrand);

export default router;
