import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import dns from 'node:dns';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import app from '../app.js';
import {
  registerUser,
  loginUser,
  verifyOtp,
  resendOtp,
  verifyEmail,
  forgotPassword,
  resetPassword,
  logoutUser,
  refreshTokens,
} from '../controllers/authController.js';
import { sendEmail as sendEmailWorkflow } from '../controllers/n8nWorkflowController.js';
import {
  isSmtpEnabled,
  isLoginOtpEnabled,
  resolveSmtpTarget,
  verifySmtpConnection,
  sendLoginOtpEmail,
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
} from '../services/emailService.js';
import UserRepository from '../repositories/UserRepository.js';
import OrganizationRepository from '../repositories/OrganizationRepository.js';
import RoleRepository from '../repositories/RoleRepository.js';
import RefreshTokenRepository from '../repositories/RefreshTokenRepository.js';
import SecurityEvent from '../models/SecurityEvent.js';
import User from '../models/User.js';
import logger from '../config/logger.js';

const createMockRes = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  },
});

const createMockReq = (body = {}) => ({
  body,
  headers: { 'user-agent': 'brandpulse-test-runner' },
  ip: '127.0.0.1',
});

const findRouteLayer = (routerStack, targetPath, method) => {
  for (const layer of routerStack) {
    if (layer.route && layer.route.path === targetPath && layer.route.methods[method]) {
      return layer.route;
    }
    if (layer.name === 'router' && layer.handle?.stack) {
      const prefix =
        layer.regexp?.source
          ?.replace('^\\/', '/')
          .replace('\\/?(?=\\/|$)', '')
          .replace(/\\\//g, '/') || '';
      if (prefix && targetPath.startsWith(prefix)) {
        const subPath = targetPath.slice(prefix.length) || '/';
        const nested = findRouteLayer(layer.handle.stack, subPath, method);
        if (nested) return nested;
      }
    }
  }
  return null;
};

/**
 * Verifies strict separation between local Gmail SMTP + OTP auth (preserved)
 * and production auth (OTP & SMTP disabled via environment variables, direct password + JWT login).
 */
const runTests = async () => {
  logger.info('Running local vs production auth, OTP & SMTP isolation tests...');

  const origEnv = {
    NODE_ENV: process.env.NODE_ENV,
    SMTP_ENABLED: process.env.SMTP_ENABLED,
    LOGIN_OTP_ENABLED: process.env.LOGIN_OTP_ENABLED,
    JWT_SECRET: process.env.JWT_SECRET,
    EMAIL_USER: process.env.EMAIL_USER,
    EMAIL_PASS: process.env.EMAIL_PASS,
  };

  const origCreateTransport = nodemailer.createTransport;
  const origDnsLookup = dns.promises.lookup;
  const origFindByEmail = UserRepository.findByEmail;
  const origUserCreate = UserRepository.create;
  const origOrgCreate = OrganizationRepository.create;
  const origFindRole = RoleRepository.findByName;
  const origRefreshCreate = RefreshTokenRepository.create;
  const origRefreshFindActive = RefreshTokenRepository.findActiveToken;
  const origRefreshRevoke = RefreshTokenRepository.revokeToken;
  const origFindByIdAndUpdate = UserRepository.model.findByIdAndUpdate;
  const origModelFindOne = UserRepository.model.findOne;
  const origModelUpdateOne = UserRepository.model.updateOne;
  const origSecurityCreate = SecurityEvent.create;

  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

  try {
    // 1. Environment switch matrix for SMTP & Login OTP
    {
      delete process.env.SMTP_ENABLED;
      delete process.env.LOGIN_OTP_ENABLED;
      process.env.NODE_ENV = 'development';
      process.env.EMAIL_USER = 'local@gmail.com';
      process.env.EMAIL_PASS = 'local-app-pass';
      assert.equal(isSmtpEnabled(), true, 'Local development must enable SMTP by default');
      assert.equal(isLoginOtpEnabled(), true, 'Local dev with SMTP creds must enable Login OTP');

      delete process.env.EMAIL_USER;
      delete process.env.EMAIL_PASS;
      assert.equal(isLoginOtpEnabled(), false, 'Local dev without SMTP creds must not hang on OTP');

      process.env.NODE_ENV = 'production';
      process.env.SMTP_ENABLED = 'true';
      process.env.LOGIN_OTP_ENABLED = 'true';
      process.env.EMAIL_USER = 'local@gmail.com';
      process.env.EMAIL_PASS = 'local-app-pass';
      assert.equal(isSmtpEnabled(), false, 'Production must disable SMTP');
      assert.equal(isLoginOtpEnabled(), false, 'Production must disable mandatory Login OTP');
    }

    // 2. Production mode: zero SMTP initialization or DNS lookups
    {
      process.env.NODE_ENV = 'production';
      process.env.SMTP_ENABLED = 'false';
      process.env.LOGIN_OTP_ENABLED = 'false';

      let transportCalls = 0;
      let dnsLookupCalls = 0;
      nodemailer.createTransport = () => {
        transportCalls += 1;
        throw new Error('createTransport must never be called in production');
      };
      dns.promises.lookup = async () => {
        dnsLookupCalls += 1;
        throw new Error('SMTP DNS lookup must never run in production');
      };

      const targetRes = await resolveSmtpTarget('smtp.gmail.com');
      assert.equal(targetRes.connectHost, 'smtp.gmail.com');
      assert.equal(dnsLookupCalls, 0);

      const verified = await verifySmtpConnection();
      assert.equal(verified, false);

      assert.deepEqual(await sendLoginOtpEmail('user@example.com', 'User', '123456'), {
        skipped: true,
        reason: 'SMTP_DISABLED',
      });
      assert.deepEqual(await sendWelcomeEmail('user@example.com', 'User'), {
        skipped: true,
        reason: 'SMTP_DISABLED',
      });
      assert.deepEqual(await sendVerificationEmail('user@example.com', 'tok123'), {
        skipped: true,
        reason: 'SMTP_DISABLED',
      });
      assert.deepEqual(await sendPasswordResetEmail('user@example.com', 'rst123'), {
        skipped: true,
        reason: 'SMTP_DISABLED',
      });

      assert.equal(transportCalls, 0);
      assert.equal(dnsLookupCalls, 0);
    }

    // 3. Production registration, direct login (without OTP), refresh, logout, and disabled OTP/email endpoints
    {
      process.env.NODE_ENV = 'production';
      process.env.SMTP_ENABLED = 'false';
      process.env.LOGIN_OTP_ENABLED = 'false';

      const usersByEmail = new Map();
      const orgsCreated = [];
      const refreshTokenStore = new Map();

      SecurityEvent.create = async () => ({});
      RoleRepository.findByName = async () => ({
        _id: new mongoose.Types.ObjectId(),
        name: 'user',
      });
      RefreshTokenRepository.create = async ({ user, token, expiresAt }) => {
        const record = { user, token, expiresAt, isRevoked: false };
        refreshTokenStore.set(token, record);
        return record;
      };
      RefreshTokenRepository.findActiveToken = async (token) => {
        const record = refreshTokenStore.get(token);
        return record && !record.isRevoked ? record : null;
      };
      RefreshTokenRepository.revokeToken = async (token) => {
        const record = refreshTokenStore.get(token);
        if (record) record.isRevoked = true;
        return record;
      };
      OrganizationRepository.create = async (data) => {
        const org = { _id: new mongoose.Types.ObjectId(), ...data };
        orgsCreated.push(org);
        return org;
      };
      UserRepository.model.updateOne = async () => ({ acknowledged: true });
      UserRepository.findByEmail = async (email) =>
        usersByEmail.get(String(email || '').trim().toLowerCase()) || null;
      UserRepository.create = async (data) => {
        const doc = new User(data);
        const validationErr = doc.validateSync();
        assert.equal(validationErr, undefined);
        const bcrypt = (await import('bcryptjs')).default;
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(data.password, salt);
        const linkedOrg = data.organization
          ? orgsCreated.find((o) => String(o._id) === String(data.organization))
          : undefined;
        const record = {
          _id: doc._id,
          name: doc.name,
          email: doc.email,
          role: doc.role,
          company: doc.company,
          isVerified: doc.isVerified,
          organization: linkedOrg,
          password: hashedPassword,
          matchPassword: (entered) => bcrypt.compare(entered, hashedPassword),
        };
        usersByEmail.set(record.email, record);
        return record;
      };

      const regReq = createMockReq({
        name: 'Prod User',
        email: 'prod+tag@company.tech',
        password: 'Password123!',
        orgName: 'Prod Org',
      });
      const regRes = createMockRes();
      await registerUser(regReq, regRes, (err) => {
        throw err;
      });

      assert.equal(regRes.statusCode, 201);
      assert.equal(regRes.body.success, true);
      assert.equal(regRes.body.emailDeliveryEnabled, false);
      assert.equal(regRes.body.user.isVerified, true);
      assert.equal(regRes.body.user.company, 'Prod Org');
      assert.equal(orgsCreated.length, 1);
      assert.equal(
        jwt.verify(regRes.body.accessToken, process.env.JWT_SECRET).id,
        regRes.body.user.id.toString()
      );

      // Duplicate email rejected with 400
      const dupRes = createMockRes();
      await registerUser(regReq, dupRes, (err) => {
        throw err;
      });
      assert.equal(dupRes.statusCode, 400);

      // Direct login without OTP
      const loginNewRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'prod+tag@company.tech', password: 'Password123!' }),
        loginNewRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(loginNewRes.statusCode, 200);
      assert.equal(loginNewRes.body.success, true);
      assert.equal(loginNewRes.body.requiresOtp, false);
      assert.ok(loginNewRes.body.accessToken);
      assert.ok(loginNewRes.body.refreshToken);

      // Existing legacy unverified user logs in directly without OTP
      const bcrypt = (await import('bcryptjs')).default;
      const legacyHash = await bcrypt.hash('ExistingPass123!', 10);
      usersByEmail.set('legacy@example.com', {
        _id: new mongoose.Types.ObjectId(),
        name: 'Legacy User',
        email: 'legacy@example.com',
        role: 'user',
        isVerified: false,
        matchPassword: (entered) => bcrypt.compare(entered, legacyHash),
      });

      const loginExistingRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'legacy@example.com', password: 'ExistingPass123!' }),
        loginExistingRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(loginExistingRes.statusCode, 200);
      assert.equal(loginExistingRes.body.requiresOtp, false);
      assert.ok(loginExistingRes.body.accessToken);

      // Wrong password rejected with 401
      const badLoginRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'legacy@example.com', password: 'WrongPassword' }),
        badLoginRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(badLoginRes.statusCode, 401);

      // Refresh rotation + logout revocation
      const refreshRes = createMockRes();
      await refreshTokens(
        createMockReq({ token: loginExistingRes.body.refreshToken }),
        refreshRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(refreshRes.statusCode, 200);
      assert.ok(refreshRes.body.accessToken);
      assert.notEqual(refreshRes.body.refreshToken, loginExistingRes.body.refreshToken);

      const logoutRes = createMockRes();
      await logoutUser(createMockReq({ token: refreshRes.body.refreshToken }), logoutRes, (err) => {
        throw err;
      });
      assert.equal(logoutRes.statusCode, 200);

      const reuseRevokedRes = createMockRes();
      await refreshTokens(
        createMockReq({ token: refreshRes.body.refreshToken }),
        reuseRevokedRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(reuseRevokedRes.statusCode, 401);

      // OTP & email-dependent endpoints return honest 503 in production
      const vOtpRes = createMockRes();
      await verifyOtp(createMockReq({ email: 'prod+tag@company.tech', otp: '123456' }), vOtpRes, (e) => {
        throw e;
      });
      assert.equal(vOtpRes.statusCode, 503);
      assert.equal(vOtpRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');

      const rOtpRes = createMockRes();
      await resendOtp(createMockReq({ email: 'prod+tag@company.tech' }), rOtpRes, (e) => {
        throw e;
      });
      assert.equal(rOtpRes.statusCode, 503);

      const fpRes = createMockRes();
      await forgotPassword(createMockReq({ email: 'prod+tag@company.tech' }), fpRes, (e) => {
        throw e;
      });
      assert.equal(fpRes.statusCode, 503);

      const veRes = createMockRes();
      await verifyEmail(createMockReq({ token: 'some-token' }), veRes, (e) => {
        throw e;
      });
      assert.equal(veRes.statusCode, 503);

      const rpRes = createMockRes();
      await resetPassword(
        createMockReq({ token: 'some-token', password: 'NewPassword123!' }),
        rpRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(rpRes.statusCode, 503);

      const n8nEmailRes = createMockRes();
      await sendEmailWorkflow(
        createMockReq({ to: 'prod@example.com', subject: 'Test', html: '<p>Hi</p>' }),
        n8nEmailRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(n8nEmailRes.statusCode, 503);

      const loginRoute = findRouteLayer(app._router.stack, '/api/auth/login', 'post');
      assert.ok(loginRoute, '/api/auth/login route must exist');
      assert.ok(loginRoute.stack.length >= 3, 'Login route must include authLimiter + validate + controller');
    }

    // 4. Local development mode: OTP login, verifyOtp, forgot-password, and reset-password preserved
    {
      process.env.NODE_ENV = 'development';
      delete process.env.SMTP_ENABLED;
      delete process.env.LOGIN_OTP_ENABLED;
      process.env.EMAIL_USER = 'local@gmail.com';
      process.env.EMAIL_PASS = 'local-app-password';

      const sentMessages = [];
      dns.promises.lookup = async (host) => ({ address: '127.0.0.1', family: 4, host });
      nodemailer.createTransport = () => ({
        sendMail: async (opts) => {
          sentMessages.push(opts);
          return { messageId: `<test-${sentMessages.length}@local>` };
        },
        verify: async () => true,
        close: () => {},
      });

      const bcrypt = (await import('bcryptjs')).default;
      const localHash = await bcrypt.hash('LocalPass123!', 10);
      const localUser = {
        _id: new mongoose.Types.ObjectId(),
        name: 'Local User',
        email: 'local@example.com',
        role: 'user',
        isVerified: true,
        password: localHash,
        matchPassword: (entered) => bcrypt.compare(entered, localHash),
        save: async function () {
          return this;
        },
      };

      UserRepository.findByEmail = async (email) =>
        email === localUser.email ? localUser : null;
      UserRepository.model.findByIdAndUpdate = async (_id, update) => {
        Object.assign(localUser, update);
        return localUser;
      };
      const mockQueryChain = (doc) => ({
        select: () => ({
          populate: async () => doc,
          then: (resolve) => resolve(doc),
        }),
      });
      UserRepository.model.findOne = (query) => {
        if (query.email === localUser.email) return mockQueryChain(localUser);
        if (query.resetPasswordToken && query.resetPasswordToken === localUser.resetPasswordToken) {
          return mockQueryChain(localUser);
        }
        return mockQueryChain(null);
      };

      const localLoginRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'local@example.com', password: 'LocalPass123!' }),
        localLoginRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(localLoginRes.statusCode, 200);
      assert.equal(localLoginRes.body.requiresOtp, true);
      assert.ok(localUser.loginOtp);
      assert.equal(sentMessages.length, 1);

      const otpMatch = sentMessages[0].subject.match(/\[(\d{6})\]/);
      assert.ok(otpMatch);
      assert.equal(localUser.loginOtp, crypto.createHash('sha256').update(otpMatch[1]).digest('hex'));

      const localVerifyRes = createMockRes();
      await verifyOtp(
        createMockReq({ email: 'local@example.com', otp: otpMatch[1] }),
        localVerifyRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(localVerifyRes.statusCode, 200);
      assert.ok(localVerifyRes.body.accessToken);
      assert.equal(localUser.loginOtp, undefined);

      const localFpRes = createMockRes();
      await forgotPassword(
        createMockReq({ email: 'local@example.com' }),
        localFpRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(localFpRes.statusCode, 200);
      assert.ok(localUser.resetPasswordToken);
      assert.equal(sentMessages.length, 2);

      const localResetRes = createMockRes();
      await resetPassword(
        createMockReq({ token: localUser.resetPasswordToken, password: 'NewLocalPass123!' }),
        localResetRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(localResetRes.statusCode, 200);
      assert.equal(localUser.resetPasswordToken, undefined);
      assert.equal(sentMessages.length, 3);
    }

    logger.info('✅ ALL local & production auth, OTP & SMTP isolation tests passed!');
  } finally {
    nodemailer.createTransport = origCreateTransport;
    dns.promises.lookup = origDnsLookup;
    UserRepository.findByEmail = origFindByEmail;
    UserRepository.create = origUserCreate;
    OrganizationRepository.create = origOrgCreate;
    RoleRepository.findByName = origFindRole;
    RefreshTokenRepository.create = origRefreshCreate;
    RefreshTokenRepository.findActiveToken = origRefreshFindActive;
    RefreshTokenRepository.revokeToken = origRefreshRevoke;
    UserRepository.model.findByIdAndUpdate = origFindByIdAndUpdate;
    UserRepository.model.findOne = origModelFindOne;
    UserRepository.model.updateOne = origModelUpdateOne;
    SecurityEvent.create = origSecurityCreate;

    for (const [key, val] of Object.entries(origEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  }
};

runTests().catch((err) => {
  logger.error('❌ productionAuthIsolation.test.js failed:', err);
  process.exit(1);
});
