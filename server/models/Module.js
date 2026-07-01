// models/Module.js
const mongoose = require('mongoose');
const { ModuleSchema } = require('../../shared/schemas.js');

const moduleSchema = new mongoose.Schema(
  {
    moduleId: {
      type: String,
      required: true,
      unique: true,
    },
    tier: {
      type: Number,
      required: true,
      min: 0,
      max: 5,
    },
    title: {
      type: String,
      required: true,
    },
    philosophyAnchor: {
      thinker:     { type: String, required: true },
      work:        { type: String, required: true },
      year:        { type: Number, required: true },
      connection:  { type: String, required: true },
      layerIntroduced: { type: String, required: true },
    },
    bloomLevels: {
      type: [Number],
      required: true,
    },
    vygotskyZone: {
      min: { type: Number, required: true },
      max: { type: Number, required: true },
    },
    prerequisiteModules: {
      type: [String],
      default: [],
    },
    estimatedDurationMinutes: {
      layer1: { type: Number, default: 0 },
      layer2: { type: Number, default: 0 },
      layer3: { type: Number, default: 0 },
    },
    spacedReviewTriggerDays: {
      type: Number,
      default: 3,
    },
    themeVariants: {
      type: Map,
      of: String,
      default: {},
    },
    socraticQuestions: {
      type: [String],
      validate: [
        {
          validator: v => v && v.length >= 3,
          msg: 'socraticQuestions must have at least 3 items',
        },
      ],
    },
    governanceStatus: {
      type: String,
      enum: ['draft', 'in_review', 'published'],
      default: 'draft',
    },
    // Vector embedding for similarity search (Step 23)
    embedding: {
      type: [Number],
      select: false,
    },
  },
  { timestamps: true }
);

// Index for fast DAG traversal: "which modules depend on X?"
moduleSchema.index({ prerequisiteModules: 1 });

// Cross-validate against Zod schema (includes vygotskyZone.min ≤ max)
moduleSchema.pre('validate', async function () {
  const data = this.toObject();
  // Mongoose Map fields stay as Map instances after toObject();
  // Zod's z.record() needs a plain object — convert on the way in.
  if (data.themeVariants && data.themeVariants instanceof Map) {
    data.themeVariants = Object.fromEntries(data.themeVariants);
  }
  const result = ModuleSchema.safeParse(data);
  if (!result.success) {
    throw result.error;
  }
});

module.exports = mongoose.model('Module', moduleSchema);
module.exports.default = module.exports;