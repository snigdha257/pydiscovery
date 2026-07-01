// curriculumGraphService.js
// ─────────────────────────────────────────────────────────────────────────────
// Implements the directed-acyclic-graph (DAG) described in §6.1.
//
// Graph representation
//   adjacency list:  Map<moduleId → Set<moduleId>>
//   Each key is a module that exists; its value is the set of modules that
//   directly depend on it (forward edges).
//
//   edges run from dependency → dependent:
//     prerequisiteModules: ['PY-001', 'PY-002']
//     PY-001 ──► this-module
//     PY-002 ──► this-module
//
// DAG invariants (enforced)
//   • No module may appear as its own ancestor (cycle detection via DFS)
//   • Every referenced prerequisite must exist in the graph
//   • getNextUnlockedModules requires ALL prerequisites to have layer 3 complete
//     (no partial credit — you must finish a module entirely before advancing)
//
// Public API
//   buildGraph()              → { adjacency, modules }  (loads published only)
//   detectCycles(adjacency)  → throws AppError if a cycle exists
//   getAvailablePaths(adjacency, fromModuleId)
//                              → string[][]  every forward path from that node
//   getNextUnlockedModules(adjacency, modules, learnerId)
//                              → Module[]  modules whose prereqs are all satisfied
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

// Deferred requires so the service can be imported before Mongoose is connected
// (important for vitest — models are registered after connection in beforeAll).
// Getters are re-evaluated on every call so require cache is safe to clear.
const Module         = () => require('../models/Module');
const KnowledgeState = () => require('../models/KnowledgeState');

/** @type {import('../middleware/errorHandler')} */
let _errorHandler;
const errorHandler = () => _errorHandler || (_errorHandler = require('../middleware/errorHandler'));

/**
 * Load every published module and build the adjacency list.
 *
 * @returns {{ adjacency: Map<string,Set<string>>, modules: Map<string,object> }}
 *   adjacency  — prereq → set of modules that depend on it
 *   modules    — moduleId → plain module object (for cheap lookups)
 */
async function buildGraph() {
  const docs = await Module().find({ governanceStatus: 'published' })
    .select('moduleId prerequisiteModules')
    .lean();

  /** @type {Map<string, Set<string>>} */
  const adjacency  = new Map();
  /** @type {Map<string, object>} */
  const modules    = new Map();

  // Initialise every module so orphans (no prereqs, nothing depends on them)
  // still appear in the graph.
  for (const doc of docs) {
    adjacency.set(doc.moduleId, new Set());
    modules.set(doc.moduleId, doc);
  }

  // Wire edges: for every (dependent ← prereq) relationship, add prereq → dependent
  for (const doc of docs) {
    for (const prereq of (doc.prerequisiteModules || [])) {
      if (adjacency.has(prereq)) {
        adjacency.get(prereq).add(doc.moduleId);
      }
      // Silently ignore dangling prereqs — they are reported separately
      // by validateContent.js and should not crash graph building here.
    }
  }

  return { adjacency, modules };
}

/**
 * Throws an AppError (422) if the graph contains a cycle.
 * Uses iterative DFS with three-colour marking (white/grey/black).
 *
 * Cycle example: A → B → C → A  →  throws with a readable message listing
 * the cycle nodes.
 *
 * @param {Map<string, Set<string>>} adjacency
 */
