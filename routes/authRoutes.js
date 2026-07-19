import express from 'express';
import { body } from 'express-validator';
import {
  register,
  login,
  getProfile,
  updateProfile
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

// ==========================================
// PRODUCTION RATE LIMITING NOTE:
// In production, express-rate-limit should be configured and applied
// to /register and /login routes to prevent brute-force and DDoS attacks.
// Example:
// import rateLimit from 'express-rate-limit';
// const authLimiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 5, // Limit each IP to 5 requests per windowMs
//   message: 'Too many authentication attempts, please try again after 15 minutes'
// });
// router.post('/register', authLimiter, ...);
// ==========================================

/**
 * Validation rules for registration
 */
const registerValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Email is invalid')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters')
];

/**
 * Validation rules for login
 */
const loginValidation = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

/**
 * Validation rules for profile updates
 */
const updateProfileValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('password')
    .optional()
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('currentPassword')
    .optional()
    .notEmpty()
    .withMessage('Current password is required to change password')
];

/**
 * Auth Route Definitions
 */

// Route 1: Register User
router.post('/register', validate(registerValidation), register);

// Route 2: Login User
router.post('/login', validate(loginValidation), login);

// Route 3: Get Current User Profile (Alias 1)
router.get('/me', protect, getProfile);

// Route 4: Get Current User Profile (Alias 2)
router.get('/profile', protect, getProfile);

// Route 5: Update Current User Profile (PUT)
router.put('/profile', protect, validate(updateProfileValidation), updateProfile);

// Route 5.1: Update Current User Profile (PATCH) - Optional convenience alias
router.patch('/profile', protect, validate(updateProfileValidation), updateProfile);

export default router;
