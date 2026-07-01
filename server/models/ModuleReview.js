// models/ModuleReview.js
// Tracks peer reviews of content modules.
// A module may only transition to 'published' when it has exactly 2
// distinct approving reviews (no more, no less).
'use strict';

const mongoose = require('mongoose');

const moduleReviewSchema = new mongoose.Schema(
  {
    module: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Module',
      required: true,
    },
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Learner',
      required: true,
    },
    decision: {
      type: String,
      enum: ['approve', 'reject'],
      required: true,
    },
    comment: {
      type: String,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// A reviewer may only submit one review decision per module.
// The service enforces this at the business-logic level too, but the
// unique compound index prevents accidental double-submission at DB level.
moduleReviewSchema.index({ module: 1, reviewer: 1 }, { unique: true });

// Index for fast "how many approvals does this module have?" queries
moduleReviewSchema.index({ module: 1, decision: 1 });

module.exports = mongoose.model('ModuleReview', moduleReviewSchema);
module.exports.default = module.exports;