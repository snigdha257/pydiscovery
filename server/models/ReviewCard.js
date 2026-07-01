// models/ReviewCard.js
const mongoose = require('mongoose');

const reviewCardSchema = new mongoose.Schema(
  {
    learner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Learner',
      required: true,
    },
    module: {
      type: String,  // Module.moduleId
      required: true,
    },
    easeFactor: {
      type: Number,
      default: 2.5,
      min: 0,
    },
    intervalDays: {
      type: Number,
      default: 1,
      min: 0,
    },
    nextReviewDate: {
      type: Date,
      default: Date.now,
    },
    repetitionCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

// SRS queue: find all due cards for a learner sorted by nextReviewDate
reviewCardSchema.index({ learner: 1, nextReviewDate: 1 });

module.exports = mongoose.model('ReviewCard', reviewCardSchema);