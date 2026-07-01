// ============================================================
// PyDiscovery — Shared Zod Validation Schemas
// Imported by relative path from both /client and /server.
// One source of truth: used in Mongoose pre-validate hooks
// and Express route handlers before controllers run.
// ============================================================

import { z } from 'zod';
import type { ZodType } from 'zod';

// re-export z so CJS consumers (server/controllers/authController) can destructure it
// eslint-disable-next-line @typescript-eslint/no-require-imports
module.exports.z = z;

// ── Primitive helpers ───────────────────────────────────────

const probability = (field: string) =>
  z.number().min(0, `${field} must be ≥ 0`).max(1, `${field} must be ≤ 1`);

const probabilityField = (name: string) =>
  z
    .number()
    .min(0, `${name} must be ≥ 0`)
    .max(1, `${name} must be ≤ 1`);

// ── Learner ─────────────────────────────────────────────────

export const LearnerSchema = z.object({
  id: z.string().min(1),
  zpdScore: probability('zpdScore'),
  bloomLevelReached: z.number().int().min(0).max(6),
  activeTheme: z.string().min(1),
  currentTier: z.number().int().min(0).max(5),
  reviewQueueIds: z.array(z.string()),
  journalEntryIds: z.array(z.string()),
});

export type LearnerInput = z.infer<typeof LearnerSchema>;

// ── Module ──────────────────────────────────────────────────

export const ModuleSchema = z.object({
  moduleId: z.string().min(1),
  tier: z.number().int().min(0).max(5),
  title: z.string().min(1),
  philosophyAnchor: z.object({
    thinker: z.string().min(1),
    work: z.string().min(1),
    year: z.number().int().min(0),
    connection: z.string().min(1),
    layerIntroduced: z.string().min(1),
  }),
  bloomLevels: z.array(z.number().int().min(0).max(6)),
  vygotskyZone: z
    .object({
      min: z.number(),
      max: z.number(),
    })
    .refine(data => data.min <= data.max, {
      message: 'vygotskyZone.min must be ≤ vygotskyZone.max',
    }),
  prerequisiteModules: z.array(z.string()),
  estimatedDurationMinutes: z.object({
    layer1: z.number().int().min(0),
    layer2: z.number().int().min(0),
    layer3: z.number().int().min(0),
  }),
  spacedReviewTriggerDays: z.number().int().min(0),
  themeVariants: z.record(z.string(), z.string()),
  socraticQuestions: z
    .array(z.string().min(1))
    .min(3, 'socraticQuestions must have at least 3 items'),
});

export type ModuleInput = z.infer<typeof ModuleSchema>;

// ── KnowledgeState ──────────────────────────────────────────

export const KnowledgeStateSchema = z.object({
  learnerId: z.string().min(1),
  moduleId: z.string().min(1),
  pLearned: probabilityField('pLearned'),
  pSlip:    probabilityField('pSlip'),
  pGuess:   probabilityField('pGuess'),
  lastSeen: z.date(),
  explanationQuality: z
    .number()
    .min(0, 'explanationQuality must be ≥ 0')
    .max(100, 'explanationQuality must be ≤ 100'),
  layersCompleted: z
    .array(z.union([z.literal(1), z.literal(2), z.literal(3)]))
    .min(1),
});

export type KnowledgeStateInput = z.infer<typeof KnowledgeStateSchema>;

// ── SocraticExchange ────────────────────────────────────────

const SocraticMessageSchema = z.object({
  role: z.enum(['learner', 'tutor']),
  content: z.string().min(1),
  questionTier: z.number().int().min(0).max(6),
  timestamp: z.date(),
});

export const SocraticExchangeSchema = z.object({
  id: z.string().min(1),
  learnerId: z.string().min(1),
  moduleId: z.string().min(1),
  messages: z.array(SocraticMessageSchema),
  resolved: z.boolean(),
  misconceptionsIdentified: z.array(z.string()),
});

export type SocraticExchangeInput = z.infer<typeof SocraticExchangeSchema>;

// ── ReviewCard ──────────────────────────────────────────────

export const ReviewCardSchema = z.object({
  id: z.string().min(1),
  learnerId: z.string().min(1),
  moduleId: z.string().min(1),
  easeFactor: z.number().min(0),
  intervalDays: z.number().int().min(0),
  nextReviewDate: z.date(),
  repetitionCount: z.number().int().min(0),
});

export type ReviewCardInput = z.infer<typeof ReviewCardSchema>;