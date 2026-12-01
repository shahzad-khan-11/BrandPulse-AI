import assert from 'node:assert/strict';
import net from 'node:net';
import mongoose from 'mongoose';
import {
  connect,
  disconnect,
  healthCheck,
  sanitizeMongoUri,
} from '../database/index.js';
import { requireDatabase } from '../middleware/checkDbConnection.js';
import {
  isTransientSmtpError,
  resolveSmtpTarget,
} from '../services/emailService.js';
import logger from '../config/logger.js';

const runTests = async () => {
  logger.info('Running MongoDB & SMTP network reliability tests...');

  // 1. Credential sanitization check
  {
    const sanitized = sanitizeMongoUri(
      'mongodb+srv://dbuser:supersecret@cluster0.example.mongodb.net/brandpulse?retryWrites=true'
    );
    assert.equal(sanitized.includes('supersecret'), false, 'Password must never appear in logs');
    assert.equal(sanitized.includes('dbuser'), false, 'Username must never appear in logs');
    assert.ok(sanitized.includes('***'), 'Sanitized URI must mask credentials');
  }

  // 2. Accurate healthCheck when disconnected
  {
    const health = healthCheck();
    assert.equal(health.status, 'DOWN');
    assert.equal(health.state, 'disconnected');
    assert.equal(health.readyState, 0);
    assert.equal(health.host, 'none');
  }

  // 3. requireDatabase middleware returns 503 when disconnected and calls next() when connected
  {
    let statusCode = null;
    let jsonBody = null;
    let nextCalled = false;

    const mockRes = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      },
    };

    requireDatabase({}, mockRes, () => {
      nextCalled = true;
    });
    assert.equal(statusCode, 503);
    assert.equal(jsonBody.code, 'DATABASE_DISCONNECTED');
    assert.equal(nextCalled, false);

    // Temporarily simulate readyState === 1
    const descriptor = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => 1,
    });
    try {
      let connectedNext = false;
      requireDatabase({}, mockRes, () => {
        connectedNext = true;
      });
      assert.equal(connectedNext, true);
    } finally {
      if (descriptor) {
        Object.defineProperty(mongoose.connection, 'readyState', descriptor);
      } else {
        delete mongoose.connection.readyState;
      }
    }
  }

  // 4. Duplicate connection guard & controlled exponential backoff scheduling
  {
    const origUri = process.env.MONGODB_URI;
    const origConnect = mongoose.connect;
    let connectCalls = 0;

    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27099/brandpulse-test';
    mongoose.connect = async (_uri, opts) => {
      connectCalls += 1;
      assert.equal(opts.family, 4, 'Mongoose must prefer IPv4 (family: 4)');
      assert.equal(opts.bufferCommands, false, 'Mongoose must disable buffering');
      await new Promise((r) => setTimeout(r, 40));
      throw new Error('Simulated transient network failure');
    };

    try {
      const [first, second] = await Promise.all([connect(), connect()]);
      assert.equal(first, false);
      assert.equal(second, false);
      assert.equal(connectCalls, 1, 'Concurrent connect() calls must be deduplicated');

      const health = healthCheck();
      assert.equal(health.status, 'DOWN');
      assert.ok(health.reconnectAttempts >= 1, 'Exponential backoff reconnect must be scheduled');
      assert.equal(health.lastError, 'Simulated transient network failure');
    } finally {
      await disconnect();
      mongoose.connect = origConnect;
      if (origUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = origUri;
    }
  }

  // 5. SMTP IPv4 resolution & transient error classification
  {
    const literalTarget = await resolveSmtpTarget('127.0.0.1');
    assert.equal(literalTarget.connectHost, '127.0.0.1');
    assert.equal(literalTarget.family, 4);

    assert.equal(isTransientSmtpError({ code: 'ENETUNREACH', message: 'connect ENETUNREACH' }), true);
    assert.equal(isTransientSmtpError({ code: 'ETIMEDOUT', message: 'timeout' }), true);
    assert.equal(isTransientSmtpError({ responseCode: 421, message: 'Service not available' }), true);
    assert.equal(isTransientSmtpError({ code: 'EAUTH', responseCode: 535, message: 'Invalid login' }), false);

    // Verify live IPv4 DNS resolution when network/DNS is available
    if (process.env.VERIFY_LIVE_DNS === 'true') {
      const gmailTarget = await resolveSmtpTarget('smtp.gmail.com');
      assert.equal(net.isIPv4(gmailTarget.connectHost), true, 'smtp.gmail.com must resolve to IPv4');
      assert.equal(gmailTarget.servername, 'smtp.gmail.com', 'TLS SNI servername must stay smtp.gmail.com');
    }
  }

  logger.info('✅ ALL MongoDB & SMTP network reliability tests passed!');
};

runTests().catch((err) => {
  logger.error('❌ networkReliability.test.js failed:', err);
  process.exit(1);
});
