// lruMap.js — thin wrapper around lru-cache, imported by services
'use strict';

const { LRUMap } = require('lru-cache');

/**
 * Factory for a bounded in-memory cache with a TTL.
 * Used by aiTutorService (conversation history) and srsService (review queues).
 *
 * @param {number} maxSize       max entries before eviction
 * @param {number} [ttlMs=600_000] default 10 minutes
 * @returns {LRUMap}
 */
function makeCache(maxSize, ttlMs = 600_000) {
  return new LRUMap({
    maxSize,
    ttl: ttlMs,
    // Allow stale values while a refresh is in progress
    allowStale: true,
    updateAgeOnGet: true,
  });
}

module.exports = { LRUMap, makeCache };