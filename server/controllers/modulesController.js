// modulesController.js — Module/curriculum CRUD + curriculum graph queries
'use strict';

const Module            = require('../models/Module');
const { AppError }      = require('../middleware/errorHandler');
const curriculumGraph   = require('../services/curriculumGraphService');
const { ModuleSchema }  = require('../../shared/schemas.js');

// ── GET / ─────────────────────────────────────────────────────────────────────
async function getAll(req, res, next) {
  try {
    const { tier, bloomLevel, limit = 50 } = req.query;
    const filter = {};
    if (tier != null)        filter.tier            = Number(tier);
    if (bloomLevel != null)  filter.targetBloomLevel = Number(bloomLevel);

    const modules = await Module.find(filter)
      .sort({ tier: 1, moduleId: 1 })
      .limit(Number(limit))
      .lean();

    res.json({ success: true, data: modules });
  } catch (err) { next(err); }
}

// ── GET /:moduleId ────────────────────────────────────────────────────────────
async function getOne(req, res, next) {
  try {
    const module_ = await Module.findOne({ moduleId: req.params.moduleId }).lean();
    if (!module_) throw new AppError(`Module ${req.params.moduleId} not found`, 404);
    res.json({ success: true, data: module_ });
  } catch (err) { next(err); }
}

// ── GET /:moduleId/path ───────────────────────────────────────────────────────
// Returns the curriculum graph path for a learner with readiness flags.
async function getModulePath(req, res, next) {
  try {
    const { moduleId } = req.params;
    const learnerId = req.learner?._id?.toString() ?? req.query.learnerId;

    if (!learnerId) throw new AppError('learnerId is required', 400);

    const [module_, path] = await Promise.all([
      Module.findOne({ moduleId }).lean(),
      curriculumGraph.getLearningPath(learnerId),
    ]);

    if (!module_) throw new AppError(`Module ${moduleId} not found`, 404);

    const learnerPath   = path.find(p => p.moduleId === moduleId) ?? null;
    const prereqsMet    = await curriculumGraph.canAccessModule(learnerId, moduleId);
    const prereqDetails = (module_.prerequisiteModules ?? []).map(pid => {
      const p = path.find(m => m.moduleId === pid);
      return { moduleId: pid, pLearned: p?.pLearned ?? 0, ready: p?.ready ?? false };
    });

    res.json({
      success: true,
      data: {
        module:       module_,
        currentState: learnerPath,
        prereqsMet,
        canAccess:    prereqsMet,
      },
    });
  } catch (err) { next(err); }
}

// ── POST / ────────────────────────────────────────────────────────────────────
async function create(req, res, next) {
  try {
    const parsed = ModuleSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.errors.map(e => ({ path: e.path.join('.'), message: e.message }));
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }

    const existing = await Module.findOne({ moduleId: parsed.data.moduleId });
    if (existing) throw new AppError(`Module ${parsed.data.moduleId} already exists`, 409);

    const module_ = new Module(parsed.data);
    await module_.save();

    res.status(201).json({ success: true, data: module_.toObject() });
  } catch (err) { next(err); }
}

// ── DELETE /:moduleId ─────────────────────────────────────────────────────────
async function remove(req, res, next) {
  try {
    const module_ = await Module.findOneAndDelete({ moduleId: req.params.moduleId });
    if (!module_) throw new AppError(`Module ${req.params.moduleId} not found`, 404);
    res.json({ success: true, message: 'Module deleted' });
  } catch (err) { next(err); }
}

module.exports = {
  getAll,
  getOne,
  getModulePath,
  create,
  remove,
};