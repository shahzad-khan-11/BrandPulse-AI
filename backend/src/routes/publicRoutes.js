import express from 'express';
import rateLimit from 'express-rate-limit';
import { fetchPublicStats } from '../controllers/publicController.js';

const router = express.Router();

const publicStatsLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // Up to 60 public requests/minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many public stats requests. Please try again shortly.',
  },
});

router.get('/stats', publicStatsLimiter, fetchPublicStats);

export default router;
