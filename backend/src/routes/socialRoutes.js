import express from 'express';
import protect from '../middleware/auth.js';
import {
  getBrandSocialMentions,
  syncBrandSocialChannels,
  createManualSocialMention,
} from '../controllers/socialController.js';

const router = express.Router();
router.use(protect);

router.get('/brand/:brandId', getBrandSocialMentions);
router.post('/brand/:brandId/sync', syncBrandSocialChannels);
router.post('/brand/:brandId/manual', createManualSocialMention);

export default router;
