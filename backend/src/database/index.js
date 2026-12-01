import mongoose from 'mongoose';
import logger from '../config/logger.js';

// Connection state flags
const connectionState = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

// Sanitizes MongoDB URI to prevent leaking user credentials in logs
export const sanitizeMongoUri = (uri) => {
  if (!uri) return 'none';
  try {
    const parsed = new URL(uri);
    if (parsed.password) parsed.password = '***';
    if (parsed.username) parsed.username = '***';
    return parsed.toString();
  } catch {
    return uri.replace(/:([^:@]+)@/, ':***@');
  }
};

let listenersAttached = false;
let reconnectTimer = null;

/**
 * Database Connection Manager
 */
export const connect = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    logger.error('MONGODB_URI environment variable is missing.');
    return;
  }

  // Set mongoose options
  mongoose.set('strictQuery', true);

  if (!listenersAttached) {
    listenersAttached = true;

    // Monitor connection events
    mongoose.connection.on('connected', () => {
      logger.info(`Mongoose connection successfully established (${sanitizeMongoUri(uri)}).`);
      if (reconnectTimer) {
        clearInterval(reconnectTimer);
        reconnectTimer = null;
      }
    });

    mongoose.connection.on('error', (err) => {
      logger.error(`Mongoose connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('Mongoose connection disconnected. Attempting reconnect...');
    });
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      bufferCommands: false, // Fail fast on queries when DB is disconnected instead of buffering
      autoIndex: true, // Auto-build indexes in development/test
    });
  } catch (error) {
    logger.error(`Initial MongoDB connection failed: ${error.message}`);
    logger.warn('Running backend server without database. Database-dependent endpoints will return HTTP 503.');

    // Schedule background reconnection attempts without spamming logs
    if (!reconnectTimer) {
      reconnectTimer = setInterval(async () => {
        if (mongoose.connection.readyState === 0) {
          try {
            await mongoose.connect(process.env.MONGODB_URI || uri, {
              serverSelectionTimeoutMS: 10000,
              bufferCommands: false,
              autoIndex: true,
            });
          } catch {
            // Silently keep retry timer active
          }
        }
      }, 15000);
      reconnectTimer.unref();
    }
  }
};
/**
 * Health check utility returning status of database connection
 * 
 * @returns {object} Health statistics
 */
export const healthCheck = () => {
  const state = mongoose.connection.readyState;
  return {
    status: state === 1 ? 'UP' : 'DOWN',
    state: connectionState[state] || 'unknown',
    host: mongoose.connection.host || 'none',
    dbName: mongoose.connection.name || 'none',
  };
};

/**
 * Database Transaction Wrapper (future-ready)
 * Automatically starts a session, runs callback inside transaction, commits, 
 * and aborts on exception. Note: Requires replica-set to run successfully.
 * 
 * @param {function} callback Async transaction operations callback
 */
export const withTransaction = async (callback) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const result = await callback(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

/**
 * Database Backup Utility (Structure Only as requested)
 */
export const backupDatabase = async () => {
  logger.info('Database backup utility initiated...');
  try {
    const modelsList = Object.keys(mongoose.models);
    const backupMetadata = {
      timestamp: new Date().toISOString(),
      models: modelsList,
      collectionsCount: modelsList.length,
      status: 'STRUCTURE_EXPORTED',
    };
    logger.info(`Backup structure exported successfully for: ${modelsList.join(', ')}`);
    return backupMetadata;
  } catch (error) {
    logger.error(`Database backup failed: ${error.message}`);
    throw error;
  }
};
