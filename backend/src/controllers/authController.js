import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import UserRepository from '../repositories/UserRepository.js';
import RefreshTokenRepository from '../repositories/RefreshTokenRepository.js';
import RoleRepository from '../repositories/RoleRepository.js';
import OrganizationRepository from '../repositories/OrganizationRepository.js';
import {
  isSmtpEnabled,
  isLoginOtpEnabled,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendPasswordResetSuccessEmail,
  sendEmailVerifiedEmail,
  sendLoginOtpEmail,
} from '../services/emailService.js';
import { pushNotification } from '../services/notificationService.js';
import SecurityEvent from '../models/SecurityEvent.js';
import logger from '../config/logger.js';

// JWT Generation Helpers
const generateAccessToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '15m', // Access token expires in 15 minutes (rotation practice)
  });
};

const generateRefreshToken = async (userId) => {
  const token = crypto.randomBytes(40).toString('hex');
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // Refresh token valid for 7 days

  await RefreshTokenRepository.create({
    user: userId,
    token,
    expiresAt,
  });

  return token;
};

const serializeAuthUser = (user, organizationOverride = null) => {
  const org = organizationOverride || user.organization;
  return {
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    ...(user.username ? { username: user.username } : {}),
    ...(user.company ? { company: user.company } : {}),
    ...(user.profileImage ? { profileImage: user.profileImage } : {}),
    ...(user.lastLogin ? { lastLogin: user.lastLogin } : {}),
    ...(org && typeof org === 'object' && org.name
      ? {
          organization: {
            _id: org._id,
            name: org.name,
            slug: org.slug,
          },
        }
      : {}),
  };
};

let cachedProdDefaultRoleId = null;

const getDefaultUserRoleId = async () => {
  if (process.env.NODE_ENV === 'production' && cachedProdDefaultRoleId) {
    return cachedProdDefaultRoleId;
  }
  const defaultRole = await RoleRepository.findByName('user');
  const roleId = defaultRole?._id || null;
  if (process.env.NODE_ENV === 'production' && roleId) {
    cachedProdDefaultRoleId = roleId;
  }
  return roleId;
};

const issueLoginSession = async (user, req) => {
  const accessToken = generateAccessToken(user._id);
  const refreshToken = await generateRefreshToken(user._id);

  // Record security audit event asynchronously so login response is not blocked
  void SecurityEvent.create({
    user: user._id,
    email: user.email,
    eventType: 'LOGIN_SUCCESS',
    status: 'SUCCESS',
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '127.0.0.1',
  }).catch((err) => logger.error(`Security logging error: ${err.message}`));

  return {
    success: true,
    accessToken,
    refreshToken,
    user: serializeAuthUser(user),
  };
};

// @desc    Register a new user (works without SMTP in production; preserves optional local email flow)
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res, next) => {
  const { name, email, password, orgName, companyName, company } = req.body;

  try {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const userExists = await UserRepository.findByEmail(normalizedEmail);
    if (userExists) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    // 1. Resolve organization (only when provided) and default user role in parallel
    const rawCompanyName = orgName ?? companyName ?? company;
    const trimmedOrgName = typeof rawCompanyName === 'string' ? rawCompanyName.trim() : '';

    const createOrgPromise = trimmedOrgName
      ? (() => {
          const baseSlug =
            trimmedOrgName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '') || 'org';
          return OrganizationRepository.create({
            name: trimmedOrgName,
            slug: `${baseSlug}-${Math.floor(Math.random() * 10000)}`,
          });
        })()
      : Promise.resolve(null);

    const [organization, roleRef] = await Promise.all([
      createOrgPromise,
      getDefaultUserRoleId(),
    ]);

    const emailDeliveryEnabled = isSmtpEnabled();
    const verificationToken = emailDeliveryEnabled ? crypto.randomBytes(30).toString('hex') : undefined;

    // 2. Create user (verified immediately when email verification is disabled in production)
    const user = await UserRepository.create({
      name,
      email: normalizedEmail,
      password,
      role: 'user',
      roleRef,
      ...(trimmedOrgName ? { company: trimmedOrgName } : {}),
      ...(organization ? { organization: organization._id } : {}),
      ...(verificationToken ? { verificationToken } : {}),
      isVerified: !emailDeliveryEnabled,
    });

    // 3. Send optional welcome & verification emails only in local dev when SMTP credentials exist
    if (emailDeliveryEnabled && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      void Promise.allSettled([
        sendWelcomeEmail(user.email, user.name),
        sendVerificationEmail(user.email, verificationToken),
      ]).then((results) => {
        results.forEach((r) => {
          if (r.status === 'rejected') {
            logger.error(`[AuthController] Registration email failed for ${user.email}: ${r.reason?.message}`);
          }
        });
      });
    }

    // 4. Generate session tokens immediately
    const accessToken = generateAccessToken(user._id);
    const refreshToken = await generateRefreshToken(user._id);

    res.status(201).json({
      success: true,
      accessToken,
      refreshToken,
      ...(!emailDeliveryEnabled
        ? {
            emailDeliveryEnabled: false,
            message: 'Account created successfully. Your workspace is ready with password sign-in.',
          }
        : {}),
      user: serializeAuthUser(user, organization),
    });
  } catch (error) {
    next(error);
  }
};

