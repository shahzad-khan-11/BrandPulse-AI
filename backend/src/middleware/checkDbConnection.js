import mongoose from 'mongoose';

/**
 * Middleware that guards database-dependent endpoints.
 * Returns HTTP 503 (Service Unavailable) when MongoDB is disconnected,
 * preventing unhandled Mongoose query failures and crash cascades.
 */
export const requireDatabase = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database service is currently unavailable. Please verify the database connection.',
      code: 'DATABASE_DISCONNECTED',
      database: {
        status: 'DOWN',
        readyState: mongoose.connection.readyState,
      },
    });
  }
  next();
};

export default requireDatabase;
