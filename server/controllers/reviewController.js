// reviewController.js — Spaced Repetition Review System
// Thin controller: delegates to srsService; calls invalidate after every mutation.
'use strict';

const ReviewCard   = require('../models/ReviewCard');
const { AppError }  = require('../middleware/errorHandler');
const srs          = require('../services/srsService');
const { invalidate } = require('../services/reviewQueueCache');

// ── GET /due ──────────────────────────────────────────────────────────────────
async function getDue(req, res, next) {
  try {
    const learnerId = req.learner?._id?.toString() ?? req.query.learnerId;
    if (!learnerId) throw new AppError('learnerId is required', 400);

    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const cards  = await srs.getDueCards(learnerId, limit);

    res.json({ success: true, data: cards });
  } catch (err) { next(err); }
}

// ── POST /review ──────────────────────────────────────────────────────────────
// Body: { cardId, grade: 0–5 }
async function submitReview(req, res, next) {
  try {
    if (!req.learner) throw new AppError('Authentication required', 401);

    const { cardId, grade } = req.body;
    if (!cardId) throw new AppError('cardId is required', 400);
    if (grade == null || grade < 0 || grade > 5) {
      throw new AppError('grade must be an integer between 0 and 5', 400);
    }

    const card = await srs.submitReview(cardId, req.learner._id.toString(), grade);
    res.json({ success: true, data: card });
  } catch (err) { next(err); }
}

// ── POST /cards ───────────────────────────────────────────────────────────────
// Body: { moduleId, concept }
async function createCard(req, res, next) {
  try {
    if (!req.learner) throw new AppError('Authentication required', 401);

    const { moduleId, concept } = req.body;
    if (!moduleId || !concept) throw new AppError('moduleId and concept are required', 400);

    const card = await srs.createCard(
      req.learner._id.toString(),
      moduleId,
      concept,
    );

    res.status(201).json({ success: true, data: card });
  } catch (err) { next(err); }
}

// ── GET /stats ───────────────────────────────────────────────────────────────
async function getStats(req, res, next) {
  try {
    const learnerId = req.learner?._id?.toString() ?? req.query.learnerId;
    if (!learnerId) throw new AppError('learnerId is required', 400);

    const stats = await srs.getStats(learnerId);
    res.json({ success: true, data: stats });
  } catch (err) { next(err); }
}

// ── GET /cards/:id ───────────────────────────────────────────────────────────
async function getCard(req, res, next) {
  try {
    const card = await ReviewCard.findById(req.params.id).lean();
    if (!card) throw new AppError('Review card not found', 404);
    res.json({ success: true, data: card });
  } catch (err) { next(err); }
}

// ── DELETE /cards/:id ────────────────────────────────────────────────────────
async function removeCard(req, res, next) {
  try {
    const card = await ReviewCard.findById(req.params.id);
    if (!card) throw new AppError('Review card not found', 404);

    if (card.learner.toString() !== req.learner?._id?.toString()) {
      throw new AppError('Not authorised to delete this card', 403);
    }

    await card.deleteOne();
    invalidate(req.learner._id.toString()); // keep cache fresh

    res.json({ success: true, message: 'Card deleted' });
  } catch (err) { next(err); }
}

module.exports = {
  getDue,
  submitReview,
  createCard,
  getStats,
  getCard,
  removeCard,
};