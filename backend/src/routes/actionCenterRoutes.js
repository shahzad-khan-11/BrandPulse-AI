import express from 'express';
import protect from '../middleware/auth.js';
import {
  getBrandActionCenter,
  evaluateBrandIssues,
  updateIssueStatus,
  createActionTask,
  updateActionTask,
  deleteActionTask,
  updateBrandAlertRules,
} from '../controllers/actionCenterController.js';

const router = express.Router();
router.use(protect);

router.get('/brand/:brandId', getBrandActionCenter);
router.post('/brand/:brandId/evaluate', evaluateBrandIssues);
router.put('/brand/:brandId/rules', updateBrandAlertRules);
router.put('/issues/:issueId', updateIssueStatus);
router.post('/brand/:brandId/tasks', createActionTask);
router.put('/tasks/:taskId', updateActionTask);
router.delete('/tasks/:taskId', deleteActionTask);

export default router;
