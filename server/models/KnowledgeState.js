// models/KnowledgeState.js
const mongoose = require('mongoose');
const { KnowledgeStateSchema } = require('../../shared/schemas.js');

const knowledgeStateSchema = new mongoose.Schema(
  {
    learner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Learner',
      required: true,
    },
    module: {
      type: String,   // references Module.moduleId
      required: true,
    },
    pLearned: {
      type: Number,
      min: 0,
      max: 1,
      required: true,
    },
    pSlip: {
      type: Number,
      min: 0,
      max: 1,
      required: true,
    },
    pGuess: {
      type: Number,
      min: 0,
      max: 1,
      required: true,
    },
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    explanationQuality: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    layersCompleted: {
      type: [Number],
      validate: {
        validator: v => v && v.every(l => [1, 2, 3].includes(l)),
        msg: 'layersCompleted must only contain values 1, 2, or 3',
      },
      default: [],
    },
  },
  { timestamps: true }
);

// One knowledge state per learner-module pair
knowledgeStateSchema.index({ learner: 1, module: 1 }, { unique: true });

// Cross-validate against Zod schema
knowledgeStateSchema.pre('validate', async function () {
  const data = {
    learnerId: this.learner?.toString(),
    moduleId: this.module,
    pLearned: this.pLearned,
    pSlip: this.pSlip,
    pGuess: this.pGuess,
    lastSeen: this.lastSeen,
    explanationQuality: this.explanationQuality,
    layersCompleted: this.layersCompleted,
  };
  const result = KnowledgeStateSchema.safeParse(data);
  if (!result.success) {
    throw result.error;
  }
});

module.exports = mongoose.model('KnowledgeState', knowledgeStateSchema);
module.exports.default = module.exports;