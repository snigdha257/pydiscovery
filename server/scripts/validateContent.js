#!/usr/bin/env node
/**
 * validateContent.js — Content + governance integrity checker
 * ─────────────────────────────────────────────────────────────────
 * Run:  node scripts/validateContent.js
 * CI:   npm run validate:content  (wired into CI workflow)
 *
 * Six checks are performed on every content/modules/<id>/ directory:
 *
 *   0. DAG cycle detection — every published module must form a valid DAG;
 *      detectCycles() throws if any cycle exists.
 *
 *   1. File structure  — meta.json, layer-1.mdx, layer-2.mdx, layer-3.mdx
 *                        must all be present; socraticQuestions ≥ 3.
 *
 *   2. Zod schema      — meta.json parsed against ModuleSchema (shared/).
 *
 *   3. DAG integrity   — every prerequisiteModules[id] must point to
 *                        an existing module folder (no dangling edges).
 *
 *   4. Bibliography    — philosophyAnchor.thinker + .work must appear
 *                        together in content/bibliography.json (never free text).
 *
 *   5. Governance      — if governanceStatus === 'published', the module
 *                        must have exactly 2 distinct approving reviews
 *                        in the ModuleReview MongoDB collection.
 *                        No published module may ship without peer review.
 *
 * Exit code 0  = all checks passed.
 * Exit code 1  = one or more violations (message printed before exit).
 */

'use strict';

const path = require('path');
const fs   = require('fs');

require('dotenv').config();
require('../config/env');   // exits early if env is malformed

const { connect }       = require('../config/db');
const { z }             = require('../../shared/schemas.js');
const { buildGraph, detectCycles } = require('../services/curriculumGraphService');
const { checkZPDConsistency } = require('../services/zpdClassifier');

// ── Path constants ────────────────────────────────────────────────────────────
const CONTENT_ROOT = path.resolve(__dirname, '../../content');
const MODULES_DIR  = path.join(CONTENT_ROOT, 'modules');
const BIB_FILE     = path.join(CONTENT_ROOT, 'bibliography.json');

// ── Load bibliography once (check 4) ─────────────────────────────────────────
let bibliography;
try {
  bibliography = JSON.parse(fs.readFileSync(BIB_FILE, 'utf8'));
} catch (err) {
  console.error(`[validateContent] FATAL: cannot read bibliography.json: ${err.message}`);
  process.exit(1);
}

const bibKeys = new Set(
  bibliography.map(e => `${e.thinker} :: ${e.work}`)
);

// ── Module Zod schema (mirrors shared/schemas.ts — single source of truth) ───
const VygotskyZoneSchema = z
  .object({ min: z.number(), max: z.number() })
  .refine(d => d.min <= d.max, {
    message: 'vygotskyZone.min must be ≤ vygotskyZone.max',
  });

const ModuleSchema = z.object({
  moduleId:               z.string().min(1),
  tier:                   z.number().int().min(0).max(5),
  title:                  z.string().min(1),
  governanceStatus:       z.enum(['draft', 'in_review', 'published']).default('draft'),
  philosophyAnchor: z.object({
    thinker:    z.string().min(1),
    work:       z.string().min(1),
    year:       z.number().int().min(0),
    connection: z.string().min(1),
    layerIntroduced: z.enum(['layer1', 'layer2', 'layer3']),
  }),
  bloomLevels:           z.array(z.number().int().min(0).max(6)).min(1),
  vygotskyZone:          VygotskyZoneSchema,
  prerequisiteModules:   z.array(z.string().min(1)),
  estimatedDurationMinutes: z.object({
    layer1: z.number().int().min(0),
    layer2: z.number().int().min(0),
    layer3: z.number().int().min(0),
  }),
  spacedReviewTriggerDays: z.number().int().min(0),
  themeVariants:        z.record(z.string(), z.string()),
  socraticQuestions: z
    .array(z.string().min(1, 'each socraticQuestions item must be non-empty'))
    .min(3, 'socraticQuestions must have at least 3 items'),
});

// ── Collect module directories ────────────────────────────────────────────────
let moduleFolders;
try {
  moduleFolders = fs.readdirSync(MODULES_DIR);
} catch (err) {
  console.error(`[validateContent] FATAL: cannot read modules directory: ${err.message}`);
  process.exit(1);
}

const existingModuleIds = new Set(moduleFolders);

// ── Accumulate violations ─────────────────────────────────────────────────────
const violations = [];

