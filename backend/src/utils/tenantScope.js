/**
 * Builds a MongoDB access filter that enforces organization-level isolation when
 * the user belongs to an organization, and falls back to strict per-user ownership
 * (`createdBy`) for personal accounts without an organization.
 *
 * @param {object} user Authenticated user object
 * @param {object} [extra={}] Additional query filter properties
 * @returns {object} Scoped MongoDB query filter
 */
export const buildTenantScope = (user, extra = {}) => {
  if (user?.organization) {
    return { ...extra, organization: user.organization };
  }

  const personalClause = {
    createdBy: user._id,
    $or: [{ organization: null }, { organization: { $exists: false } }],
  };

  if (extra.$or) {
    const { $or: extraOr, ...rest } = extra;
    return {
      ...rest,
      createdBy: user._id,
      $and: [
        { $or: [{ organization: null }, { organization: { $exists: false } }] },
        { $or: extraOr },
      ],
    };
  }

  return { ...extra, ...personalClause };
};
