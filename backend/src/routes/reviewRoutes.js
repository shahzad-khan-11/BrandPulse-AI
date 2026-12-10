import express from 'express';
import protect from '../middleware/auth.js';
import {
  getBrandReviews,
  linkBrandGooglePlace,
  importBrandFeedbackCsv,
  retryFeedbackAnalysis,
} from '../controllers/reviewController.js';

const router = express.Router();
router.use(protect);

router.get('/brand/:brandId', getBrandReviews);
router.post('/brand/:brandId/places-link', linkBrandGooglePlace);
router.post('/brand/:brandId/import-csv', importBrandFeedbackCsv);
router.post('/brand/:brandId/retry-analysis', retryFeedbackAnalysis);

export default router;
