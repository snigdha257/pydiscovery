// tutorController.js — Socratic AI Tutor endpoints
// Thin controller: delegates to aiTutorService; applies rate limiting per route.
'use strict';

const { AppError }    = require('../middleware/errorHandler');
const aiTutor         = require('../services/aiTutorService');
const knowledgeTracing = require('../services/knowledgeTracingService');
const { aiTierLimiter } = require('../middleware/rateLimiter');
const { z }           = require('../../shared/schemas.js');
const SocraticExchangeSchema = require('../../shared/schemas.js').SocraticExchangeSchema;

// ── Validation schemas ────────────────────────────────────────────────────────
const exchangeSchema = z.object({
  moduleId:       z.string().min(1),
  content:        z.string().min(1).max(4000),
  questionIndex:  z.number().int().min(0).optional().default(0),
});

// ── POST /api/tutor/exchange ──────────────────────────────────────────────────
async function exchange(req, res, next) {
  try {
    if (!req.learner) throw new AppError('Authentication required', 401);

    const { moduleId, content, questionIndex = 0 } = req.body;

    // Ensure a knowledge state exists for this learner+module
    await knowledgeTracing.createState(req.learner._id.toString(), moduleId);

    const result = await aiTutor.exchange(
      req.learner._id.toString(),
      moduleId,
      content,
      questionIndex,
    );

    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

// ── GET /api/tutor/history/:moduleId ─────────────────────────────────────────
async function getHistory(req, res, next) {
  try {
    if (!req.learner) throw new AppError('Authentication required', 401);

    const history = await aiTutor.getConversationHistory(
      req.learner._id.toString(),
      req.params.moduleId,
    );

    res.json({ success: true, data: history });
  } catch (err) { next(err); }
}

// ── DELETE /api/tutor/reset/:moduleId ────────────────────────────────────────
async function resetSession(req, res, next) {
  try {
    if (!req.learner) throw new AppError('Authentication required', 401);

    aiTutor.clearConversationHistory(
      req.learner._id.toString(),
      req.params.moduleId,
    );

    res.json({ success: true, message: 'Session reset' });
  } catch (err) { next(err); }
}

async function checkHypothesis(req, res, next) {
  try {
    if (!req.learner) throw new AppError('Authentication required', 401);
    const { prediction, actualOutput } = req.body;
    if (typeof prediction !== 'string' || typeof actualOutput !== 'string') {
      throw new AppError('prediction and actualOutput strings required', 400);
    }
    const result = await aiTutor.checkHypothesis(prediction, actualOutput);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

module.exports = {
  exchange,
  getHistory,
  resetSession,
  checkHypothesis,
};