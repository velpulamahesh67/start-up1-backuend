/**
 * Helper utility to send a standard success JSON response.
 * 
 * @param {Object} res - Express response object.
 * @param {*} data - Data payload to return in the response.
 * @param {String} message - User-facing or developer message describing the outcome.
 * @param {Number} [statusCode=200] - HTTP status code (defaults to 200).
 */
export const successResponse = (res, data, message, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

/**
 * Helper utility to send a standard error JSON response.
 * 
 * @param {Object} res - Express response object.
 * @param {String} message - Description of the error.
 * @param {Number} [statusCode=500] - HTTP status code (defaults to 500).
 * @param {*} [errors=null] - Object or array listing detailed validation errors or error details.
 */
export const errorResponse = (res, message, statusCode = 500, errors = null) => {
  return res.status(statusCode).json({
    success: false,
    message,
    errors
  });
};

/**
 * Helper utility to send a standard paginated success JSON response.
 * 
 * @param {Object} res - Express response object.
 * @param {Array} data - Array of records for the current page.
 * @param {Number} total - Total number of documents matching query filters in the database.
 * @param {Number} page - Current active page number (1-indexed).
 * @param {Number} limit - Max number of items per page.
 */
export const paginatedResponse = (res, data, total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      total,
      page,
      limit,
      pages: totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1
    }
  });
};
