import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import validate from '../middleware/validate.js';
import { registerSchema } from '../validators/authValidator.js';
import { registerUser } from '../controllers/authController.js';
import UserRepository from '../repositories/UserRepository.js';
import OrganizationRepository from '../repositories/OrganizationRepository.js';
import RoleRepository from '../repositories/RoleRepository.js';
import RefreshTokenRepository from '../repositories/RefreshTokenRepository.js';
import User from '../models/User.js';
import { buildTenantScope } from '../utils/tenantScope.js';
import logger from '../config/logger.js';

const createMockRes = () => {
  const res = {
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
  };
  return res;
};

const runValidate = (schema, body) =>
  new Promise((resolve) => {
    const req = { body };
    const res = createMockRes();
    validate(schema)(req, res, () => resolve({ passed: true, req, res }));
    if (res.body) resolve({ passed: false, req, res });
  });

const runTests = async () => {
  logger.info('Running optional organization registration & tenant scope tests...');

  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

  // 1. Zod Validation Tests (registerSchema)
  {
    const withoutOrg = await runValidate(registerSchema, {
      name: 'Alex Morgan',
      email: 'alex@example.com',
      password: 'password123',
    });
    assert.equal(withoutOrg.passed, true, 'Registration without orgName should pass validation');
    assert.equal(withoutOrg.req.body.orgName, undefined);

    const emptyOrg = await runValidate(registerSchema, {
      name: 'Alex Morgan',
      email: 'alex@example.com',
      orgName: '   ',
      password: 'password123',
    });
    assert.equal(emptyOrg.passed, true, 'Registration with whitespace orgName should pass validation');
    assert.equal(emptyOrg.req.body.orgName, '');

    const withOrg = await runValidate(registerSchema, {
      name: 'Alex Morgan',
      email: 'alex@example.com',
      orgName: '  Acme Corporation  ',
      password: 'password123',
    });
    assert.equal(withOrg.passed, true, 'Registration with orgName should pass validation');
    assert.equal(withOrg.req.body.orgName, 'Acme Corporation');

    const shortPassword = await runValidate(registerSchema, {
      name: 'Alex Morgan',
      email: 'alex@example.com',
      password: '12345',
    });
    assert.equal(shortPassword.passed, false, 'Password under 6 chars must still be rejected');
  }

  // 2. Mongoose User Model Schema Compatibility (organization optional)
  {
    const userWithoutOrg = new User({
      name: 'Personal User',
      email: 'personal@example.com',
      password: 'password123',
    });
    const validationErr = userWithoutOrg.validateSync();
    assert.equal(validationErr, undefined, 'User model must allow missing organization');
    assert.equal(userWithoutOrg.organization, undefined);
  }

  // 3. Controller Behavior Tests (mocked repositories)
  const origFindByEmail = UserRepository.findByEmail;
  const origUserCreate = UserRepository.create;
  const origOrgCreate = OrganizationRepository.create;
  const origFindRole = RoleRepository.findByName;
  const origRefreshCreate = RefreshTokenRepository.create;

  try {
    let orgCreateCalls = [];
    let userCreatePayloads = [];

    UserRepository.findByEmail = async () => null;
    RoleRepository.findByName = async () => ({ _id: new mongoose.Types.ObjectId(), name: 'user' });
    RefreshTokenRepository.create = async () => ({});
    OrganizationRepository.create = async (data) => {
      orgCreateCalls.push(data);
      return {
        _id: new mongoose.Types.ObjectId(),
        name: data.name,
        slug: data.slug,
      };
    };
    UserRepository.create = async (data) => {
      userCreatePayloads.push(data);
      return {
        _id: new mongoose.Types.ObjectId(),
        name: data.name,
        email: data.email,
        role: data.role,
        isVerified: data.isVerified,
        organization: data.organization,
      };
    };

    // Scenario A: Register WITHOUT organization name (omitted)
    {
      const req = {
        body: {
          name: 'Personal User',
          email: 'personal@example.com',
          password: 'password123',
        },
      };
      const res = createMockRes();
      await registerUser(req, res, (err) => {
        throw err;
      });

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.accessToken, 'Should return accessToken');
      assert.ok(res.body.refreshToken, 'Should return refreshToken');
      assert.equal(orgCreateCalls.length, 0, 'Must NOT create an organization when orgName is omitted');
      assert.equal(userCreatePayloads[0].organization, undefined, 'User must have no organization');
      assert.equal(res.body.user.organization, undefined);
    }

    // Scenario B: Register WITH empty/whitespace organization name
    {
      const req = {
        body: {
          name: 'Personal User 2',
          email: 'personal2@example.com',
          password: 'password123',
          orgName: '   ',
        },
      };
      const res = createMockRes();
      await registerUser(req, res, (err) => {
        throw err;
      });

      assert.equal(res.statusCode, 201);
      assert.equal(orgCreateCalls.length, 0, 'Must NOT create an organization for empty orgName');
      assert.equal(userCreatePayloads[1].organization, undefined);
    }

    // Scenario C: Register WITH an organization name
    {
      const req = {
        body: {
          name: 'Org Admin',
          email: 'admin@acme.com',
          password: 'password123',
          orgName: 'Acme Corporation',
        },
      };
      const res = createMockRes();
      await registerUser(req, res, (err) => {
        throw err;
      });

      assert.equal(res.statusCode, 201);
      assert.equal(orgCreateCalls.length, 1, 'Must create organization when orgName is provided');
      assert.equal(orgCreateCalls[0].name, 'Acme Corporation');
      assert.ok(userCreatePayloads[2].organization, 'User must link to created organization');
      assert.equal(res.body.user.organization?.name, 'Acme Corporation');
    }
  } finally {
    UserRepository.findByEmail = origFindByEmail;
    UserRepository.create = origUserCreate;
    OrganizationRepository.create = origOrgCreate;
    RoleRepository.findByName = origFindRole;
    RefreshTokenRepository.create = origRefreshCreate;
  }

  // 4. Tenant Isolation Scope Helper Tests
  {
    const orgId = new mongoose.Types.ObjectId();
    const userWithOrg = { _id: new mongoose.Types.ObjectId(), organization: orgId };
    const orgScope = buildTenantScope(userWithOrg, { _id: 'brand-1' });
    assert.deepEqual(orgScope, { _id: 'brand-1', organization: orgId });

    const personalUserId = new mongoose.Types.ObjectId();
    const userWithoutOrg = { _id: personalUserId, organization: null };
    const personalScope = buildTenantScope(userWithoutOrg, { _id: 'brand-2' });
    assert.equal(personalScope._id, 'brand-2');
    assert.equal(personalScope.createdBy, personalUserId);
    assert.deepEqual(personalScope.$or, [
      { organization: null },
      { organization: { $exists: false } },
    ]);
  }

  logger.info('✅ ALL optional organization & isolation tests passed!');
};

runTests().catch((err) => {
  logger.error('❌ optionalOrgAuth.test.js failed:', err);
  process.exit(1);
});
