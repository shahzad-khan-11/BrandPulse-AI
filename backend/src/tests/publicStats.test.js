import assert from 'node:assert/strict';
import logger from '../config/logger.js';
import {
  clearPublicStatsCache,
  getPublicStats,
  sanitizePublicAuthor,
  sanitizePublicText,
} from '../services/publicStatsService.js';
import { fetchPublicStats } from '../controllers/publicController.js';

const runTests = async () => {
  logger.info('Running publicStatsService & security sanitization tests...');

  // 1. PII & Secret Redaction Tests
  const leakedInput =
    'Contact admin@privatecorp.com or +91 9876543210 with token eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U at https://app.local/reset?token=secret123';
  const sanitized = sanitizePublicText(leakedInput, 300);
  assert.equal(sanitized.includes('admin@privatecorp.com'), false, 'Email must be redacted');
  assert.equal(sanitized.includes('9876543210'), false, 'Phone must be redacted');
  assert.equal(sanitized.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'), false, 'JWT must be redacted');
  assert.equal(sanitized.includes('token=secret123'), false, 'Query token must be stripped');

  assert.equal(sanitizePublicAuthor('Priya Verma', 'twitter'), 'Priya V.');
  assert.equal(sanitizePublicAuthor('@rahul_tech', 'x'), '@ra***h');
  assert.equal(sanitizePublicAuthor('Wall Street Journal', 'news'), 'Wall Street Journal');
  assert.equal(sanitizePublicAuthor('user@company.com', 'reddit'), 'Public Contributor');

  // 2. Empty Public Dataset Security Test (Private records ignored via query filter)
  clearPublicStatsCache();
  let capturedOrgQuery = null;
  let capturedBrandQuery = null;
  let capturedMentionFilters = [];

  const emptyDeps = {
    Organization: {
      find: (query) => {
        capturedOrgQuery = query;
        return {
          select: () => ({
            lean: async () => [],
          }),
        };
      },
    },
    Brand: {
      find: (query) => {
        capturedBrandQuery = query;
        return {
          select: () => ({
            lean: async () => [],
          }),
        };
      },
    },
    BrandMention: {
      aggregate: async (pipeline) => {
        capturedMentionFilters.push(pipeline[0]?.$match);
        return [];
      },
      find: (query) => {
        capturedMentionFilters.push(query);
        return {
          sort: () => ({
            limit: () => ({
              select: () => ({
                lean: async () => [],
              }),
            }),
          }),
        };
      },
    },
  };

  const emptyResult = await getPublicStats({ days: 30 }, emptyDeps);
  assert.equal(emptyResult.hasData, false);
  assert.equal(emptyResult.hasSufficientTrendHistory, false);
  assert.equal(emptyResult.totalMentions, 0);
  assert.equal(emptyResult.monitoredBrandsCount, 0);
  assert.equal(emptyResult.recentMentions.length, 0);
  assert.equal(emptyResult.sentimentTrends.length, 0);
  assert.deepEqual(capturedOrgQuery, { isDeleted: false, $or: [{ isPublic: true }] });
  assert.deepEqual(capturedBrandQuery, { isDeleted: false, $or: [{ isPublic: true }] });
  for (const mf of capturedMentionFilters) {
    assert.equal(mf.isDeleted, false);
    assert.deepEqual(mf.$or, [{ isPublic: true }], 'Must strictly scope mentions to isPublic: true');
  }

  // 3. Populated Public Dataset Aggregation & Caching + Field Whitelist Test
  clearPublicStatsCache();
  const publicBrandId = '507f1f77bcf86cd799439011';
  const populatedDeps = {
    Organization: {
      find: () => ({
        select: () => ({
          lean: async () => [{ _id: '507f1f77bcf86cd799439099' }],
        }),
      }),
    },
    Brand: {
      find: () => ({
        select: () => ({
          lean: async () => [
            { _id: publicBrandId, name: 'Public Showcase Audio', industry: 'Consumer Electronics' },
          ],
        }),
      }),
    },
    BrandMention: {
      aggregate: async (pipeline) => {
        const groupId = pipeline[1]?.$group?._id;
        if (groupId === '$sentiment') {
          return [
            { _id: 'positive', count: 8, earliest: new Date('2026-11-28T00:00:00Z'), latest: new Date('2026-11-30T12:00:00Z') },
            { _id: 'neutral', count: 2, earliest: new Date('2026-11-29T00:00:00Z'), latest: new Date('2026-11-30T00:00:00Z') },
            { _id: 'negative', count: 2, earliest: new Date('2026-11-28T10:00:00Z'), latest: new Date('2026-11-30T08:00:00Z') },
          ];
        }
        if (groupId === '$source') {
          return [
            { _id: 'news', positive: 5, neutral: 1, negative: 0, total: 6 },
            { _id: 'twitter', positive: 3, neutral: 1, negative: 2, total: 6 },
          ];
        }
        if (groupId && typeof groupId === 'object' && groupId.$dateToString) {
          return [
            { _id: '2026-11-28', positive: 4, neutral: 1, negative: 1, total: 6 },
            { _id: '2026-11-30', positive: 4, neutral: 1, negative: 1, total: 6 },
          ];
        }
        if (groupId === '$brand') {
          return [{ _id: publicBrandId, positive: 8, neutral: 2, negative: 2, total: 12 }];
        }
        if (groupId === '$aiAnalysis.keyThemes') {
          return [{ _id: 'Sound Clarity', mentions: 5, positive: 4, negative: 1 }];
        }
        return [];
      },
      find: () => ({
        sort: () => ({
          limit: () => ({
            select: () => ({
              lean: async () => [
                {
                  _id: 'secret_internal_id_should_not_leak',
                  source: 'twitter',
                  author: 'Aarav Sharma',
                  content: 'Loving Public Showcase Audio quality! Ping me at secret@gmail.com',
                  sentiment: 'positive',
                  publishedAt: new Date('2026-11-30T12:00:00Z'),
                  location: { city: 'Bengaluru', state: 'Karnataka' },
                  aiAnalysis: { keyThemes: ['Sound Clarity'] },
                },
              ],
            }),
          }),
        }),
      }),
    },
  };

  const firstStats = await getPublicStats({ days: 30 }, populatedDeps);
  assert.equal(firstStats.hasData, true);
  assert.equal(firstStats.hasSufficientTrendHistory, true);
  assert.equal(firstStats.totalMentions, 12);
  assert.equal(firstStats.positiveMentions, 8);
  assert.equal(firstStats.neutralMentions, 2);
  assert.equal(firstStats.negativeMentions, 2);
  assert.equal(firstStats.monitoredBrandsCount, 1);
  assert.equal(firstStats.cached, false);

  const jsonString = JSON.stringify(firstStats);
  assert.equal(jsonString.includes('secret_internal_id_should_not_leak'), false, 'Internal _id must never be serialized');
  assert.equal(jsonString.includes('secret@gmail.com'), false, 'Emails must never be serialized');
  assert.equal(firstStats.recentMentions[0].authorLabel, 'Aarav S.');

  // Verify Cache Hit & Days Bounding
  const secondStats = await getPublicStats({ days: 30 }, populatedDeps);
  assert.equal(secondStats.cached, true);
  const clampedStats = await getPublicStats({ days: 9999 }, populatedDeps);
  assert.equal(clampedStats.dateRange.days, 90);

  // Verify Controller serves cached stats cleanly with Cache-Control headers
  let statusSent = 0;
  let headerSet = {};
  let bodySent = null;
  await fetchPublicStats(
    { query: { days: '30' } },
    {
      set: (k, v) => {
        headerSet[k] = v;
      },
      status: (code) => {
        statusSent = code;
        return {
          json: (payload) => {
            bodySent = payload;
          },
        };
      },
    },
    (err) => {
      throw err;
    }
  );
  assert.equal(statusSent, 200);
  assert.equal(bodySent.success, true);
  assert.equal(bodySent.data.cached, true);
  assert.ok(headerSet['Cache-Control'].includes('public'));

  logger.info('All publicStatsService security, caching, and sanitization assertions passed!');
};

runTests().catch((err) => {
  logger.error(`publicStats.test.js failed: ${err.message}`);
  process.exit(1);
});
