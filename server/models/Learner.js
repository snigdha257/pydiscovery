// models/Learner.js
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { LearnerSchema } = require('../../shared/schemas.js');

const learnerSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    zpdScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    bloomLevelReached: {
      type: Number,
      min: 0,
      max: 6,
      default: 0,
    },
    activeTheme: {
      type: String,
      default: 'turing',
    },
    currentTier: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    reviewQueue: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ReviewCard',
      },
    ],
    lastActive: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// ── JWT helper ────────────────────────────────────────────────

learnerSchema.methods.generateJWT = function () {
  return jwt.sign(
    {
      id:          this._id,
      zpdScore:    this.zpdScore,
      activeTheme: this.activeTheme,
      currentTier: this.currentTier,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Cross-validate against Zod schema
learnerSchema.pre('validate', async function () {
  const data = this.toObject();
  const result = LearnerSchema.safeParse(data);
  if (!result.success) {
    throw result.error;
  }
});

module.exports = mongoose.model('Learner', learnerSchema);
module.exports.default = module.exports;