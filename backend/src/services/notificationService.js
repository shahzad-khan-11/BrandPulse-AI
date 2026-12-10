import Notification from '../models/Notification.js';
import User from '../models/User.js';
import logger from '../config/logger.js';

const DEDUP_WINDOW_MS = 12 * 60 * 60 * 1000;

/**
 * Creates a deduplicated notification in MongoDB so repeated syncs or logins
 * do not flood unread counts to 99+.
 */
const upsertDeduplicatedNotification = async ({
  userId,
  organizationId,
  brandId,
  title,
  message,
  category = 'system',
  priority = 'INFO',
  icon = '',
  actionUrl = '',
  metadata = {},
}) => {
  const cutoff = new Date(Date.now() - DEDUP_WINDOW_MS);
  const existing = await Notification.findOne({
    userId,
    brandId: brandId || null,
    category,
    title,
    isRead: false,
    isDeleted: { $ne: true },
    createdAt: { $gte: cutoff },
  });

  if (existing) {
    existing.message = message;
    existing.priority = priority;
    existing.metadata = { ...(existing.metadata || {}), ...metadata, lastRepeatedAt: new Date().toISOString() };
    await existing.save();
    return existing;
  }

  return Notification.create({
    userId,
    recipient: userId,
    organizationId,
    brandId,
    title,
    message,
    category,
    priority,
    icon,
    actionUrl,
    metadata,
  });
};

/**
 * Creates a notification in MongoDB with automatic 12h unread deduplication.
 * If userId is null but organizationId is provided, notifies members of the organization cleanly.
 */
export const pushNotification = async ({
  userId,
  organizationId,
  brandId,
  title,
  message,
  category = 'system',
  priority = 'INFO',
  icon = '',
  actionUrl = '',
  metadata = {},
}) => {
  try {
    if (!userId && organizationId) {
      const users = await User.find({ organization: organizationId }).select('_id').lean();
      for (const u of users) {
        await upsertDeduplicatedNotification({
          userId: u._id,
          organizationId,
          brandId,
          title,
          message,
          category,
          priority,
          icon,
          actionUrl,
          metadata,
        });
      }
      logger.info(`[Notification Service] Processed "${title}" for ${users.length} users in org ${organizationId}`);
      return;
    }

    if (!userId) {
      logger.warn('[Notification Service] Cannot create notification: No user or organization ID provided.');
      return;
    }

    const notification = await upsertDeduplicatedNotification({
      userId,
      organizationId,
      brandId,
      title,
      message,
      category,
      priority,
      icon,
      actionUrl,
      metadata,
    });

    logger.info(`[Notification Service] Created notification "${title}" for user ${userId}`);
    return notification;
  } catch (error) {
    logger.error(`[Notification Service] Error creating notification: ${error.message}`, error);
  }
};
