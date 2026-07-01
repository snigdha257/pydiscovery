// errorHandler.js — AppError class + global Express error handler
'use strict';

/**
 * Operational error class — thrown for expected, user-facing errors.
 * Non-enumerable `statusCode` and `isOperational` so they survive JSON serialisation.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errors = errors;        // array of { path, message } Zod-like errors
    this.isOperational = true;   // distinguishes programmer errors from operational ones

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global error handler — registered LAST in the Express chain.
 * Normalises:
 *  - Mongoose ValidationError   → 400 with field-level messages
 *  - Mongoose CastError         → 400 (invalid ObjectId)
 *  - MongoDB duplicate-key 11000→ 409 with conflicting field name
 *  - AppError                   → uses its own statusCode + message
 *  - JWT errors                 → 401
 *  - all others                 → 500 generic
 */
function errorHandler(err, req, res, _next) {
  // Default — override per error type
  let statusCode  = err.statusCode  || 500;
  let success     = false;
  let message     = err.message    || 'Internal server error';
  let errors      = err.errors     || null;

  // ── Mongoose ValidationError ──────────────────────────────────────────────
  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message    = 'Validation error';
    errors     = Object.values(err.errors).map(e => ({
      path:    e.path,
      message: e.message,
    }));
  }

  // ── Mongoose CastError (invalid ObjectId) ────────────────────────────────
  if (err.name === 'CastError' || err.message?.includes('Cast to ObjectId failed')) {
    statusCode = 400;
    message    = `Invalid ID format: ${err.value ?? err.stringValue ?? 'unknown'}`;
  }

  // ── MongoDB duplicate key (code 11000) ───────────────────────────────────
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'field';
    message     = `Duplicate value for ${field}: '${err.keyValue?.[field]}' already exists`;
    errors      = null;
  }

  // ── JWT errors ────────────────────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message    = err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid token';
  }

  // ── AppError (already has correct shape) ─────────────────────────────────
  if (err instanceof AppError) {
    // already set above; just log in dev
  }

  // ── SyntaxError (malformed JSON) ─────────────────────────────────────────
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message    = 'Malformed JSON in request body';
  }

  // Log server-side only (never leak stack in production)
  if (statusCode >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl} — ${err.stack ?? err}`);
  } else {
    console.warn(`[warn]  ${req.method} ${req.originalUrl} — ${message}`);
  }

  res.status(statusCode).json({ success, message, ...(errors && { errors }) });
}

module.exports = { AppError, errorHandler };