// Helper to hash OTP codes safely
const hashOtp = (otp) => crypto.createHash('sha256').update(otp).digest('hex');

// @desc    Authenticate user credentials (direct JWT in production; optional OTP in local dev)
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res, next) => {
  const { email, password } = req.body;

  try {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const user = await UserRepository.findByEmail(normalizedEmail, true, 'organization');
    if (!user || !(await user.matchPassword(password))) {
      void SecurityEvent.create({
        email: normalizedEmail,
        eventType: 'LOGIN_ATTEMPT',
        status: 'FAILED',
        userAgent: req.headers['user-agent'] || '',
        ipAddress: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      }).catch((err) => logger.error(`Security logging error: ${err.message}`));

      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Production / non-OTP mode: authenticate directly with password + JWT without blocking on SMTP
    if (!isLoginOtpEnabled()) {
      const loginTimestamp = new Date();
      user.lastLogin = loginTimestamp;
      if (UserRepository.model?.updateOne) {
        void UserRepository.model
          .updateOne({ _id: user._id }, { $set: { lastLogin: loginTimestamp } })
          .catch((err) => logger.warn(`[AuthController] Failed updating lastLogin: ${err.message}`));
      }

      const sessionPayload = await issueLoginSession(user, req);
      return res.json({
        ...sessionPayload,
        requiresOtp: false,
        emailDeliveryEnabled: isSmtpEnabled(),
      });
    }

    // Local development OTP flow (preserved)
    const plainOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashed = hashOtp(plainOtp);

    await UserRepository.model.findByIdAndUpdate(user._id, {
      loginOtp: hashed,
      loginOtpExpire: new Date(Date.now() + 5 * 60 * 1000),
      loginOtpAttempts: 0,
    });

    try {
      await sendLoginOtpEmail(user.email, user.name, plainOtp);
    } catch (emailErr) {
      logger.error(`[AuthController] OTP email delivery failed for ${user.email}: ${emailErr.message}`);
    }

    void SecurityEvent.create({
      user: user._id,
      email: user.email,
      eventType: 'OTP_SENT',
      status: 'SUCCESS',
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || '127.0.0.1',
    }).catch((err) => logger.error(`Security logging error: ${err.message}`));

    return res.json({
      success: true,
      requiresOtp: true,
      email: user.email,
      message: `A 6-digit verification code has been sent to ${user.email}.`,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify 6-digit Login OTP & complete authentication (local dev when OTP is enabled)
// @route   POST /api/auth/verify-otp
// @access  Public
export const verifyOtp = async (req, res, next) => {
  if (!isLoginOtpEnabled()) {
    return res.status(503).json({
      success: false,
      code: 'EMAIL_SERVICE_UNAVAILABLE',
      message: 'Email OTP verification is disabled in this environment. Please sign in with your email and password.',
    });
  }

  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ success: false, message: 'Email and OTP code are required' });
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await UserRepository.model
      .findOne({ email: normalizedEmail })
      .select('+loginOtp +loginOtpExpire +loginOtpAttempts')
      .populate('organization');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    if (!user.loginOtp || !user.loginOtpExpire || Date.now() > user.loginOtpExpire) {
      return res.status(400).json({ success: false, message: 'OTP code has expired. Please request a new code.' });
    }

    if (user.loginOtpAttempts >= 5) {
      user.loginOtp = undefined;
      user.loginOtpExpire = undefined;
      await user.save();
      return res.status(429).json({ success: false, message: 'Maximum OTP verification attempts exceeded. Please request a new code.' });
    }

    const hashedInput = hashOtp(otp);
    if (hashedInput !== user.loginOtp) {
      user.loginOtpAttempts = (user.loginOtpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ success: false, message: 'Invalid OTP code. Please check and try again.' });
    }

    user.loginOtp = undefined;
    user.loginOtpExpire = undefined;
    user.loginOtpAttempts = 0;
    user.lastLogin = new Date();
    await user.save();

    const sessionPayload = await issueLoginSession(user, req);
    return res.json(sessionPayload);
  } catch (error) {
    next(error);
  }
};

// @desc    Resend 6-digit Login OTP (local dev when OTP is enabled)
// @route   POST /api/auth/resend-otp
// @access  Public
export const resendOtp = async (req, res, next) => {
  if (!isLoginOtpEnabled()) {
    return res.status(503).json({
      success: false,
      code: 'EMAIL_SERVICE_UNAVAILABLE',
      message: 'Email OTP delivery is disabled in this environment. Please sign in with your email and password.',
    });
  }

  const { email } = req.body;
  if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await UserRepository.findByEmail(normalizedEmail);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const plainOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashed = hashOtp(plainOtp);

    await UserRepository.model.findByIdAndUpdate(user._id, {
      loginOtp: hashed,
      loginOtpExpire: new Date(Date.now() + 5 * 60 * 1000),
      loginOtpAttempts: 0,
    });

    try {
      await sendLoginOtpEmail(user.email, user.name, plainOtp);
    } catch (emailErr) {
      logger.error(`[AuthController] Resend OTP email failed for ${user.email}: ${emailErr.message}`);
    }

    return res.json({ success: true, message: `A new 6-digit OTP code has been sent to ${user.email}.` });
  } catch (error) {
    next(error);
  }
};


