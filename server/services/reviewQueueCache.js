// services/reviewQueueCache.js
// LRU cache for per-learner SRS due-cards.
// Key format: srs:{learnerId}
// TTL: 10 minutes
//
// Swap this single file for a Redis client if multi-instance
// horizontal scaling becomes necessary.

const { LRUCache } = require('lru-cache');

const cache = new LRUCache({
  max: 1000,                     // max learner entries to hold
  ttl: 10 * 60 * 1000,           // 10 minutes in ms
  key: (learnerId) => `srs:${learnerId}`,
});

/**
 * Get cached due review cards for a learner.
 * Returns the cached array, or undefined if not present.
 */
function getDueCards(learnerId) {
  return cache.get(learnerId);
}

/**
 * Store a learner's due review cards.
 * @param {string} learnerId
 * @param {any[]} cards  array of ReviewCard documents
 */
function setDueCards(learnerId, cards) {
  cache.set(learnerId, cards);
}

/**
 * Invalidate a learner's cached SRS queue.
 * Call this from any ReviewCard mutation controller
 * so stale data is never served.
 * @param {string} learnerId
 */
function invalidate(learnerId) {
  cache.delete(learnerId);
}

module.exports = { getDueCards, setDueCards, invalidate };