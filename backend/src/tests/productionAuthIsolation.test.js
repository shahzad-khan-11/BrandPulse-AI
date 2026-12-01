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
} from '../controllers/authController.js';
import { sendEmail as sendEmailWorkflow } from '../controllers/n8nWorkflowController.js';
import {
  isSmtpEnabled,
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

/**
 * Verifies strict separation between local Gmail SMTP auth (unchanged)
 * and Render Free production auth (SMTP disabled, password + JWT login).
 */
const runTests = async () => {
  logger.info('Running local vs production auth & SMTP isolation tests...');

  const origEnv = {
    NODE_ENV: process.env.NODE_ENV,
    SMTP_ENABLED: process.env.SMTP_ENABLED,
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
  const origFindByIdAndUpdate = UserRepository.model.findByIdAndUpdate;
  const origModelFindOne = UserRepository.model.findOne;
  const origSecurityCreate = SecurityEvent.create;

  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

  try {
    // 1. Environment switch matrix
    {
      delete process.env.SMTP_ENABLED;
      process.env.NODE_ENV = 'development';
      assert.equal(isSmtpEnabled(), true, 'Local development must enable SMTP by default');

      process.env.NODE_ENV = 'production';
      assert.equal(isSmtpEnabled(), false, 'Production must disable SMTP by default');

      process.env.SMTP_ENABLED = 'false';
      process.env.NODE_ENV = 'development';
      assert.equal(isSmtpEnabled(), false, 'Explicit SMTP_ENABLED=false must disable SMTP');

      process.env.SMTP_ENABLED = 'true';
      process.env.NODE_ENV = 'production';
      assert.equal(
        isSmtpEnabled(),
        false,
        'NODE_ENV=production must never accidentally enable SMTP even if SMTP_ENABLED=true'
      );

      process.env.SMTP_ENABLED = 'true';
      process.env.NODE_ENV = 'development';
      assert.equal(isSmtpEnabled(), true, 'Local development with SMTP_ENABLED=true must enable SMTP');
    }

    // 2. Production mode: zero SMTP initialization, DNS lookup, verification, or retries
    {
      process.env.NODE_ENV = 'production';
      process.env.SMTP_ENABLED = 'false';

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
      assert.equal(dnsLookupCalls, 0, 'resolveSmtpTarget must skip DNS lookups in production');

      const verified = await verifySmtpConnection();
      assert.equal(verified, false);

      const otpRes = await sendLoginOtpEmail('user@example.com', 'User', '123456');
      assert.deepEqual(otpRes, { skipped: true, reason: 'SMTP_DISABLED' });

      const welcomeRes = await sendWelcomeEmail('user@example.com', 'User');
      assert.deepEqual(welcomeRes, { skipped: true, reason: 'SMTP_DISABLED' });

      const verifyMailRes = await sendVerificationEmail('user@example.com', 'tok123');
      assert.deepEqual(verifyMailRes, { skipped: true, reason: 'SMTP_DISABLED' });

      const resetMailRes = await sendPasswordResetEmail('user@example.com', 'rst123');
      assert.deepEqual(resetMailRes, { skipped: true, reason: 'SMTP_DISABLED' });

      assert.equal(transportCalls, 0, 'SMTP transporter must never initialize in production');
      assert.equal(dnsLookupCalls, 0, 'SMTP DNS resolution must never run in production');
    }

    // 3. Production registration, login (verified & unverified), OTP endpoints, and forgot-password
    {
      process.env.NODE_ENV = 'production';
      process.env.SMTP_ENABLED = 'false';

      const usersByEmail = new Map();
      const orgsCreated = [];

      SecurityEvent.create = async () => ({});
      RoleRepository.findByName = async () => ({
        _id: new mongoose.Types.ObjectId(),
        name: 'user',
      });
      RefreshTokenRepository.create = async () => ({});
      OrganizationRepository.create = async (data) => {
        const org = { _id: new mongoose.Types.ObjectId(), ...data };
        orgsCreated.push(org);
        return org;
      };
      UserRepository.findByEmail = async (email) => usersByEmail.get(email) || null;
      UserRepository.create = async (data) => {
        const doc = new User(data);
        const validationErr = doc.validateSync();
        assert.equal(validationErr, undefined, 'User document must validate cleanly');
        const bcrypt = (await import('bcryptjs')).default;
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(data.password, salt);
        const record = {
          _id: doc._id,
          name: doc.name,
          email: doc.email,
          role: doc.role,
          isVerified: doc.isVerified,
          organization: doc.organization,
          password: hashedPassword,
          matchPassword: (entered) => bcrypt.compare(entered, hashedPassword),
        };
        usersByEmail.set(record.email, record);
        return record;
      };

      // 3a. Register new production user with org isolation
      const regReq = createMockReq({
        name: 'Prod User',
        email: 'prod@example.com',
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
      assert.equal(regRes.body.user.isVerified, false, 'isVerified must remain false');
      assert.equal(orgsCreated.length, 1, 'Organization isolation must be preserved');
      assert.equal(
        jwt.verify(regRes.body.accessToken, process.env.JWT_SECRET).id,
        regRes.body.user.id.toString()
      );
      assert.equal(JSON.stringify(regRes.body).includes('verificationToken'), false);

      // 3b. New unverified user logs in via email + password + JWT (no OTP)
      const loginNewRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'prod@example.com', password: 'Password123!' }),
        loginNewRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(loginNewRes.statusCode, 200);
      assert.equal(loginNewRes.body.success, true);
      assert.equal(loginNewRes.body.requiresOtp, false);
      assert.equal(loginNewRes.body.user.isVerified, false);
      assert.ok(loginNewRes.body.accessToken);
      assert.ok(loginNewRes.body.refreshToken);

      // 3c. Existing verified user logs in via email + password + JWT (preserves isVerified: true)
      const bcrypt = (await import('bcryptjs')).default;
      const verifiedHash = await bcrypt.hash('ExistingPass123!', 10);
      usersByEmail.set('verified@example.com', {
        _id: new mongoose.Types.ObjectId(),
        name: 'Existing Verified',
        email: 'verified@example.com',
        role: 'admin',
        isVerified: true,
        matchPassword: (entered) => bcrypt.compare(entered, verifiedHash),
      });

      const loginExistingRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'verified@example.com', password: 'ExistingPass123!' }),
        loginExistingRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(loginExistingRes.statusCode, 200);
      assert.equal(loginExistingRes.body.requiresOtp, false);
      assert.equal(loginExistingRes.body.user.isVerified, true);
      assert.ok(loginExistingRes.body.accessToken);

      // 3d. Wrong password still rejected with 401
      const badLoginRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'verified@example.com', password: 'WrongPassword' }),
        badLoginRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(badLoginRes.statusCode, 401);

      // 3e. verify-otp, resend-otp, forgot-password return honest 503
      const vOtpRes = createMockRes();
      await verifyOtp(createMockReq({ email: 'prod@example.com', otp: '123456' }), vOtpRes, (e) => {
        throw e;
      });
      assert.equal(vOtpRes.statusCode, 503);
      assert.equal(vOtpRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');

      const rOtpRes = createMockRes();
      await resendOtp(createMockReq({ email: 'prod@example.com' }), rOtpRes, (e) => {
        throw e;
      });
      assert.equal(rOtpRes.statusCode, 503);
      assert.equal(rOtpRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');

      const fpRes = createMockRes();
      await forgotPassword(createMockReq({ email: 'prod@example.com' }), fpRes, (e) => {
        throw e;
      });
      assert.equal(fpRes.statusCode, 503);
      assert.equal(fpRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');
      assert.equal(fpRes.body.message.toLowerCase().includes('sent'), false);

      const veRes = createMockRes();
      await verifyEmail(createMockReq({ token: 'some-token' }), veRes, (e) => {
        throw e;
      });
      assert.equal(veRes.statusCode, 503);
      assert.equal(veRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');

      const rpRes = createMockRes();
      await resetPassword(
        createMockReq({ token: 'some-token', password: 'NewPassword123!' }),
        rpRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(rpRes.statusCode, 503);
      assert.equal(rpRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');

      const n8nEmailRes = createMockRes();
      await sendEmailWorkflow(
        createMockReq({ to: 'prod@example.com', subject: 'Test', html: '<p>Hi</p>' }),
        n8nEmailRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(n8nEmailRes.statusCode, 503);
      assert.equal(n8nEmailRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');

      // 3f. Express /health/readiness & /api/contact in production mode (no socket needed)
      const findRouteHandler = (routerStack, targetPath, method) => {
        for (const layer of routerStack) {
          if (layer.route && layer.route.path === targetPath && layer.route.methods[method]) {
            return layer.route.stack[0].handle;
          }
          if (layer.name === 'router' && layer.handle?.stack && layer.regexp?.test(targetPath)) {
            const subPath = targetPath.replace(/^\/api\/contact/, '') || '/';
            const nested = findRouteHandler(layer.handle.stack, subPath, method);
            if (nested) return nested;
          }
        }
        return null;
      };

      const readinessHandler = findRouteHandler(app._router.stack, '/health/readiness', 'get');
      assert.ok(readinessHandler, '/health/readiness route must exist');
      const readinessRes = createMockRes();
      readinessHandler(createMockReq(), readinessRes);
      assert.equal(readinessRes.statusCode, 503);
      assert.deepEqual(readinessRes.body.smtp, {
        enabled: false,
        configured: false,
        mode: 'disabled',
      });

      const contactHandler = findRouteHandler(app._router.stack, '/api/contact', 'post');
      assert.ok(contactHandler, 'POST /api/contact route must exist');
      const contactRes = createMockRes();
      await contactHandler(
        createMockReq({ name: 'Test', email: 't@example.com', message: 'Hi' }),
        contactRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(contactRes.statusCode, 503);
      assert.equal(contactRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');
    }

    // 4. Local development mode: SMTP OTP, forgot-password, and password reset preserved unchanged
    {
      process.env.NODE_ENV = 'development';
      delete process.env.SMTP_ENABLED;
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
      UserRepository.model.findOne = (query) => ({
        select: async () => {
          if (query.email === localUser.email) return localUser;
          if (
            query.resetPasswordToken &&
            query.resetPasswordToken === localUser.resetPasswordToken
          ) {
            return localUser;
          }
          return null;
        },
      });

      // 4a. Local login triggers OTP email and returns requiresOtp: true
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
      assert.ok(localUser.loginOtp, 'Local login must store hashed OTP');
      assert.equal(sentMessages.length, 1, 'Local login must dispatch OTP via Nodemailer');

      // Extract OTP from email subject solely for verifying verifyOtp flow in test
      const otpMatch = sentMessages[0].subject.match(/\[(\d{6})\]/);
      assert.ok(otpMatch, 'OTP email subject must contain 6-digit code');
      const expectedHash = crypto.createHash('sha256').update(otpMatch[1]).digest('hex');
      assert.equal(localUser.loginOtp, expectedHash);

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

      // 4b. Local forgotPassword + resetPassword flow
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
      assert.equal(sentMessages.length, 2, 'Local forgot-password must send reset email');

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
      assert.equal(sentMessages.length, 3, 'Local reset-password must send confirmation email');
    }

    logger.info('✅ ALL local & production auth/SMTP isolation tests passed!');
  } finally {
    nodemailer.createTransport = origCreateTransport;
    dns.promises.lookup = origDnsLookup;
    UserRepository.findByEmail = origFindByEmail;
    UserRepository.create = origUserCreate;
    OrganizationRepository.create = origOrgCreate;
    RoleRepository.findByName = origFindRole;
    RefreshTokenRepository.create = origRefreshCreate;
    UserRepository.model.findByIdAndUpdate = origFindByIdAndUpdate;
    UserRepository.model.findOne = origModelFindOne;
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