function detectCycles(adjacency) {
  /** @type {Map<string, 0|1|2>} */  // 0=white, 1=grey, 2=black
  const colour = new Map();
  for (const id of adjacency.keys()) colour.set(id, 0);

  /** @type {string[]} path accumulator for the error message */
  const path = [];

  function* dfs(nodeId) {
    colour.set(nodeId, 1);   // grey — in current recursion stack
    path.push(nodeId);

    for (const neighbour of (adjacency.get(nodeId) || [])) {
      if (colour.get(neighbour) === 1) {
        // Back-edge found — extract the cycle from the path
        const cycleStart = path.indexOf(neighbour);
        const cycle = path.slice(cycleStart).concat(neighbour);
        const { AppError } = errorHandler();
        throw new AppError(
          `Cycle detected in curriculum graph: ${cycle.join(' → ')}`,
          422
        );
      }
      if (colour.get(neighbour) === 0) {
        yield* dfs(neighbour);
      }
    }

    path.pop();
    colour.set(nodeId, 2);   // black — fully processed
  }

  for (const nodeId of adjacency.keys()) {
    if (colour.get(nodeId) === 0) {
      try {
        for (const _ of dfs(nodeId)) { /* exhaust */ }
      } catch (err) {
        if (err instanceof errorHandler().AppError) throw err;
        throw err;
      }
    }
  }
  // No cycle found — DAG invariant holds
}

/**
 * Returns every distinct forward path starting from `fromModuleId`.
 *
 * A "path" is an ordered array of moduleIds starting at `fromModuleId`
 * and following adjacency edges.  Paths are terminated at leaf nodes
 * (modules with no forward edges).
 *
 * Because a DAG can have exponentially many paths, this method
 * imposes a `maxPaths` cap (default 100) and returns early if exceeded.
 * Dead ends (nodes with no forward edges) are included as single-element paths.
 *
 * @param {Map<string, Set<string>>} adjacency
 * @param {string} fromModuleId
 * @param {{ maxPaths?: number }} [options]
 * @returns {string[][]}
 */
function getAvailablePaths(adjacency, fromModuleId, options = {}) {
  const { maxPaths = 100 } = options;

  /** @type {string[][]} */
  const results = [];

  function backtrack(nodeId, path) {
    const outgoing = adjacency.get(nodeId) || [];

    if (outgoing.size === 0) {
      // Dead end — record the completed path
      results.push([...path]);
      return;
    }

    for (const next of outgoing) {
      if (results.length >= maxPaths) return;
      path.push(next);
      backtrack(next, path);
      path.pop();
    }
  }

  if (!adjacency.has(fromModuleId)) {
    const { AppError } = errorHandler();
    throw new AppError(`Module '${fromModuleId}' not found in graph`, 404);
  }

  backtrack(fromModuleId, [fromModuleId]);
  return results;
}

/**
 * Returns every module whose full prerequisite set is satisfied.
 *
 * "Satisfied" means: for every moduleId in prerequisiteModules,
 * there exists a KnowledgeState document for this learner that includes
 * 'layer3' in its layersCompleted array.
 *
 * A module with no prerequisites is immediately available.
 *
 * @param {Map<string, Set<string>>} adjacency
 * @param {Map<string, object>} modules
 * @param {string} learnerId  Mongoose _id
 * @returns {Promise<object[]>}  array of module objects (lean)
 */
async function getNextUnlockedModules(adjacency, modules, learnerId) {
  // Fetch all KnowledgeState docs for this learner in one query
  const states = await KnowledgeState().find({ learner: learnerId }).lean();

  // Build a Set of moduleIds where layer3 is complete
  /** @type {Set<string>} */
  const completedWithLayer3 = new Set();
  for (const s of states) {
    if (s.layersCompleted.includes(3)) {
      completedWithLayer3.add(s.module);
    }
  }

  const unlocked = [];

  for (const [moduleId, mod] of modules.entries()) {
    // Skip modules the learner has already completed (has layer 3)
    if (completedWithLayer3.has(moduleId)) {
      continue;
    }

    const prereqs = mod.prerequisiteModules || [];

    // All prerequisites must have layer 3 complete
    const allSatisfied = prereqs.every(p => completedWithLayer3.has(p));
    if (allSatisfied) {
      unlocked.push(mod);
    }
  }

  return unlocked;
}

module.exports = { buildGraph, detectCycles, getAvailablePaths, getNextUnlockedModules };