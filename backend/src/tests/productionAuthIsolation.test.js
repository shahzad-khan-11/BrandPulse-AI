import assert from 'node:assert/strict';
import dns from 'node:dns';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import app from '../app.js';
import {
  registerUser,
  loginUser,
  forgotPassword,
  resetPassword,
  logoutUser,
  refreshTokens,
} from '../controllers/authController.js';
import { sendEmail as sendEmailWorkflow } from '../controllers/n8nWorkflowController.js';
import {
  isSmtpEnabled,
  resolveSmtpTarget,
  verifySmtpConnection,
  sendWelcomeEmail,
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
 * Verifies direct password + JWT authentication without OTP or email verification
 * across both development and production environments, while preserving bcrypt,
 * rate limiting, protected routes, and production SMTP isolation.
 */
const runTests = async () => {
  logger.info('Running direct auth & production SMTP isolation tests...');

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
  const origRefreshFindActive = RefreshTokenRepository.findActiveToken;
  const origRefreshRevoke = RefreshTokenRepository.revokeToken;
  const origSecurityCreate = SecurityEvent.create;
  const origModelUpdateOne = UserRepository.model.updateOne;

  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

  try {
    // 1. Environment switch matrix for optional SMTP
    {
      delete process.env.SMTP_ENABLED;
      process.env.NODE_ENV = 'development';
      assert.equal(isSmtpEnabled(), true, 'Local development must enable optional SMTP by default');

      process.env.NODE_ENV = 'production';
      assert.equal(isSmtpEnabled(), false, 'Production must disable SMTP by default');

      process.env.SMTP_ENABLED = 'true';
      process.env.NODE_ENV = 'production';
      assert.equal(
        isSmtpEnabled(),
        false,
        'NODE_ENV=production must never accidentally enable SMTP even if SMTP_ENABLED=true'
      );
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
      assert.equal(dnsLookupCalls, 0);

      const verified = await verifySmtpConnection();
      assert.equal(verified, false);

      const welcomeRes = await sendWelcomeEmail('user@example.com', 'User');
      assert.deepEqual(welcomeRes, { skipped: true, reason: 'SMTP_DISABLED' });

      const resetMailRes = await sendPasswordResetEmail('user@example.com', 'rst123');
      assert.deepEqual(resetMailRes, { skipped: true, reason: 'SMTP_DISABLED' });

      assert.equal(transportCalls, 0);
      assert.equal(dnsLookupCalls, 0);
    }

    // 3. Direct registration & login without OTP in BOTH development and production
    for (const mode of ['production', 'development']) {
      process.env.NODE_ENV = mode;
      if (mode === 'production') {
        process.env.SMTP_ENABLED = 'false';
      } else {
        delete process.env.SMTP_ENABLED;
      }

      // Even in development with SMTP enabled, createTransport must never be touched during register/login
      nodemailer.createTransport = () => {
        throw new Error('Auth register/login must never invoke SMTP');
      };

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
        assert.equal(validationErr, undefined, 'User document must validate cleanly');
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

      // 3a. Register new user with company name & password (no OTP, no SMTP)
      const regReq = createMockReq({
        name: 'Direct User',
        email: 'direct+tag@company.tech',
        password: 'Password123!',
        orgName: 'Direct Corp',
      });
      const regRes = createMockRes();
      await registerUser(regReq, regRes, (err) => {
        throw err;
      });

      assert.equal(regRes.statusCode, 201);
      assert.equal(regRes.body.success, true);
      assert.equal(regRes.body.user.isVerified, true);
      assert.equal(regRes.body.user.company, 'Direct Corp');
      assert.equal(regRes.body.user.organization?.name, 'Direct Corp');
      assert.equal(orgsCreated.length, 1);
      assert.equal(
        jwt.verify(regRes.body.accessToken, process.env.JWT_SECRET).id,
        regRes.body.user.id.toString()
      );
      assert.equal(JSON.stringify(regRes.body).includes('verificationToken'), false);

      // 3b. Duplicate email rejected with 400
      const dupRes = createMockRes();
      await registerUser(regReq, dupRes, (err) => {
        throw err;
      });
      assert.equal(dupRes.statusCode, 400);

      // 3c. Direct login via email + password + JWT (no OTP in dev or prod)
      const loginRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'direct+tag@company.tech', password: 'Password123!' }),
        loginRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(loginRes.statusCode, 200);
      assert.equal(loginRes.body.success, true);
      assert.equal(loginRes.body.requiresOtp, undefined);
      assert.ok(loginRes.body.accessToken);
      assert.ok(loginRes.body.refreshToken);

      // 3d. Existing legacy user with isVerified: false logs in directly without OTP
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

      const legacyLoginRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'legacy@example.com', password: 'ExistingPass123!' }),
        legacyLoginRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(legacyLoginRes.statusCode, 200);
      assert.equal(legacyLoginRes.body.success, true);
      assert.equal(legacyLoginRes.body.requiresOtp, undefined);
      assert.ok(legacyLoginRes.body.accessToken);

      // 3e. Wrong password rejected with 401
      const badLoginRes = createMockRes();
      await loginUser(
        createMockReq({ email: 'legacy@example.com', password: 'WrongPassword' }),
        badLoginRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(badLoginRes.statusCode, 401);

      // 3f. Refresh token rotation & logout revocation
      const refreshRes = createMockRes();
      await refreshTokens(
        createMockReq({ token: loginRes.body.refreshToken }),
        refreshRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(refreshRes.statusCode, 200);
      assert.ok(refreshRes.body.accessToken);
      assert.ok(refreshRes.body.refreshToken);
      assert.notEqual(refreshRes.body.refreshToken, loginRes.body.refreshToken);

      const logoutRes = createMockRes();
      await logoutUser(
        createMockReq({ token: refreshRes.body.refreshToken }),
        logoutRes,
        (err) => {
          throw err;
        }
      );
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
    }

    // 4. Verify OTP & email verification endpoints are removed from router
    assert.equal(findRouteLayer(app._router.stack, '/api/auth/verify-otp', 'post'), null);
    assert.equal(findRouteLayer(app._router.stack, '/api/auth/resend-otp', 'post'), null);
    assert.equal(findRouteLayer(app._router.stack, '/api/auth/verify-email', 'post'), null);

    const loginRoute = findRouteLayer(app._router.stack, '/api/auth/login', 'post');
    assert.ok(loginRoute, '/api/auth/login route must exist');
    assert.ok(loginRoute.stack.length >= 3, 'Login route must include rate limiter + validation + controller');

    // 5. Security check: forgot/reset password remain disabled (503) in production without insecure bypass
    process.env.NODE_ENV = 'production';
    process.env.SMTP_ENABLED = 'false';

    const fpRes = createMockRes();
    await forgotPassword(createMockReq({ email: 'prod@example.com' }), fpRes, (e) => {
      throw e;
    });
    assert.equal(fpRes.statusCode, 503);
    assert.equal(fpRes.body.code, 'EMAIL_SERVICE_UNAVAILABLE');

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

    const readinessRoute = findRouteLayer(app._router.stack, '/health/readiness', 'get');
    assert.ok(readinessRoute, '/health/readiness route must exist');
    const readinessRes = createMockRes();
    readinessRoute.stack[0].handle(createMockReq(), readinessRes);
    assert.equal(readinessRes.statusCode, 503);
    assert.deepEqual(readinessRes.body.smtp, {
      enabled: false,
      configured: false,
      mode: 'disabled',
    });

    logger.info('✅ ALL direct auth & production SMTP isolation tests passed!');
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
    SecurityEvent.create = origSecurityCreate;
    UserRepository.model.updateOne = origModelUpdateOne;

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
