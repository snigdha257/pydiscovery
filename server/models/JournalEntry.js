// models/JournalEntry.js
const mongoose = require('mongoose');

const journalEntrySchema = new mongoose.Schema(
  {
    learner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Learner',
      required: true,
    },
    module: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    philosophyTags: {
      type: [String],
      default: [],
    },
    source: {
      type: String,
      enum: ['feynman_engine', 'manual', 'reflection'],
      default: 'manual',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('JournalEntry', journalEntrySchema);