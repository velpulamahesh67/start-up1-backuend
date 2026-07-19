import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import mongoose from 'mongoose';

// Import configurations and custom middleware
import connectDB from './config/database.js';
import errorHandler from './middleware/errorHandler.js';

// Import API routes
import authRoutes from './routes/authRoutes.js';
import leadRoutes from './routes/leadRoutes.js';

// Load environment variables from .env file
dotenv.config();

// Initialize the Express application
const app = express();

/**
 * Global Middlewares Configuration
 */

// 1. Helmet: Secure HTTP headers to guard against common web vulnerabilities
app.use(helmet());

// 2. Morgan: HTTP request logging (combined in production, dev in development)
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

// 3. CORS: Enable Cross-Origin Resource Sharing with credentials support & whitelist origins in production
// 3. CORS
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173'
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
// 4. Body Parsers: Limit payload sizes to protect server against DOS/payload injection
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// 5. MongoDB Injection Protection: Sanitizes req.body, req.query, req.params
app.use(mongoSanitize());

// 6. Rate Limiting: Prevent DDoS and Brute Force Attacks
// General rate limit: 100 requests per 15 minutes per IP (excludes auth to prevent double-counting)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false,  // Disable the `X-RateLimit-*` headers
  skip: (req) => req.originalUrl.toLowerCase().startsWith('/api/auth'),
  handler: (req, res, next, options) => {
    res.status(options.statusCode).json({
      success: false,
      message: options.message,
    });
  },
});

// Auth rate limit (stricter): 10 requests per 15 minutes for /api/auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many auth attempts.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    res.status(options.statusCode).json({
      success: false,
      message: options.message,
    });
  },
});

app.use('/api', generalLimiter);
app.use('/api/auth', authLimiter);

/**
 * Route Handlers & Endpoints
 */

// Health Check Endpoint: Confirms server responsiveness and returns uptime info
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date()
  });
});

// Mount CRM Auth and Leads API routers
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadRoutes);

// Global Exception Handler: Catches all errors from upstream handlers and returns structured JSON responses
app.use(errorHandler);

/**
 * Startup Validation, Database connection, Server Start & Graceful Shutdown
 */

// Environment validation on startup: exit if required keys are missing
const checkRequiredEnvVars = () => {
  const requiredVars = ['MONGODB_URI', 'JWT_SECRET', 'PORT'];
  const missingVars = requiredVars.filter(varName => !process.env[varName]);
  if (missingVars.length > 0) {
    console.error(`CRITICAL CONFIGURATION ERROR: Missing required environment variable(s): ${missingVars.join(', ')}`);
    process.exit(1);
  }

  // Check JWT_SECRET strength for production environment
  if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) {
    console.warn('WARNING: JWT_SECRET should be at least 32 characters long in production to resist brute force attacks.');
  }
};

let server;

const startServer = async () => {
  // Validate environment variables on startup
  checkRequiredEnvVars();

  // Connect to the MONGODB Atlas Cluster
  await connectDB();

  const PORT = process.env.PORT || 5000;
  const MODE = process.env.NODE_ENV || 'development';

  server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} in ${MODE} mode`);
  });
};

// Graceful shutdown handler
const gracefulShutdown = (signal) => {
  console.log(`\nReceived ${signal}. Server shutting down gracefully`);
  const exitCode = (signal === 'uncaughtException' || signal === 'unhandledRejection') ? 1 : 0;
  
  if (server) {
    server.close(async () => {
      console.log('HTTP server closed.');
      try {
        await mongoose.connection.close();
        console.log('MongoDB connection closed.');
        process.exit(exitCode);
      } catch (err) {
        console.error('Error during MongoDB connection close:', err);
        process.exit(1);
      }
    });
  } else {
    mongoose.connection.close().then(() => {
      console.log('MongoDB connection closed.');
      process.exit(exitCode);
    }).catch(err => {
      console.error(err);
      process.exit(1);
    });
  }
};

// Handle process signals for graceful shutdown
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Catch unhandled rejections and uncaught exceptions to shut down gracefully
process.on('unhandledRejection', (reason, promise) => {
  console.error('UNHANDLED REJECTION! Shutting down gracefully...');
  console.error(reason);
  gracefulShutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION! Shutting down gracefully...');
  console.error(err);
  gracefulShutdown('uncaughtException');
});

startServer();