// @desc    Rotate access/refresh tokens
// @route   POST /api/auth/refresh
// @access  Public
export const refreshTokens = async (req, res, next) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ success: false, message: 'Refresh token is required' });
  }

  try {
    const activeTokenDoc = await RefreshTokenRepository.findActiveToken(token);
    if (!activeTokenDoc) {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    // Revoke current token (Token Rotation Practice)
    await RefreshTokenRepository.revokeToken(token);

    // Generate new pair
    const userId = activeTokenDoc.user;
    const newAccessToken = generateAccessToken(userId);
    const newRefreshToken = await generateRefreshToken(userId);

    res.json({
      success: true,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user (Revokes refresh token)
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = async (req, res, next) => {
  const { token } = req.body;

  try {
    if (token) {
      await RefreshTokenRepository.revokeToken(token);
    }
    res.json({ success: true, message: 'User logged out successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email address (local dev when SMTP is enabled)
// @route   POST /api/auth/verify-email
// @access  Public
export const verifyEmail = async (req, res, next) => {
  if (!isSmtpEnabled()) {
    return res.status(503).json({
      success: false,
      code: 'EMAIL_SERVICE_UNAVAILABLE',
      message: 'Email verification is currently unavailable in this environment.',
    });
  }

  const { token } = req.body;

  try {
    const user = await UserRepository.findOne({ verificationToken: token });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired verification token' });
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();

    try {
      await sendEmailVerifiedEmail(user.email, user.name);
    } catch (emailErr) {
      logger.error(`[AuthController] Email verified confirmation failed for ${user.email}: ${emailErr.message}`);
    }

    return res.json({ success: true, message: 'Email verified successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Forgot Password (Sends reset email when local SMTP is configured)
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res, next) => {
  if (!isSmtpEnabled()) {
    return res.status(503).json({
      success: false,
      code: 'EMAIL_SERVICE_UNAVAILABLE',
      message: 'Password reset emails are currently unavailable in this environment. Please contact your workspace administrator for assistance.',
    });
  }

  const { email } = req.body;

  try {
    const user = await UserRepository.findByEmail(email);
    if (!user) {
      // Return 200 even if user not found for security reasons
      return res.json({ 
        success: true, 
        message: 'If email exists, a password reset link has been sent'
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpire = Date.now() + 3600000; // 1 hour expiration
    await user.save();

    // Dispatch password reset email
    try {
      await sendPasswordResetEmail(user.email, resetToken);
    } catch (emailErr) {
      logger.error(`[AuthController] Password reset email failed for ${user.email}: ${emailErr.message}`);
    }

    res.json({ 
      success: true, 
      message: 'If email exists, a password reset link has been sent'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password using reset token
// @route   POST /api/auth/reset-password
// @access  Public
export const resetPassword = async (req, res, next) => {
  if (!isSmtpEnabled()) {
    return res.status(503).json({
      success: false,
      code: 'EMAIL_SERVICE_UNAVAILABLE',
      message: 'Password reset via email is currently unavailable in this environment. Please contact your workspace administrator for assistance.',
    });
  }

  const { token, password } = req.body;

  try {
    const user = await UserRepository.model.findOne({
      resetPasswordToken: token,
      resetPasswordExpire: { $gt: Date.now() },
    }).select('+password +resetPasswordToken +resetPasswordExpire');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    }

    user.password = password; // Hashed automatically on pre-save
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    // Send password reset success email and notification
    try {
      await sendPasswordResetSuccessEmail(user.email, user.name);
    } catch (emailErr) {
      logger.warn(`[AuthController] Password reset success email failed for ${user.email}: ${emailErr.message}`);
    }
    await pushNotification({
      userId: user._id,
      organizationId: user.organization,
      title: 'Password Changed',
      message: 'Your account password has been reset successfully.',
      category: 'authentication',
      priority: 'HIGH'
    });

    res.json({ success: true, message: 'Password has been reset successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get authenticated user profile
// @route   GET /api/auth/profile
// @access  Private
export const getUserProfile = async (req, res, next) => {
  try {
    const user = await UserRepository.findById(req.user._id, 'organization');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};