async function runChecks() {
  await connect();

  // Require models after connection is established
  const Module       = require('../models/Module');
  const ModuleReview = require('../models/ModuleReview');

  // ── Check 0: DAG cycle detection ──────────────────────────────────────────
  // Run before any other graph checks. A cycle means nothing can be unlocked.
  const { adjacency } = await buildGraph();
  try {
    detectCycles(adjacency);
  } catch (err) {
    violations.push(`[graph] Cycle detected: ${err.message}`);
  }

  for (const moduleId of moduleFolders) {
    const moduleDir = path.join(MODULES_DIR, moduleId);

    // ── Check 1a: required files ────────────────────────────────────────────
    for (const requiredFile of ['meta.json', 'layer-1.mdx', 'layer-2.mdx', 'layer-3.mdx']) {
      if (!fs.existsSync(path.join(moduleDir, requiredFile))) {
        violations.push(`[${moduleId}] missing required file: ${requiredFile}`);
      }
    }

    const metaPath = path.join(moduleDir, 'meta.json');
    if (!fs.existsSync(metaPath)) {
      continue;   // already flagged above
    }

    // ── Check 1b: socraticQuestions ≥ 3 ────────────────────────────────────
    let rawMeta;
    try {
      rawMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch (err) {
      violations.push(`[${moduleId}] meta.json is not valid JSON: ${err.message}`);
      continue;
    }

    if (!Array.isArray(rawMeta.socraticQuestions) || rawMeta.socraticQuestions.length < 3) {
      violations.push(
        `[${moduleId}] socraticQuestions has ${Array.isArray(rawMeta.socraticQuestions) ? rawMeta.socraticQuestions.length : 0} entries, minimum is 3`
      );
    }

    // ── Check 2: Zod schema ─────────────────────────────────────────────────
    const result = ModuleSchema.safeParse(rawMeta);
    if (!result.success) {
      for (const issue of result.error.issues) {
        violations.push(
          `[${moduleId}] Schema violation — ${issue.path.join('.')}: ${issue.message}`
        );
      }
      continue;
    }

    const meta = result.data;

    // ── Check 3: DAG integrity ──────────────────────────────────────────────
    for (const prereq of meta.prerequisiteModules) {
      if (!existingModuleIds.has(prereq)) {
        violations.push(
          `[${moduleId}] Dangling prerequisite '${prereq}' — no module folder exists`
        );
      }
    }

    // ── Check 4: Bibliography cross-reference ───────────────────────────────
    const bibKey = `${meta.philosophyAnchor.thinker} :: ${meta.philosophyAnchor.work}`;
    if (!bibKeys.has(bibKey)) {
      violations.push(
        `[${moduleId}] Bibliography mismatch — thinker="${meta.philosophyAnchor.thinker}" ` +
          `work="${meta.philosophyAnchor.work}" has no entry in content/bibliography.json`
      );
    }

    // ── Check 6: ZPD tier-zone consistency (published modules only) ──────────
    if (meta.governanceStatus === 'published') {
      const conflict = checkZPDConsistency(meta);
      if (conflict) {
        violations.push(`[${moduleId}] ${conflict}`);
      }
    }

    // ── Check 5: Governance gate ────────────────────────────────────────────
    // Only enforced when status === 'published'.
    // A module may only ship as 'published' when it has exactly 2 distinct
    // approvals in the ModuleReview collection.
    if (meta.governanceStatus === 'published') {
      const mod = await Module.findOne({ moduleId }).select('_id');

      if (!mod) {
        violations.push(
          `[${moduleId}] governanceStatus='published' but module has no database record — ` +
            'run governance setup before publishing'
        );
      } else {
        const approvals = await ModuleReview.find({
          module:   mod._id,
          decision: 'approve',
        }).select('reviewer');

        const distinctReviewerIds = new Set(
          approvals.map(r => r.reviewer.toString())
        );

        if (distinctReviewerIds.size === 0) {
          violations.push(
            `[${moduleId}] governanceStatus='published' but has 0 approving reviews — ` +
              'exactly 2 distinct approvals are required'
          );
        } else if (distinctReviewerIds.size === 1) {
          violations.push(
            `[${moduleId}] governanceStatus='published' but has only 1 approving review — ` +
              'exactly 2 distinct approvals are required'
          );
        } else if (distinctReviewerIds.size > 2) {
          violations.push(
            `[${moduleId}] governanceStatus='published' but has ${distinctReviewerIds.size} approvals — ` +
              'at most 2 distinct approvals are allowed'
          );
        }
      }
    }
  }

  // ── Report ─────────────────────────────────────────────────────────────────
  if (violations.length === 0) {
    console.log(
      `\n  validateContent  ✓  ${moduleFolders.length} module(s) checked, ` +
        'all checks passed\n'
    );
    process.exit(0);
  }

  console.error('\n  validateContent  ✗  FAILED\n');
  for (const v of violations) {
    console.error(`    ${v}`);
  }
  console.error(`\n  ${violations.length} violation(s) found.\n`);
  process.exit(1);
}

runChecks().catch(err => {
  console.error('[validateContent] unexpected error:', err.message);
  process.exit(1);
});