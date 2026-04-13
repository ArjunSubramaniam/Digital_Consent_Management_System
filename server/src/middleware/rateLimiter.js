const rateLimit = require('express-rate-limit');

function apiLimiter() {
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);
  const max = Number(process.env.RATE_LIMIT_MAX || 200);

  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests' }
  });
}

function authLimiter() {
  const windowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);
  const max = Number(process.env.AUTH_RATE_LIMIT_MAX || 20);

  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many login attempts' }
  });
}

module.exports = { apiLimiter, authLimiter };

