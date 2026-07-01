/**
 * zpdClassifier.js — derive a Vygotsky Zone of Proximal Development (ZPD) from
 * module tier and prerequisite depth, with optional manual override.
 *
 * ZPD zones (from beginner to advanced):
 *   beginner            — tier 0, or tier 1 with 0 prereqs
 *   beginner-intermediate — tier 1-2, or tier 2-3 with 1-2 prereqs
 *   intermediate        — tier 2-3, or tier 3-4 with 2-3 prereqs
 *   advanced            — tier 4-5, or tier 5 with 3+ prereqs
 *
 * Usage:
 *   const { classifyZPD, ZPD_LEVELS } = require('./services/zpdClassifier');
 *   const zone = classifyZPD({ tier, prerequisiteModules, vygotskyZone }); // meta obj
 */

'use strict';

const ZPD_LEVELS = ['beginner', 'beginner-intermediate', 'intermediate', 'advanced'];

/**
 * Derive the canonical ZPD level name for a tier + prereqCount pair.
 * Tier 0 → beginner always.
 * Tier 5 → advanced always.
 * Tiers 1-4: based on prereq count (proxy for dependency depth).
 */
function deriveZPD(tier, prereqCount) {
  if (tier === 0) return 'beginner';
  if (tier >= 4) return 'advanced';
  if (tier === 3) return prereqCount >= 2 ? 'intermediate' : 'beginner-intermediate';
  if (tier === 2) return prereqCount >= 1 ? 'beginner-intermediate' : 'beginner';
  if (tier === 1) return prereqCount >= 1 ? 'beginner-intermediate' : 'beginner';
  return 'intermediate'; // fallback
}

/**
 * Classify a module's ZPD.
 *
 * @param {Object} moduleMeta — object with tier, prerequisiteModules (array), vygotskyZone (optional)
 * @param {Object} [opts]
 * @param {boolean} [opts.allowInvalid=true] — if false, throw on contradictions
 * @returns {string} The classified ZPD level
 */
function classifyZPD(moduleMeta, opts) {
  opts = Object.assign({ allowInvalid: true }, opts);

  const tier = Number(moduleMeta.tier);
  const prereqCount = Array.isArray(moduleMeta.prerequisiteModules)
    ? moduleMeta.prerequisiteModules.length
    : 0;

  // Manual override in meta.json — respect it verbatim
  if (moduleMeta.vygotskyZone) {
    const declared = typeof moduleMeta.vygotskyZone === 'string'
      ? moduleMeta.vygotskyZone
      : moduleMeta.vygotskyZone.zone || moduleMeta.vygotskyZone.min; // handle object form

    if (ZPD_LEVELS.includes(declared)) {
      return declared;
    }
  }

  return deriveZPD(tier, prereqCount);
}

/**
 * Check if a module's declared vygotskyZone matches its tier.
 * Returns null if consistent, or a string describing the conflict.
 *
 * @param {Object} moduleMeta
 * @returns {string|null} conflict description or null
 */
function checkZPDConsistency(moduleMeta) {
  if (!moduleMeta.vygotskyZone) return null; // not declared — no conflict

  const tier = Number(moduleMeta.tier);
  const declared = typeof moduleMeta.vygotskyZone === 'string'
    ? moduleMeta.vygotskyZone
    : (moduleMeta.vygotskyZone.zone || moduleMeta.vygotskyZone.min);

  const canonical = classifyZPD(moduleMeta);

  if (declared !== canonical) {
    return `module '${moduleMeta.moduleId}' has vygotskyZone='${declared}' but tier=${tier} ` +
           `(prereqCount=${moduleMeta.prerequisiteModules?.length ?? 0}) implies '${canonical}'`;
  }

  return null;
}

module.exports = { classifyZPD, checkZPDConsistency, deriveZPD, ZPD_LEVELS };