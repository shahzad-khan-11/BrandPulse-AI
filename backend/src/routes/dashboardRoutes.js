import express from 'express';
import { getDashboardSummary, getBrandComparison } from '../controllers/dashboardController.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/stats', getDashboardSummary);
router.get('/comparison', getBrandComparison);

export default router;
