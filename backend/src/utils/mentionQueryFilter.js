/**
 * Shared real-data query filter helpers.
 * Excludes soft-deleted records, explicit isDemo=true records, dataSource='demo',
 * and legacy seed templates referencing https://example.com/ without deleting existing DB rows.
 */

export const LEGACY_DEMO_URL_REGEX = /^https?:\/\/example\.com\//i;

export const REAL_MENTION_CONDITIONS = {
  isDeleted: { $ne: true },
  isDemo: { $ne: true },
  dataSource: { $ne: 'demo' },
  url: { $not: LEGACY_DEMO_URL_REGEX },
};

/**
 * Merges base BrandMention query filters with strict real-data exclusion constraints.
 *
 * @param {object} [baseFilter={}] Base query criteria
 * @returns {object} Combined MongoDB query filter
 */
export const buildRealMentionFilter = (baseFilter = {}) => {
  const merged = { ...baseFilter };

  if (merged.isDeleted === undefined) {
    merged.isDeleted = REAL_MENTION_CONDITIONS.isDeleted;
  }
  if (merged.isDemo === undefined) {
    merged.isDemo = REAL_MENTION_CONDITIONS.isDemo;
  }
  if (merged.dataSource === undefined) {
    merged.dataSource = REAL_MENTION_CONDITIONS.dataSource;
  }
  if (merged.url === undefined) {
    merged.url = REAL_MENTION_CONDITIONS.url;
  }

  return merged;
};

/**
 * Checks in-memory whether a mention document belongs to legacy/explicit demo fixtures.
 *
 * @param {object} mention Mention document or lean object
 * @returns {boolean} True when record is demo/synthetic
 */
export const isDemoMentionRecord = (mention) => {
  if (!mention) return false;
  if (mention.isDemo === true) return true;
  if (mention.dataSource === 'demo') return true;
  if (typeof mention.url === 'string' && LEGACY_DEMO_URL_REGEX.test(mention.url)) return true;
  return false;
};
