import express from 'express';
import protect from '../middleware/auth.js';
import {
  getCompetitorComparison,
  addCompetitorBrand,
  syncCompetitorBrand,
  deleteCompetitorBrand,
} from '../controllers/competitorController.js';

const router = express.Router();
router.use(protect);

router.get('/brand/:brandId', getCompetitorComparison);
router.post('/brand/:brandId', addCompetitorBrand);
router.post('/:competitorId/sync', syncCompetitorBrand);
router.delete('/:competitorId', deleteCompetitorBrand);

export default router;
