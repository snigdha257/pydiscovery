// srsService.js — Spaced Repetition Service
// All SRS logic (SM-2 variant) lives here.  Single swap point.
'use strict';

const ReviewCard   = require('../models/ReviewCard');
const { AppError }  = require('../middleware/errorHandler');

/**
 * Compute the next review date and updated interval using a simplified SM-2.
 *
 * @param {object} card   ReviewCard document
 * @param {number} grade  0–5 quality of recall (0=complete blackout, 5=perfect)
 * @returns {{ nextReviewDate: Date, intervalDays: number, easeFactor: number, repetitionCount: number }}
 */
function sm2(card, grade) {
  // Minimum ease factor to prevent intervals collapsing
  const MIN_EF = 1.3;

  let { easeFactor = 2.5, intervalDays = 1, repetitionCount = 0 } = card;

  if (grade < 3) {
    // Failed — reset repetition, short interval
    repetitionCount = 0;
    intervalDays    = 1;
  } else {
    if (repetitionCount === 0) {
      intervalDays = 1;
    } else if (repetitionCount === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitionCount += 1;
    // Update ease factor based on grade (SM-2 formula)
    easeFactor = Math.max(MIN_EF, easeFactor + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
  }

  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + intervalDays);

  return { nextReviewDate, intervalDays, easeFactor, repetitionCount };
}

/**
 * Get all due review cards for a learner.
 * Reads from the LRU cache (reviewQueueCache) when available;
 * falls back to MongoDB and populates the cache.
 */
async function getDueCards(learnerId, limit = 20) {
  const { getReviewQueue } = require('./reviewQueueCache');

  const cached = getReviewQueue(learnerId);
  if (cached) return cached.slice(0, limit);

  const cards = await ReviewCard.find({
    learner: learnerId,
    nextReviewDate: { $lte: new Date() },
  })
    .sort({ nextReviewDate: 1 })
    .limit(limit)
    .lean();

  return cards;
}

/**
 * Submit a review result and update the card's SRS parameters.
 */
async function submitReview(cardId, learnerId, grade) {
  if (grade < 0 || grade > 5) {
    throw new AppError('Grade must be between 0 and 5', 400);
  }

  const card = await ReviewCard.findOne({ _id: cardId, learner: learnerId });
  if (!card) throw new AppError('Review card not found', 404);

  const update = sm2(card, grade);
  Object.assign(card, update);
  await card.save();

  // Invalidate cache so next getDueCards hits DB
  const { invalidate } = require('./reviewQueueCache');
  invalidate(learnerId);

  return card;
}

/**
 * Create a new review card for a learner–concept pair.
 * Called when the learning engine identifies a concept that needs drilling.
 */
async function createCard(learnerId, moduleId, concept) {
  const card = new ReviewCard({
    learner:         learnerId,
    moduleId,
    concept,
    easeFactor:      2.5,
    intervalDays:    1,
    repetitionCount: 0,
    nextReviewDate:  new Date(),
    history: [],
  });
  await card.save();
  return card;
}

/**
 * Get a learner's full review statistics.
 */
async function getStats(learnerId) {
  const cards = await ReviewCard.find({ learner: learnerId }).lean();

  const dueNow    = cards.filter(c => c.nextReviewDate <= new Date());
  const due7d     = cards.filter(c => {
    const d = new Date(); d.setDate(d.getDate() + 7);
    return c.nextReviewDate <= d;
  });

  const avgEase   = cards.length
    ? cards.reduce((s, c) => s + (c.easeFactor ?? 2.5), 0) / cards.length
    : 2.5;

  return {
    totalCards:   cards.length,
    dueNow:       dueNow.length,
    dueNext7Days: due7d.length,
    averageEase:  Math.round(avgEase * 100) / 100,
  };
}

module.exports = {
  getDueCards,
  submitReview,
  createCard,
  getStats,
  sm2,           // exported for testing
};