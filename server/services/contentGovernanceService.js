// contentGovernanceService.js
// ─────────────────────────────────────────────────────────────────────────────
// Content governance logic for PyDiscovery modules.
//
// Business rules (per F-012):
//   • A module may only move to 'published' after exactly 2 distinct
//     approving reviews — not 0, not 1, not 3+.
//   • The same reviewer may not approve the same module twice.
//   • Only modules in 'draft' or 'in_review' may be submitted for review.
//   • Rejections keep the module in 'in_review' (author must address and resubmit).
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const Module       = require('../models/Module');
const ModuleReview = require('../models/ModuleReview');

/**
 * Submit a module for peer review.
 * Transitions: draft → in_review  OR  in_review → in_review (re-submit after edits)
 * Throws AppError if the module is already published.
 *
 * @param {string} moduleId  - the module's _id
 * @returns {Promise<{governanceStatus: string}>}
 */
async function submitForReview(moduleId) {
  const module = await Module.findById(moduleId);
  if (!module) {
    const { AppError } = require('../middleware/errorHandler');
    throw new AppError('Module not found', 404);
  }

  if (module.governanceStatus === 'published') {
    const { AppError } = require('../middleware/errorHandler');
    throw new AppError('Cannot resubmit a published module for review', 422);
  }

  module.governanceStatus = 'in_review';
  await module.save();

  return { governanceStatus: module.governanceStatus };
}

/**
 * Record a peer review decision on a module.
 *
 * Approve:  a new ModuleReview (decision=approve) is created.
 *            When this is the 2nd distinct approval the module moves to 'published'.
 * Reject:   a new ModuleReview (decision=reject) is created.
 *            The module stays in 'in_review' (author must address and resubmit).
 *
 * Throws AppError (409 Conflict) if the same reviewer has already reviewed
 * this module (prevents double-voting).
 *
 * @param {string} moduleId   - the module's _id
 * @param {string} reviewerId - the learner's _id placing the review
 * @param {string} [decision] - 'approve' or 'reject' (default 'approve')
 * @param {string} [comment]  - optional reviewer comment
 * @returns {Promise<{decision: string, approvalCount: number, governanceStatus: string}>}
 */
async function approveReview(moduleId, reviewerId, decision = 'approve', comment = '') {
  const { AppError } = require('../middleware/errorHandler');

  if (!['approve', 'reject'].includes(decision)) {
    throw new AppError('decision must be "approve" or "reject"', 400);
  }

  const module = await Module.findById(moduleId);
  if (!module) {
    throw new AppError('Module not found', 404);
  }

  if (module.governanceStatus === 'published') {
    throw new AppError('This module is already published and cannot accept new reviews', 422);
  }

  // ── Duplicate-vote guard ──────────────────────────────────────────────────
  const existing = await ModuleReview.findOne({ module: moduleId, reviewer: reviewerId });
  if (existing) {
    throw new AppError(
      `Reviewer ${reviewerId} has already reviewed this module (decision: ${existing.decision})`,
      409
    );
  }

  // ── Record the review ─────────────────────────────────────────────────────
  await ModuleReview.create({
    module:    moduleId,
    reviewer:  reviewerId,
    decision,
    comment,
    reviewedAt: new Date(),
  });

  // ── Count distinct approvals ───────────────────────────────────────────────
  if (decision === 'approve') {
    const approvalCount = await ModuleReview.countDocuments({
      module:    moduleId,
      decision:  'approve',
    });

    // Exactly 2 distinct approvals → publish
    if (approvalCount === 2) {
      module.governanceStatus = 'published';
      await module.save();
    }
  }

  // Re-read to get current status (may have just changed to 'published')
  const updated = await Module.findById(moduleId);
  const approvalCount = await ModuleReview.countDocuments({
    module:   moduleId,
    decision: 'approve',
  });

  return {
    decision,
    approvalCount,
    governanceStatus: updated.governanceStatus,
  };
}

module.exports = { submitForReview, approveReview };