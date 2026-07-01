// middleware/auth.js
const jwt = require('jsonwebtoken');
const Learner = require('../models/Learner');

/**
 * isAuthenticated
 * Reads Bearer token, verifies JWT_SECRET, fetches the learner from MongoDB,
 * attaches req.learner.  Throws 401 on any failure.
 */
async function isAuthenticated(req, res, next) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }

  const token = header.slice(7);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const learner = await Learner.findById(payload.id).select('+passwordHash');
  if (!learner) {
    return res.status(401).json({ error: 'Account not found' });
  }

  req.learner = learner;
  next();
}

/**
 * optionalAuth
 * Same token verification and learner attachment as isAuthenticated,
 * but calls next() even when no token is present — req.learner stays undefined.
 */
async function optionalAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    return next();
  }

  const token = header.slice(7);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next();
  }

  const learner = await Learner.findById(payload.id).select('+passwordHash');
  req.learner = learner ?? undefined;
  next();
}

module.exports = { isAuthenticated, optionalAuth };