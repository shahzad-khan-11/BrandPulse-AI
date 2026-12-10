import express from 'express';
import {
  handleAssistantQuery,
  listCopilotThreads,
  getCopilotThread,
  renameCopilotThread,
  deleteCopilotThread,
  clearCopilotThreads,
  submitCopilotFeedback,
  confirmCopilotAction,
  getBrandProactiveBriefing,
} from '../controllers/assistantController.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.post('/chat', handleAssistantQuery);
router.post('/actions/confirm', confirmCopilotAction);
router.get('/briefing/:brandId', getBrandProactiveBriefing);

router.get('/threads', listCopilotThreads);
router.delete('/threads', clearCopilotThreads);
router.get('/threads/:threadId', getCopilotThread);
router.patch('/threads/:threadId', renameCopilotThread);
router.delete('/threads/:threadId', deleteCopilotThread);
router.post('/threads/:threadId/feedback', submitCopilotFeedback);

export default router;
