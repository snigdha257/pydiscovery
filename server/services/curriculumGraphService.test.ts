/**
 * curriculumGraphService.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Vitest tests for curriculumGraphService.js
 *
 * Uses mongodb-memory-server for a real in-memory MongoDB.
 * Each test gets a clean DB via beforeEach/afterAll.
 *
 * Test cases (per spec)
 *   • PY-000 has no prerequisites and unlocks [PY-001, PY-002, PY-003]
 *   • PY-004 requires all of [PY-001, PY-002, PY-003]
 *   • The full 54-module graph has zero dead-end nodes
 *   • detectCycles() throws on a cyclic graph
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import path from 'path';
import {
  buildGraph,
  detectCycles,
  getAvailablePaths,
  getNextUnlockedModules,
} from './curriculumGraphService';

// ── Globals ────────────────────────────────────────────────────────────────────

let mongoServer: MongoMemoryServer;
let Module: mongoose.Model<any>;
let KnowledgeState: mongoose.Model<any>;

// ── Hooks ─────────────────────────────────────────────────────────────────────

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  await mongoose.connect(uri);

  for (const name of ['Module', 'KnowledgeState', 'ModuleReview']) {
    try { mongoose.deleteModel(name); } catch (_) { /* not registered yet */ }
  }

  Module         = require('../models/Module').default;
  KnowledgeState = require('../models/KnowledgeState').default;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  // Models were already required in beforeAll; just wipe the data.
  await Module.deleteMany({});
  await KnowledgeState.deleteMany({});
});

// ── Helpers ───────────────────────────────────────────────────────────────────

const DFLT_ANCHOR = {
  thinker: 'Lev Vygotsky',
  work: 'Mind in Society',
  year: 1978,
  connection: 'test',
  layerIntroduced: 'layer1' as const,
};

function makeModule(overrides: ModuleDoc): ModuleDoc {
  return {
    tier: 0,
    governanceStatus: 'published',
    title: 'Test Module',
    philosophyAnchor: DFLT_ANCHOR,
    bloomLevels: [1, 2],
    vygotskyZone: { min: 0, max: 1 },
    estimatedDurationMinutes: { layer1: 10, layer2: 10, layer3: 10 },
    spacedReviewTriggerDays: 7,
    themeVariants: {},
    socraticQuestions: [
      'Question one?',
      'Question two?',
      'Question three?',
    ],
    ...overrides,
  };
}

async function seedModules(docs: ModuleDoc[]) {
  await Module.insertMany(docs as any);
}

async function seedKnowledge(
  learnerId: mongoose.Types.ObjectId,
  states: Array<{ moduleId: string; layersCompleted?: number[] }>
) {
  // KnowledgeState model uses 'learner' and 'module' as field names
  const docs = states.map(s => ({
    learner: learnerId,
    module: s.moduleId,
    pLearned: 0.99,
    pSlip: 0.01,
    pGuess: 0.05,
    lastSeen: new Date(),
    explanationQuality: 80,
    layersCompleted: s.layersCompleted ?? [3],
  }));
  await KnowledgeState.insertMany(docs as any);
}

/** Generate 54-module fixture.
 *
 * Structure:
 *   PY-000  →  PY-001, PY-002, PY-003              (tier 0, single root)
 *   PY-001/002/003  →  PY-004                      (tier 1, diamond merge)
 *   PY-004  →  PY-005, PY-006, PY-007              (tier 2)
 *   PY-005/006/007  →  PY-008                      (tier 3)
 *   PY-008  →  PY-009, PY-010, PY-011              (tier 4)
 *   PY-009/010/011  →  PY-012                      (tier 5)
 *   PY-012  →  PY-013, PY-014, PY-015              (tier 6)
 *   PY-013/014/015  →  (leaf nodes)
 *
 * Parallel chains fill remaining slots:
 *   Chain A: PY-016 … PY-031   (linear, 16 modules branching from PY-000)
 *   Chain B: PY-032 … PY-044   (linear, 13 modules branching from PY-000)
 *   Chain C: PY-045 … PY-053   (linear, 9  modules branching from PY-000)
 *
 * Total: 16 + 1 + 3 + 1 + 3 + 1 + 3 + 1 + 3 + 3 + 16 + 13 + 9 = 54
 */
