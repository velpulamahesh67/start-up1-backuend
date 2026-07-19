import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Helper function to generate a JWT token.
 * (Not a route handler)
 *
 * @param {String} userId - The ID of the user.
 * @returns {String} Signed JWT token.
 */
export const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

/**
 * Register a new user in the system.
 *
 * @param {Object} req - Express request object.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    // 1. Check if email already exists
    const emailExists = await User.findOne({ email });
    if (emailExists) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists'
      });
    }

    // 2. Create new User document (password is auto-hashed via Mongoose pre-save middleware)
    const user = new User({
      name,
      email,
      password,
      role
    });

    await user.save();

    // 3. Generate JWT using the helper function
    const token = generateToken(user._id);

    // 4. Return 201 with token and user (without password)
    // Mongoose toJSON() method removes password automatically.
    const userResponse = user.toJSON();

    return res.status(201).json({
      success: true,
      token,
      user: userResponse
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Authenticate user and return a JWT token.
 *
 * @param {Object} req - Express request object.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // PRODUCTION NOTE: In production, you should add rate limiting middleware (like express-rate-limit)
    // specifically to authentication endpoints (/login and /register) to prevent brute-force attacks.

    // 1. Find user by email and explicitly include password field (defined as +password)
    const user = await User.findOne({ email }).select('+password');

    // 2. If not found or password wrong: 401 "Invalid credentials" (security: do not specify which failed)
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // 3. If user.isActive is false: 403 "Account is deactivated"
    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // 4. Generate JWT using helper function
    const token = generateToken(user._id);

    // 5. Return 200 with token and user (without password)
    const userResponse = user.toJSON();

    return res.status(200).json({
      success: true,
      token,
      user: userResponse
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get authenticated user profile.
 *
 * @param {Object} req - Express request object.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 */
export const getProfile = async (req, res, next) => {
  try {
    // Return req.user (already attached by protect middleware, excluding password)
    return res.status(200).json({
      success: true,
      user: req.user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update authenticated user profile.
 *
 * @param {Object} req - Express request object.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 */
export const updateProfile = async (req, res, next) => {
  try {
    const { name, password, currentPassword } = req.body;

    // Fetch user from DB, selecting the password field to verify the old password if needed
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User belonging to this token no longer exists'
      });
    }

    // 1. Allow updating name only (email changes need verification flow)
    if (name) {
      user.name = name;
    }

    // 2. If new password provided: validate old password first, then assign new password to be hashed via pre-save hook
    if (password) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to change password'
        });
      }

      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Incorrect current password'
        });
      }

      user.password = password;
    }

    // 3. Save and return updated user
    await user.save();

    const userResponse = user.toJSON();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: userResponse
    });
  } catch (error) {
    next(error);
  }
};
