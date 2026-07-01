// middleware/rateLimiter.js
const rateLimit = require('express-rate-limit');

/**
 * AI-tier rate limiter — 10 requests per 10 seconds.
 * Protects Socratic Tutor and Feynman Engine routes which both
 * call the Anthropic API and are the most expensive endpoints.
 */
const aiTierLimiter = rateLimit({
  windowMs: 10 * 1000, // 10 seconds
  max: 10,
  standardHeaders: true,  // RateLimit-Policy header
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please wait before retrying.',
    retryAfter: 10,
  },
  // Only apply to these routes; other routes are unaffected
  skip: (req) => {
    const path = req.path;
    const isAI = path.startsWith('/api/tutor') || path.startsWith('/api/feynman');
    return !isAI;
  },
});

module.exports = { aiTierLimiter };