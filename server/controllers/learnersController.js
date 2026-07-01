// learnersController.js — Learner CRUD + profile management
// Thin controller: all non-trivial logic delegates to services.
'use strict';

const Learner            = require('../models/Learner');
const KnowledgeState     = require('../models/KnowledgeState');
const { AppError }       = require('../middleware/errorHandler');
const { validate }       = require('../middleware/validate');
const { LearnerSchema }  = require('../../shared/schemas.js');
const { z }              = require('../../shared/schemas.js');
const knowledgeTracing   = require('../services/knowledgeTracingService');
const curriculumGraph    = require('../services/curriculumGraphService');

// ── Validation schemas ────────────────────────────────────────────────────────
const updateProfileSchema = LearnerSchema.partial();

// ── GET / ─────────────────────────────────────────────────────────────────────
async function getAll(req, res, next) {
  try {
    const learners = await Learner.find()
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: learners });
  } catch (err) { next(err); }
}

// ── GET /:id ─────────────────────────────────────────────────────────────────
async function getOne(req, res, next) {
  try {
    const learner = await Learner.findById(req.params.id)
      .select('-passwordHash')
      .lean();

    if (!learner) throw new AppError('Learner not found', 404);
    res.json({ success: true, data: learner });
  } catch (err) { next(err); }
}

// ── GET /:id/progress ─────────────────────────────────────────────────────────
// Returns per-module knowledge state + curriculum path for the learner.
async function getProgress(req, res, next) {
  try {
    const { id } = req.params;

    const [states, path] = await Promise.all([
      KnowledgeState.find({ learnerId: id }).lean(),
      curriculumGraph.getLearningPath(id),
    ]);

    res.json({
      success: true,
      data: { states, path },
    });
  } catch (err) { next(err); }
}

// ── PATCH /:id ────────────────────────────────────────────────────────────────
async function update(req, res, next) {
  try {
    // Also allow isAuthenticated's req.learner._id to match, so users can update themselves
    const { id } = req.params;
    if (req.learner && req.learner._id.toString() !== id) {
      throw new AppError('Not authorised to update this profile', 403);
    }

    // Validate body before update
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.errors.map(e => ({ path: e.path.join('.'), message: e.message }));
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }

    const learner = await Learner.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true },
    ).select('-passwordHash');

    if (!learner) throw new AppError('Learner not found', 404);

    res.json({ success: true, data: learner });
  } catch (err) { next(err); }
}

// ── PATCH /me/progress — update knowledge state for a module/layer completion
async function patchProgress(req, res, next) {
  try {
    const learnerId = req.learner._id.toString();
    const { moduleId, layerCompleted, hypothesisAccuracy, hypothesisCorrect } = req.body;

    const update = {};
    if (layerCompleted !== undefined) update['layersCompleted'] = layerCompleted;
    if (hypothesisAccuracy !== undefined) update['hypothesisAccuracy'] = hypothesisAccuracy;
    if (hypothesisCorrect !== undefined) update['predictionCorrect'] = hypothesisCorrect;

    const state = await KnowledgeState.findOneAndUpdate(
      { learner: learnerId, module: moduleId },
      { $set: { ...update, lastSeen: new Date() }, $setOnInsert: { learner: learnerId, module: moduleId, pLearned: 0, pSlip: 0.1, pGuess: 0.2 } },
      { new: true, upsert: true, runValidators: true },
    );

    res.json({ success: true, data: state });
  } catch (err) { next(err); }
}

// ── DELETE /:id ───────────────────────────────────────────────────────────────
async function remove(req, res, next) {
  try {
    const learner = await Learner.findByIdAndDelete(req.params.id);
    if (!learner) throw new AppError('Learner not found', 404);

    // Cascade-delete related records
    await Promise.all([
      KnowledgeState.deleteMany({ learnerId: req.params.id }),
    ]);

    res.json({ success: true, message: 'Learner deleted' });
  } catch (err) { next(err); }
}

module.exports = {
  getAll,
  getOne,
  getProgress,
  update,
  remove,
  patchProgress,
};