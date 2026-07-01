// validate.js — Zod schema validation middleware factory
// Applied per-route:  validate(LearnerSchema.partial())  =>  (req, res, next)
'use strict';

const { z } = require('../../shared/schemas.js');

/**
 * @param {z.ZodType} schema  Zod schema to validate req.body against
 * @param {string}    [label]  human-readable label for error messages (e.g. "register")
 * @returns {(req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => void}
 */
function validate(schema, label = 'request') {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.errors.map(e => ({
        path: e.path.join('.'),
        message: e.message,
      }));
      return res.status(400).json({
        success: false,
        message: `Validation failed for ${label}`,
        errors,
      });
    }
    req.body = result.data; // replace with parsed+coerced value
    next();
  };
}

module.exports = { validate };