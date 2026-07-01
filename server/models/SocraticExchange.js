// models/SocraticExchange.js
const mongoose = require('mongoose');
const { SocraticExchangeSchema } = require('../../shared/schemas.js');

const socraticMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['learner', 'tutor'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    questionTier: {
      type: Number,
      min: 0,
      max: 6,
      default: 0,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const socraticExchangeSchema = new mongoose.Schema(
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
    messages: {
      type: [socraticMessageSchema],
      default: [],
    },
    resolved: {
      type: Boolean,
      default: false,
    },
    misconceptionsIdentified: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

// Cross-validate against Zod schema
socraticExchangeSchema.pre('validate', async function () {
  const data = {
    id: this._id?.toString() ?? '',
    learnerId: this.learner?.toString(),
    moduleId: this.module,
    messages: this.messages,
    resolved: this.resolved,
    misconceptionsIdentified: this.misconceptionsIdentified,
  };
  const result = SocraticExchangeSchema.safeParse(data);
  if (!result.success) {
    throw result.error;
  }
});

module.exports = mongoose.model('SocraticExchange', socraticExchangeSchema);
module.exports.default = module.exports;