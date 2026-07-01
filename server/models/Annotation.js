const mongoose = require('mongoose');

const annotationSchema = new mongoose.Schema(
  {
    learner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Learner',
      required: true,
      index: true,
    },
    moduleId: {
      type: String,
      required: true,
      index: true,
    },
    lineNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    note: {
      type: String,
      required: true,
      maxLength: 500,
    },
  },
  { timestamps: true }
);

// One annotation per learner per line per module
annotationSchema.index(
  { learner: 1, moduleId: 1, lineNumber: 1 },
  { unique: true }
);

// Query helper — get all annotations for a learner+module
annotationSchema.statics.forLearnerModule = function (learnerId, moduleId) {
  return this.find({ learner: learnerId, moduleId })
    .sort({ lineNumber: 1 })
    .lean();
};

module.exports = mongoose.model('Annotation', annotationSchema);