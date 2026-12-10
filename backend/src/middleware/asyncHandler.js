/**
 * Wraps Express async route handlers cleanly so rejected promises forward to errorHandler.
 */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export default asyncHandler;
