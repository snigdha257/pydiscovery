// ============================================================
// PyDiscovery — Shared Zod Schema Tests
// Run from /server: npx vitest run schemas.test.ts
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  LearnerSchema,
  ModuleSchema,
  KnowledgeStateSchema,
  SocraticExchangeSchema,
  ReviewCardSchema,
} from '../shared/schemas.js';

// ── Helpers ────────────────────────────────────────────────

function assertValid<T>(schema: import('zod').ZodType<T>, data: unknown) {
  const result = schema.safeParse(data);
  if (!result.success) console.error(result.error.flatten());
  expect(result.success).toBe(true);
}

function assertInvalid<T>(schema: import('zod').ZodType<T>, data: unknown) {
  const result = schema.safeParse(data);
  expect(result.success).toBe(false);
}

// ── Learner ────────────────────────────────────────────────

const validLearner = {
  id: 'learner-1',
  zpdScore: 0.7,
  bloomLevelReached: 3,
  activeTheme: 'feynman',
  currentTier: 2,
  reviewQueueIds: ['card-1', 'card-2'],
  journalEntryIds: ['entry-1'],
};

describe('LearnerSchema', () => {
  it('accepts a valid learner', () => {
    assertValid(LearnerSchema, validLearner);
  });

  it('rejects zpdScore > 1', () =>
    assertInvalid(LearnerSchema, { ...validLearner, zpdScore: 1.01 }));

  it('rejects zpdScore < 0', () =>
    assertInvalid(LearnerSchema, { ...validLearner, zpdScore: -0.01 }));

  it('rejects bloomLevelReached > 6', () =>
    assertInvalid(LearnerSchema, { ...validLearner, bloomLevelReached: 7 }));

  it('rejects currentTier > 5', () =>
    assertInvalid(LearnerSchema, { ...validLearner, currentTier: 6 }));

  it('rejects empty id', () =>
    assertInvalid(LearnerSchema, { ...validLearner, id: '' }));

  it('rejects non-array reviewQueueIds', () =>
    assertInvalid(LearnerSchema, { ...validLearner, reviewQueueIds: 'not-array' }));
});

// ── Module ─────────────────────────────────────────────────

const validModule = {
  moduleId: 'mod-loops',
  tier: 2,
  title: 'For Loops & Iteration',
  philosophyAnchor: {
    thinker: 'Seymour Papert',
    work: 'Mindstorms',
    year: 1980,
    connection: 'Constructionism through making',
    layerIntroduced: 'loop-invariant reasoning',
  },
  bloomLevels: [1, 2, 3, 4],
  vygotskyZone: { min: 0.5, max: 0.85 },
  prerequisiteModules: [],
  estimatedDurationMinutes: { layer1: 20, layer2: 30, layer3: 45 },
  spacedReviewTriggerDays: 3,
  themeVariants: { feynman: 'mod-loops-feynman', turing: 'mod-loops-turing' },
  socraticQuestions: [
    'What would happen if the loop condition never became false?',
    'How does a loop differ from recursion at the hardware level?',
    'Can you trace the loop variable through three iterations by hand?',
  ],
};

describe('ModuleSchema', () => {
  it('accepts a valid module', () => {
    assertValid(ModuleSchema, validModule);
  });

  it('rejects fewer than 3 socraticQuestions', () =>
    assertInvalid(ModuleSchema, {
      ...validModule,
      socraticQuestions: ['Only one?'],
    }));

  it('rejects exactly 2 socraticQuestions', () =>
    assertInvalid(ModuleSchema, {
      ...validModule,
      socraticQuestions: ['One', 'Two'],
    }));

  it('rejects socraticQuestions containing empty strings', () =>
    assertInvalid(ModuleSchema, {
      ...validModule,
      socraticQuestions: ['Valid question', '', 'Another valid question', 'And one more'],
    }));

  it('accepts exactly 3 socraticQuestions', () =>
    assertValid(ModuleSchema, {
      ...validModule,
      socraticQuestions: ['One', 'Two', 'Three'],
    }));

  it('rejects tier > 5', () =>
    assertInvalid(ModuleSchema, { ...validModule, tier: 6 }));

  it('rejects bloomLevels outside 0–6', () =>
    assertInvalid(ModuleSchema, { ...validModule, bloomLevels: [7] }));

  it('rejects vygotskyZone.min > vygotskyZone.max', () =>
    assertInvalid(ModuleSchema, { ...validModule, vygotskyZone: { min: 0.9, max: 0.5 } }));

  it('rejects missing philosophyAnchor fields', () =>
    assertInvalid(ModuleSchema, {
      ...validModule,
      philosophyAnchor: { thinker: 'Vygotsky', work: '', year: 1978, connection: '', layerIntroduced: '' },
    }));

  it('rejects negative estimatedDurationMinutes', () =>
    assertInvalid(ModuleSchema, {
      ...validModule,
      estimatedDurationMinutes: { layer1: -5, layer2: 30, layer3: 45 },
    }));
});

