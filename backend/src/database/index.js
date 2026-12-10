import mongoose from 'mongoose';
import logger from '../config/logger.js';

// Connection state flags
const connectionState = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const INITIAL_RETRY_DELAY_MS = 2000;
const MAX_RETRY_DELAY_MS = 60000;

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
let activeConnectPromise = null;
let reconnectAttempts = 0;
let lastConnectionError = null;
let isShuttingDown = false;

const getConnectOptions = () => ({
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
  minPoolSize: 1,
  family: 4, // Prefer IPv4 to avoid IPv6 ENETUNREACH on PaaS containers
  bufferCommands: false, // Fail fast on queries when DB is disconnected instead of buffering
  autoIndex: process.env.NODE_ENV !== 'production', // Avoid index-build overhead on production cold starts
});

const clearReconnectTimer = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
};

const scheduleReconnect = () => {
  if (isShuttingDown || reconnectTimer || mongoose.connection.readyState === 1) {
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    return;
  }

  const exponent = Math.min(reconnectAttempts, 5);
  const baseDelay = Math.min(INITIAL_RETRY_DELAY_MS * 2 ** exponent, MAX_RETRY_DELAY_MS);
  const jitter = Math.floor(Math.random() * 500);
  const delayMs = baseDelay + jitter;
  reconnectAttempts += 1;

  logger.warn(
    `[Database] Scheduling MongoDB reconnect attempt #${reconnectAttempts} in ${delayMs}ms...`
  );

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (isShuttingDown || mongoose.connection.readyState === 1) {
      return;
    }
    await connect();
  }, delayMs);

  reconnectTimer.unref();
};

const attachListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    reconnectAttempts = 0;
    lastConnectionError = null;
    clearReconnectTimer();
    logger.info(
      `Mongoose connection successfully established (${sanitizeMongoUri(process.env.MONGODB_URI)}).`
    );
  });

  mongoose.connection.on('error', (err) => {
    lastConnectionError = err.message;
    logger.error(`Mongoose connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    if (isShuttingDown) {
      logger.info('Mongoose connection closed cleanly.');
      return;
    }
    logger.warn('Mongoose connection disconnected. Scheduling exponential backoff reconnect...');
    scheduleReconnect();
  });
};

/**
 * Database Connection Manager with single in-flight guard and exponential backoff retry.
 */
export const connect = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    lastConnectionError = 'MONGODB_URI environment variable is missing';
    logger.error('MONGODB_URI environment variable is missing.');
    return false;
  }

  isShuttingDown = false;

  // Avoid duplicate connections if already connected or connecting
  if (mongoose.connection.readyState === 1) {
    return true;
  }
  if (activeConnectPromise) {
    return activeConnectPromise;
  }

  mongoose.set('strictQuery', true);
  mongoose.set('bufferCommands', false);
  attachListeners();

  activeConnectPromise = (async () => {
    try {
      await mongoose.connect(uri, getConnectOptions());
      reconnectAttempts = 0;
      lastConnectionError = null;
      clearReconnectTimer();
      return true;
    } catch (error) {
      lastConnectionError = error.message;
      logger.error(`MongoDB connection attempt failed: ${error.message}`);
      logger.warn(
        'Database-dependent endpoints will return HTTP 503 until MongoDB connection recovers.'
      );
      scheduleReconnect();
      return false;
    } finally {
      activeConnectPromise = null;
    }
  })();

  return activeConnectPromise;
};

/**
 * Cleanly closes the MongoDB connection and cancels pending reconnect timers.
 */
export const disconnect = async () => {
  isShuttingDown = true;
  clearReconnectTimer();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

/**
 * Health check utility returning accurate status of database connection (without exposing credentials).
 *
 * @returns {object} Health statistics
 */
export const healthCheck = () => {
  const state = mongoose.connection.readyState;
  return {
    status: state === 1 ? 'UP' : 'DOWN',
    state: connectionState[state] || 'unknown',
    readyState: state,
    host: mongoose.connection.host || 'none',
    dbName: mongoose.connection.name || 'none',
    reconnectAttempts,
    ...(state !== 1 && lastConnectionError ? { lastError: lastConnectionError } : {}),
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
