import express from 'express';
import {
  getNewsAndAnalysis,
  fetchLatestBrandNews,
  retryArticleAnalysis,
} from '../controllers/newsController.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, getNewsAndAnalysis);
router.post('/brand/:brandId/fetch', protect, fetchLatestBrandNews);
router.post('/brand/:brandId/articles/:articleId/retry-analysis', protect, retryArticleAnalysis);

export default router;
