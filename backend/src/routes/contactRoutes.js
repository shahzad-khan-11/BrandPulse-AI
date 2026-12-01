import express from 'express';
import { isSmtpEnabled, sendContactEmail } from '../services/emailService.js';
import logger from '../config/logger.js';

const router = express.Router();

// @desc    Submit Contact Form
// @route   POST /api/contact
// @access  Public
router.post('/', async (req, res, next) => {
  if (!isSmtpEnabled()) {
    return res.status(503).json({
      success: false,
      code: 'EMAIL_SERVICE_UNAVAILABLE',
      message: 'Email delivery is currently unavailable in this environment.',
    });
  }

  const { name, email, subject, message } = req.body;

  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: 'Name, email, and message are required' });
  }

  try {
    try {
      await sendContactEmail(name, email, subject || 'General Contact Form Query', message);
    } catch (err) {
      logger.error(`[ContactRoute] Contact email dispatch failed: ${err.message}`);
    }

    res.json({ success: true, message: 'Thank you for reaching out! Your message has been sent successfully.' });
  } catch (error) {
    next(error);
  }
});

export default router;
