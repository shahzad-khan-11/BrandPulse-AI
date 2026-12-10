import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import UserRepository from '../repositories/UserRepository.js';
import RefreshTokenRepository from '../repositories/RefreshTokenRepository.js';
import RoleRepository from '../repositories/RoleRepository.js';
import OrganizationRepository from '../repositories/OrganizationRepository.js';
import { isSmtpEnabled, sendPasswordResetEmail, sendPasswordResetSuccessEmail } from '../services/emailService.js';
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

const issueLoginSession = async (user, req) => {
  const accessToken = generateAccessToken(user._id);
  const refreshToken = await generateRefreshToken(user._id);

  await SecurityEvent.create({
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

// @desc    Register a new user (direct password + JWT, no OTP or email verification)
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

    // 1. Create organization only when a company/organization name is explicitly provided
    const rawCompanyName = orgName ?? companyName ?? company;
    const trimmedOrgName = typeof rawCompanyName === 'string' ? rawCompanyName.trim() : '';
    let organization = null;

    if (trimmedOrgName) {
      const baseSlug =
        trimmedOrgName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'org';
      organization = await OrganizationRepository.create({
        name: trimmedOrgName,
        slug: `${baseSlug}-${Math.floor(Math.random() * 10000)}`,
      });
    }

    // 2. Fetch default role (user role)
    let roleRef = null;
    const defaultRole = await RoleRepository.findByName('user');
    if (defaultRole) {
      roleRef = defaultRole._id;
    }

    // 3. Create user directly without OTP or email verification dependencies
    const user = await UserRepository.create({
      name,
      email: normalizedEmail,
      password,
      role: 'user',
      roleRef,
      ...(trimmedOrgName ? { company: trimmedOrgName } : {}),
      ...(organization ? { organization: organization._id } : {}),
      isVerified: true,
    });

    // 4. Generate session tokens immediately
    const accessToken = generateAccessToken(user._id);
    const refreshToken = await generateRefreshToken(user._id);

    res.status(201).json({
      success: true,
      accessToken,
      refreshToken,
      user: serializeAuthUser(user, organization),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user directly with email and password (JWT session, no OTP)
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res, next) => {
  const { email, password } = req.body;

  try {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const user = await UserRepository.findByEmail(normalizedEmail, true, 'organization');
    if (!user || !(await user.matchPassword(password))) {
      // Log failed attempt
      await SecurityEvent.create({
        email: normalizedEmail,
        eventType: 'LOGIN_ATTEMPT',
        status: 'FAILED',
        userAgent: req.headers['user-agent'] || '',
        ipAddress: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      }).catch(err => logger.error(`Security logging error: ${err.message}`));

      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const loginTimestamp = new Date();
    user.lastLogin = loginTimestamp;
    if (UserRepository.model?.updateOne) {
      await UserRepository.model
        .updateOne({ _id: user._id }, { $set: { lastLogin: loginTimestamp } })
        .catch((err) => logger.warn(`[AuthController] Failed updating lastLogin: ${err.message}`));
    }

    const sessionPayload = await issueLoginSession(user, req);
    return res.json(sessionPayload);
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