// ── KnowledgeState ─────────────────────────────────────────

const validKnowledgeState = {
  learnerId: 'learner-1',
  moduleId: 'mod-loops',
  pLearned: 0.85,
  pSlip: 0.05,
  pGuess: 0.1,
  lastSeen: new Date(),
  explanationQuality: 78,
  layersCompleted: [1, 2] as const,
};

describe('KnowledgeStateSchema', () => {
  it('accepts a valid knowledge state', () => {
    assertValid(KnowledgeStateSchema, validKnowledgeState);
  });

  it('rejects pLearned > 1', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, pLearned: 1.001 }));

  it('rejects pLearned < 0', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, pLearned: -0.01 }));

  it('rejects pSlip > 1', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, pSlip: 2.0 }));

  it('rejects pGuess > 1', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, pGuess: 1.0001 }));

  it('rejects pSlip < 0', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, pSlip: -0.001 }));

  it('rejects explanationQuality > 100', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, explanationQuality: 101 }));

  it('rejects explanationQuality < 0', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, explanationQuality: -1 }));

  it('rejects layersCompleted containing values other than 1|2|3', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, layersCompleted: [0, 4] as any }));

  it('rejects empty layersCompleted', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, layersCompleted: [] }));

  it('rejects missing learnerId', () =>
    assertInvalid(KnowledgeStateSchema, { ...validKnowledgeState, learnerId: '' }));
});

// ── SocraticExchange ───────────────────────────────────────

describe('SocraticExchangeSchema', () => {
  it('accepts a valid exchange', () => {
    assertValid(SocraticExchangeSchema, {
      id: 'exchange-1',
      learnerId: 'learner-1',
      moduleId: 'mod-loops',
      messages: [
        {
          role: 'tutor',
          content: 'What is the loop invariant here?',
          questionTier: 3,
          timestamp: new Date(),
        },
        {
          role: 'learner',
          content: 'The invariant is that i < n on each iteration.',
          questionTier: 4,
          timestamp: new Date(),
        },
      ],
      resolved: false,
      misconceptionsIdentified: ['loop-boundary-condition'],
    });
  });

  it('rejects invalid role', () =>
    assertInvalid(SocraticExchangeSchema, {
      id: 'exchange-1',
      learnerId: 'learner-1',
      moduleId: 'mod-loops',
      messages: [{ role: 'moderator', content: '?', questionTier: 0, timestamp: new Date() }],
      resolved: false,
      misconceptionsIdentified: [],
    }));

  it('rejects questionTier > 6', () =>
    assertInvalid(SocraticExchangeSchema, {
      id: 'exchange-1',
      learnerId: 'learner-1',
      moduleId: 'mod-loops',
      messages: [{ role: 'tutor', content: '?', questionTier: 7, timestamp: new Date() }],
      resolved: false,
      misconceptionsIdentified: [],
    }));
});

// ── ReviewCard ─────────────────────────────────────────────

describe('ReviewCardSchema', () => {
  it('accepts a valid review card', () => {
    assertValid(ReviewCardSchema, {
      id: 'card-1',
      learnerId: 'learner-1',
      moduleId: 'mod-loops',
      easeFactor: 2.5,
      intervalDays: 1,
      nextReviewDate: new Date(),
      repetitionCount: 0,
    });
  });

  it('rejects negative easeFactor', () =>
    assertInvalid(ReviewCardSchema, {
      id: 'card-1',
      learnerId: 'learner-1',
      moduleId: 'mod-loops',
      easeFactor: -0.1,
      intervalDays: 1,
      nextReviewDate: new Date(),
      repetitionCount: 0,
    }));

  it('rejects negative intervalDays', () =>
    assertInvalid(ReviewCardSchema, {
      id: 'card-1',
      learnerId: 'learner-1',
      moduleId: 'mod-loops',
      easeFactor: 2.5,
      intervalDays: -1,
      nextReviewDate: new Date(),
      repetitionCount: 0,
    }));

  it('rejects negative repetitionCount', () =>
    assertInvalid(ReviewCardSchema, {
      id: 'card-1',
      learnerId: 'learner-1',
      moduleId: 'mod-loops',
      easeFactor: 2.5,
      intervalDays: 1,
      nextReviewDate: new Date(),
      repetitionCount: -1,
    }));
});