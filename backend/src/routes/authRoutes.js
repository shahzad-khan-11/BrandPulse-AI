import express from 'express';
import {
  registerUser,
  loginUser,
  verifyOtp,
  resendOtp,
  getUserProfile,
  refreshTokens,
  logoutUser,
  verifyEmail,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js';
import protect from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  refreshTokenSchema,
  logoutSchema,
} from '../validators/authValidator.js';

const router = express.Router();

router.post('/register', authLimiter, validate(registerSchema), registerUser);
router.post('/login', authLimiter, validate(loginSchema), loginUser);
router.post('/verify-otp', authLimiter, verifyOtp);
router.post('/resend-otp', authLimiter, resendOtp);

router.post('/refresh', validate(refreshTokenSchema), refreshTokens);
router.post('/logout', validate(logoutSchema), logoutUser);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), verifyEmail);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);
router.get('/profile', protect, getUserProfile);

export default router;

