import { errorResponse } from '../utils/apiResponse.js';

/**
 * Global Express error handling middleware.
 * Formats errors consistently, maps database/validation exceptions, and controls stack trace visibility.
 * 
 * @param {Error} err - The error object thrown by route handlers or upstream middlewares.
 * @param {Object} req - Express request object.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware callback.
 */
export const errorHandler = (err, req, res, next) => {
  // Log the complete error stack trace internally for logging and troubleshooting
  console.error('Unhandled Server Error:', err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Server error';
  let errors = null;

  // 1. Mongoose ValidationError
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
    // Map Mongoose validator messages field-by-field for clarity
    errors = Object.values(err.errors).map(val => val.message);
  }

  // 2. Mongoose CastError (e.g. looking up resource with malformed Hex MongoDB ObjectId)
  else if (err.name === 'CastError') {
    statusCode = 404;
    message = 'Resource not found';
  }

  // 3. MongoDB Duplicate Key Code 11000 (e.g. attempting to register an existing unique email)
  else if (err.code === 11000) {
    statusCode = 409;
    message = 'Email already exists';
  }

  // 4. JWT Authentication Errors
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token. Access denied.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token has expired. Please log in again.';
  }

  // In development, return the detailed stack trace to aid local debugging
  if (process.env.NODE_ENV === 'development') {
    return res.status(statusCode).json({
      success: false,
      message,
      errors,
      stack: err.stack
    });
  }

  // In production, return the clean formatted error response without stack trace leakage
  return errorResponse(res, message, statusCode, errors);
};

export default errorHandler;
