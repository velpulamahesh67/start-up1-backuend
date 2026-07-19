import { validationResult } from 'express-validator';

/**
 * Middleware wrapper for express-validator.
 * Runs provided validation chains, extracts errors, and returns a formatted response.
 *
 * @param {Array} validations - Array of validation chains from express-validator
 * @returns {Function} Express middleware function
 */
export const validate = (validations) => {
  return async (req, res, next) => {
    // 1. Run all validations in parallel on the request object
    await Promise.all(validations.map((validation) => validation.run(req)));

    // 2. Collect validation errors
    const errors = validationResult(req);

    // 3. If no errors: call next()
    if (errors.isEmpty()) {
      return next();
    }

    // 4. If errors exist: return 400 with { success: false, errors: [{ field, message }] }
    const formattedErrors = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg
    }));

    return res.status(400).json({
      success: false,
      errors: formattedErrors
    });
  };
};

export default validate;
