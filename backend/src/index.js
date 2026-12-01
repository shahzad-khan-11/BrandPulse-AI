import dns from 'node:dns';
import 'dotenv/config';
import app from './app.js';
import connectDB, { disconnectDB } from './config/db.js';
import logger from './config/logger.js';

// Prefer IPv4 DNS resolution across MongoDB Atlas, Gmail SMTP, and external APIs
dns.setDefaultResultOrder('ipv4first');

const PORT = process.env.PORT || 5000;

// Connect to Database and start server
const startServer = async () => {
  try {
    // 1. Connect to MongoDB (exponential backoff retry remains active if initial attempt fails)
    await connectDB();

    // 2. Start HTTP server
    const server = app.listen(PORT, () => {
      logger.info(`Server is running in ${process.env.NODE_ENV} mode on port ${PORT}`);
    });

    const shutdown = async (signal) => {
      logger.info(`[Server] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB().catch((err) =>
          logger.error(`[Server] Error disconnecting database: ${err.message}`)
        );
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