function makeFullFixture(): ModuleDoc[] {
  const mods: ModuleDoc[] = [];

  // Core ladder
  mods.push(makeModule({ moduleId: 'PY-000', prerequisiteModules: [],                              tier: 0 }));
  mods.push(makeModule({ moduleId: 'PY-001', prerequisiteModules: ['PY-000'],                       tier: 1 }));
  mods.push(makeModule({ moduleId: 'PY-002', prerequisiteModules: ['PY-000'],                       tier: 1 }));
  mods.push(makeModule({ moduleId: 'PY-003', prerequisiteModules: ['PY-000'],                       tier: 1 }));
  mods.push(makeModule({ moduleId: 'PY-004', prerequisiteModules: ['PY-001','PY-002','PY-003'],     tier: 2 }));
  mods.push(makeModule({ moduleId: 'PY-005', prerequisiteModules: ['PY-004'],                       tier: 3 }));
  mods.push(makeModule({ moduleId: 'PY-006', prerequisiteModules: ['PY-004'],                       tier: 3 }));
  mods.push(makeModule({ moduleId: 'PY-007', prerequisiteModules: ['PY-004'],                       tier: 3 }));
  mods.push(makeModule({ moduleId: 'PY-008', prerequisiteModules: ['PY-005','PY-006','PY-007'],     tier: 4 }));
  mods.push(makeModule({ moduleId: 'PY-009', prerequisiteModules: ['PY-008'],                       tier: 5 }));
  mods.push(makeModule({ moduleId: 'PY-010', prerequisiteModules: ['PY-008'],                       tier: 5 }));
  mods.push(makeModule({ moduleId: 'PY-011', prerequisiteModules: ['PY-008'],                       tier: 5 }));
  mods.push(makeModule({ moduleId: 'PY-012', prerequisiteModules: ['PY-009','PY-010','PY-011'],     tier: 5 }));
  mods.push(makeModule({ moduleId: 'PY-013', prerequisiteModules: ['PY-012'],                       tier: 5 }));
  mods.push(makeModule({ moduleId: 'PY-014', prerequisiteModules: ['PY-012'],                       tier: 5 }));
  mods.push(makeModule({ moduleId: 'PY-015', prerequisiteModules: ['PY-012'],                       tier: 5 }));

  // Chain A: PY-016 … PY-031 (16 modules), linear from PY-000
  // Tier capped at 5 (Zod schema max)
  let prev = 'PY-000';
  for (let i = 16; i <= 31; i++) {
    const id = `PY-${String(i).padStart(3, '0')}`;
    const tier = Math.min(i - 15, 5);
    mods.push(makeModule({ moduleId: id, prerequisiteModules: [prev], tier }));
    prev = id;
  }

  // Chain B: PY-032 … PY-044 (13 modules), linear from PY-000
  prev = 'PY-000';
  for (let i = 32; i <= 44; i++) {
    const id = `PY-${String(i).padStart(3, '0')}`;
    const tier = Math.min(i - 31, 5);
    mods.push(makeModule({ moduleId: id, prerequisiteModules: [prev], tier }));
    prev = id;
  }

  // Chain C: PY-045 … PY-053 (9 modules), linear from PY-000
  prev = 'PY-000';
  for (let i = 45; i <= 53; i++) {
    const id = `PY-${String(i).padStart(3, '0')}`;
    const tier = Math.min(i - 44, 5);
    mods.push(makeModule({ moduleId: id, prerequisiteModules: [prev], tier }));
    prev = id;
  }

  return mods;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('curriculumGraphService', () => {

  // ════════════════════════════════════════════════════════════════════════════
  describe('PY-000 structure — no prerequisites, unlocks three modules', () => {

    beforeEach(async () => {
      await seedModules([
        makeModule({ moduleId: 'PY-000', prerequisiteModules: [],                         tier: 0 }),
        makeModule({ moduleId: 'PY-001', prerequisiteModules: ['PY-000'],                  tier: 1 }),
        makeModule({ moduleId: 'PY-002', prerequisiteModules: ['PY-000'],                  tier: 1 }),
        makeModule({ moduleId: 'PY-003', prerequisiteModules: ['PY-000'],                  tier: 1 }),
      ]);
    });

    test('PY-000 prerequisiteModules is an empty array', async () => {
      const { modules } = await buildGraph();
      expect(modules.get('PY-000')!.prerequisiteModules ?? []).toHaveLength(0);
    });

    test('PY-000 adjacency has forward edges to PY-001, PY-002, PY-003', async () => {
      const { adjacency } = await buildGraph();
      const outgoing = adjacency.get('PY-000')!;
      expect([...outgoing].sort()).toEqual(['PY-001', 'PY-002', 'PY-003'].sort());
    });

    test('PY-001/002/003 do not list each other as prerequisites (no lateral edges in diamond)', async () => {
      const { modules } = await buildGraph();
      for (const [id, mod] of modules.entries()) {
        if (id === 'PY-000' || id === 'PY-004') continue;
        const prereqs = mod.prerequisiteModules ?? [];
        const lateral = prereqs.filter(p => p !== 'PY-000');
        expect(lateral, `${id} should not list ${lateral.join(',')} as prereqs`).toHaveLength(0);
      }
    });

    test('PY-001/002/003 are leaf nodes in this subgraph (no forward edges)', async () => {
      const { adjacency } = await buildGraph();
      expect(adjacency.get('PY-001')?.size ?? 0).toBe(0);
      expect(adjacency.get('PY-002')?.size ?? 0).toBe(0);
      expect(adjacency.get('PY-003')?.size ?? 0).toBe(0);
    });

  });

  // ════════════════════════════════════════════════════════════════════════════
  describe('PY-004 requires all of [PY-001, PY-002, PY-003]', () => {

    beforeEach(async () => {
      await seedModules([
        makeModule({ moduleId: 'PY-000', prerequisiteModules: [] }),
        makeModule({ moduleId: 'PY-001', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-002', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-003', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-004', prerequisiteModules: ['PY-001','PY-002','PY-003'] }),
      ]);
    });

    test('PY-004 prerequisiteModules is exactly [PY-001, PY-002, PY-003]', async () => {
      const { modules } = await buildGraph();
      const prereqs = modules.get('PY-004')!.prerequisiteModules ?? [];
      expect([...prereqs].sort()).toEqual(['PY-001','PY-002','PY-003'].sort());
    });

    test('adjacency has forward edges FROM each of the three prerequisites TO PY-004', async () => {
      const { adjacency } = await buildGraph();
      for (const prereq of ['PY-001', 'PY-002', 'PY-003']) {
        expect(adjacency.get(prereq)!).toContain('PY-004');
      }
    });

    test('getNextUnlockedModules: completing only PY-001 does NOT unlock PY-004', async () => {
      const { adjacency, modules } = await buildGraph();
      const learnerId = new mongoose.Types.ObjectId();
      await seedKnowledge(learnerId, [{ moduleId: 'PY-001', layersCompleted: [3] }]);

      const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
      expect(unlocked.map(m => m.moduleId)).not.toContain('PY-004');
    });

    test('getNextUnlockedModules: completing all three prerequisites unlocks PY-004', async () => {
      const { adjacency, modules } = await buildGraph();
      const learnerId = new mongoose.Types.ObjectId();
      await seedKnowledge(learnerId, [
        { moduleId: 'PY-001', layersCompleted: [3] },
        { moduleId: 'PY-002', layersCompleted: [3] },
        { moduleId: 'PY-003', layersCompleted: [3] },
      ]);

      const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
      expect(unlocked.map(m => m.moduleId)).toContain('PY-004');
    });

    test('no partial credit: any 2-of-3 prerequisite set does NOT unlock PY-004', async () => {
      const { adjacency, modules } = await buildGraph();

      const pairs = [
        ['PY-000','PY-001','PY-002'], // missing PY-003
        ['PY-000','PY-001','PY-003'], // missing PY-002
        ['PY-000','PY-002','PY-003'], // missing PY-001
      ];

      for (const completed of pairs) {
        const learnerId = new mongoose.Types.ObjectId();
        await seedKnowledge(
          learnerId,
          completed.map(m => ({ moduleId: m, layersCompleted: [3] as number[] }))
        );

        const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
        expect(unlocked.map(m => m.moduleId)).not.toContain('PY-004');
      }
    });

  });

  // ════════════════════════════════════════════════════════════════════════════
  describe('detectCycles()', () => {

    test('throws when a 2-node cycle exists (A → B → A)', async () => {
      await seedModules([
        makeModule({ moduleId: 'A', prerequisiteModules: ['B'] }),
        makeModule({ moduleId: 'B', prerequisiteModules: ['A'] }),
      ]);
      const { adjacency } = await buildGraph();
      expect(() => detectCycles(adjacency)).toThrow('Cycle detected');
    });

    test('throws when a 3-node cycle exists (A → B → C → A)', async () => {
      await seedModules([
        makeModule({ moduleId: 'A', prerequisiteModules: ['C'] }),
        makeModule({ moduleId: 'B', prerequisiteModules: ['A'] }),
        makeModule({ moduleId: 'C', prerequisiteModules: ['B'] }),
      ]);
      const { adjacency } = await buildGraph();
      expect(() => detectCycles(adjacency)).toThrow('Cycle detected');
    });

    test('does NOT throw on a valid DAG (diamond: A → [B,C,D] → E)', async () => {
      await seedModules([
        makeModule({ moduleId: 'A', prerequisiteModules: [] }),
        makeModule({ moduleId: 'B', prerequisiteModules: ['A'] }),
        makeModule({ moduleId: 'C', prerequisiteModules: ['A'] }),
        makeModule({ moduleId: 'D', prerequisiteModules: ['A'] }),
        makeModule({ moduleId: 'E', prerequisiteModules: ['B','C','D'] }),
      ]);
      const { adjacency } = await buildGraph();
      expect(() => detectCycles(adjacency)).not.toThrow();
    });

    test('does NOT throw on the empty graph', async () => {
      const { adjacency } = await buildGraph();
      expect(() => detectCycles(adjacency)).not.toThrow();
    });

  });

  // ════════════════════════════════════════════════════════════════════════════
  describe('getAvailablePaths()', () => {

    beforeEach(async () => {
      await seedModules([
        makeModule({ moduleId: 'PY-000', prerequisiteModules: [] }),
        makeModule({ moduleId: 'PY-001', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-002', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-003', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-004', prerequisiteModules: ['PY-001','PY-002','PY-003'] }),
      ]);
    });

    test('from PY-000 returns 3 paths (diamond branches)', async () => {
      const { adjacency } = await buildGraph();
      const paths = getAvailablePaths(adjacency, 'PY-000');

      expect(paths.length).toBe(3);

      const sorted = paths.map(p => p.join('→')).sort();
      expect(sorted).toContain('PY-000→PY-001→PY-004');
      expect(sorted).toContain('PY-000→PY-002→PY-004');
      expect(sorted).toContain('PY-000→PY-003→PY-004');
    });

    test('from PY-001 returns exactly [[PY-001, PY-004]]', async () => {
      const { adjacency } = await buildGraph();
      expect(getAvailablePaths(adjacency, 'PY-001')).toEqual([['PY-001','PY-004']]);
    });

    test('from PY-004 (leaf) returns [[PY-004]]', async () => {
      const { adjacency } = await buildGraph();
      expect(getAvailablePaths(adjacency, 'PY-004')).toEqual([['PY-004']]);
    });

    test('throws 404 for an unknown module id', async () => {
      const { adjacency } = await buildGraph();
      expect(() => getAvailablePaths(adjacency, 'NON-EXISTENT'))
        .toThrow('not found in graph');
    });

  });

  // ════════════════════════════════════════════════════════════════════════════
  describe('getNextUnlockedModules()', () => {

    beforeEach(async () => {
      await seedModules([
        makeModule({ moduleId: 'PY-000', prerequisiteModules: [] }),
        makeModule({ moduleId: 'PY-001', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-002', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-003', prerequisiteModules: ['PY-000'] }),
        makeModule({ moduleId: 'PY-004', prerequisiteModules: ['PY-001','PY-002','PY-003'] }),
      ]);
    });

    test('new learner sees only PY-000 available', async () => {
      const { adjacency, modules } = await buildGraph();
      const learnerId = new mongoose.Types.ObjectId();
      const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
      expect(unlocked.map(m => m.moduleId)).toEqual(['PY-000']);
    });

    test('after completing PY-000, learner sees PY-001/002/003 available', async () => {
      const { adjacency, modules } = await buildGraph();
      const learnerId = new mongoose.Types.ObjectId();
      await seedKnowledge(learnerId, [{ moduleId: 'PY-000', layersCompleted: [3] }]);

      const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
      expect(unlocked.map(m => m.moduleId).sort()).toEqual(['PY-001','PY-002','PY-003']);
    });

    test('after completing all of PY-000/001/002/003, learner unlocks PY-004', async () => {
      const { adjacency, modules } = await buildGraph();
      const learnerId = new mongoose.Types.ObjectId();
      await seedKnowledge(learnerId, [
        { moduleId: 'PY-000', layersCompleted: [3] },
        { moduleId: 'PY-001', layersCompleted: [3] },
        { moduleId: 'PY-002', layersCompleted: [3] },
        { moduleId: 'PY-003', layersCompleted: [3] },
      ]);

      const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
      expect(unlocked.map(m => m.moduleId)).toContain('PY-004');
    });

  });

  // ════════════════════════════════════════════════════════════════════════════
  describe('full 54-module graph — zero dead ends', () => {

    test('fixture contains exactly 54 modules', () => {
      expect(makeFullFixture()).toHaveLength(54);
    });

    test('every node is reachable from PY-000 (no isolated subgraphs)', async () => {
      const fixture = makeFullFixture();
      await seedModules(fixture);

      const { adjacency, modules } = await buildGraph();

      const visited = new Set<string>();
      function dfs(nodeId: string) {
        visited.add(nodeId);
        for (const next of (adjacency.get(nodeId) ?? [])) {
          if (!visited.has(next)) dfs(next);
        }
      }
      dfs('PY-000');

      const unreachable = [...modules.keys()].filter(id => !visited.has(id));
      expect(unreachable).toHaveLength(0);
    });

    test('exactly one root: PY-000 has no incoming edges', async () => {
      const fixture = makeFullFixture();
      await seedModules(fixture);

      const { modules } = await buildGraph();

      // Root = node with NO prerequisites (no incoming edges in the DAG).
      // In this single-root DAG, only PY-000 has empty prerequisiteModules.
      // Chain tips (PY-013, PY-031, PY-044, PY-053) are leaf nodes (nothing
      // depends on them) — they are NOT roots; they have prerequisites.
      const roots = [...modules.entries()]
        .filter(([_, m]) => (m.prerequisiteModules ?? []).length === 0)
        .map(([id]) => id);

      expect(roots).toEqual(['PY-000']);
    });

    test('no orphan nodes (every non-root node has at least one incoming edge)', async () => {
      const fixture = makeFullFixture();
      await seedModules(fixture);

      const { modules } = await buildGraph();

      // Orphan = non-root node with NO prerequisites (no incoming edges).
      // In this single-root DAG, every node except PY-000 has ≥1 prerequisite.
      // Chain tips (PY-013/014/015/031/044/053) are NOT orphans — they have
      // prerequisites; they are leaf nodes (nothing depends on *them*).
      const orphans = [...modules.entries()]
        .filter(([id, m]) => id !== 'PY-000' && (m.prerequisiteModules ?? []).length === 0)
        .map(([id]) => id);

      expect(orphans).toHaveLength(0);
    });

    test('detectCycles passes on the 54-module graph (it is a valid DAG)', async () => {
      const fixture = makeFullFixture();
      await seedModules(fixture);

      const { adjacency } = await buildGraph();
      expect(() => detectCycles(adjacency)).not.toThrow();
    });

    test('new learner sees only PY-000 as available in the full graph', async () => {
      const fixture = makeFullFixture();
      await seedModules(fixture);

      const { adjacency, modules } = await buildGraph();
      const learnerId = new mongoose.Types.ObjectId();

      const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
      expect(unlocked.map(m => m.moduleId)).toEqual(['PY-000']);
    });

    test('completing the entire graph unlocks nothing (all modules finished)', async () => {
      const fixture = makeFullFixture();
      await seedModules(fixture);

      const { adjacency, modules } = await buildGraph();
      const learnerId = new mongoose.Types.ObjectId();

      await seedKnowledge(
        learnerId,
        fixture.map(m => ({ moduleId: m.moduleId, layersCompleted: [3] as number[] }))
      );

      const unlocked = await getNextUnlockedModules(adjacency, modules, learnerId);
      expect(unlocked).toHaveLength(0);
    });

    test('total adjacency edge count matches total prerequisiteModules count', async () => {
      const fixture = makeFullFixture();
      await seedModules(fixture);

      const { adjacency } = await buildGraph();

      let totalEdges = 0;
      for (const [, forwards] of adjacency) {
        totalEdges += forwards.size;
      }

      const sourceCount = fixture.reduce(
        (sum, m) => sum + ((m.prerequisiteModules as string[]) ?? []).length,
        0
      );

      expect(totalEdges).toBe(sourceCount);
    });

  });

});