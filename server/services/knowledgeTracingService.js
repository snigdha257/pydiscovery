// knowledgeTracingService.js — Learning Engine: knowledge-state computation
// All non-pure-CRUD logic for learner <-> module knowledge lives here.
// Controllers call these functions; services are the single swap point.
'use strict';

const KnowledgeState = require('../models/KnowledgeState');
const Learner        = require('../models/Learner');
const Module         = require('../models/Module');
const { AppError }   = require('../middleware/errorHandler');

/**
 * Given a learner's current state on a module, compute the next bloom level
 * to target using Vygotsky's ZPD principle (scaffold just above current ability).
 *
 * Logic:
 *  1. Find the highest bloomLevel the learner has already "mastered"
 *     (pLearned ≥ 0.85 and not currently slipping).
 *  2. If they are already at or above the module's targetBloomLevel → done.
 *  3. Else return the next unfilled bloom level (min of module.targetBloomLevel,
 *     highestCompleted + 1).
 */
async function getNextTargetBloomLevel(learnerId, moduleId) {
  const [state, module_] = await Promise.all([
    KnowledgeState.findOne({ learnerId, moduleId }),
    Module.findOne({ moduleId }).lean(),
  ]);

  if (!module_) throw new AppError(`Module ${moduleId} not found`, 404);
  if (!state)   return module_.targetBloomLevel ?? 1;

  const mastered = state.layersCompleted.filter(
    l => l.mastered   // pill struct has { level, mastered }
           ? l.mastered
           : false,
  ).map(l => l.level ?? l);

  const highestMastered = mastered.length ? Math.max(...mastered) : 0;
  return Math.min(highestMastered + 1, module_.targetBloomLevel ?? 1);
}

/**
 * Update the knowledge state after a learning interaction.
 * Called by the tutor controller after each Socratic exchange.
 */
async function recordInteraction(learnerId, moduleId, interaction) {
  const state = await KnowledgeState.findOne({ learnerId, moduleId });
  if (!state) {
    throw new AppError('No KnowledgeState found — call createState first', 400);
  }

  // Simple update — adjust pLearned up by a tiny amount, record interaction
  state.pLearned = Math.min(1, state.pLearned + 0.01);
  state.explanationQuality = interaction.explanationQuality ?? state.explanationQuality;
  if (interaction.bloomLevelReached > (state.bloomLevelReached ?? 0)) {
    state.bloomLevelReached = interaction.bloomLevelReached;
  }
  state.lastActivityAt = new Date();

  await state.save();
  return state;
}

/**
 * Initialise a fresh KnowledgeState for a learner on a module.
 * Called when a learner first opens a module.
 */
async function createState(learnerId, moduleId) {
  const [learner, module_] = await Promise.all([
    Learner.findById(learnerId).lean(),
    Module.findOne({ moduleId }).lean(),
  ]);

  if (!learner) throw new AppError(`Learner ${learnerId} not found`, 404);
  if (!module_) throw new AppError(`Module ${moduleId} not found`, 404);

  const existing = await KnowledgeState.findOne({ learnerId, moduleId });
  if (existing) return existing; // already exists

  const state = new KnowledgeState({
    learnerId,
    moduleId,
    pLearned: 0,
    pSlip:    0,
    pGuess:   0,
    explanationQuality: 0,
    layersCompleted: [],
    lastActivityAt: new Date(),
  });

  await state.save();
  return state;
}

/**
 * Recompute the learner's global ZPD score (weighted average across all modules).
 * Called when tier changes need to be recalculated.
 */
async function recomputeZpdScore(learnerId) {
  const states = await KnowledgeState.find({ learnerId }).lean();
  if (!states.length) return 0;

  const weights = states.map(s => {
    const mod = Module.findOne({ moduleId: s.moduleId }).lean();
    return mod ? mod.weight ?? 1 : 1;
  });
  const total = weights.reduce((a, b) => a + b, 0);

  const weighted = states.reduce((sum, s, i) => {
    return sum + (s.pLearned * weights[i]);
  }, 0);

  const score = total > 0 ? weighted / total : 0;

  await Learner.findByIdAndUpdate(learnerId, { zpdScore: score });
  return score;
}

module.exports = {
  getNextTargetBloomLevel,
  recordInteraction,
  createState,
  recomputeZpdScore,
};