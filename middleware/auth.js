import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Protect middleware to authenticate requests using JWT.
 * Verifies the token and attaches the authenticated user to the request object.
 */
export const protect = async (req, res, next) => {
  try {
    let token;

    // 1. Extract JWT from Authorization header: 'Bearer <token>'
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    // 2. If token missing: 401 "No token provided, access denied"
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided, access denied'
      });
    }

    try {
      // 3. Verify token with jwt.verify(token, process.env.JWT_SECRET)
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // 4. Finds the user in database: User.findById(decoded.id).select('-password')
      const user = await User.findById(decoded.id).select('-password');

      // 5. If user not found: 401 "User belonging to this token no longer exists"
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'User belonging to this token no longer exists'
        });
      }

      // 6. Attaches user to req.user
      req.user = user;
      next();
    } catch (err) {
      // 7. If token expired: 401 "Token has expired, please login again"
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token has expired, please login again'
        });
      }
      // 8. If token invalid: 401 "Token is invalid"
      return res.status(401).json({
        success: false,
        message: 'Token is invalid'
      });
    }
  } catch (error) {
    next(error);
  }
};
