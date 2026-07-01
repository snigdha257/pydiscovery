"use strict";
// ============================================================
// PyDiscovery — Shared Zod Validation Schemas
// Imported by relative path from both /client and /server.
// One source of truth: used in Mongoose pre-validate hooks
// and Express route handlers before controllers run.
// ============================================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReviewCardSchema = exports.SocraticExchangeSchema = exports.KnowledgeStateSchema = exports.ModuleSchema = exports.LearnerSchema = void 0;
const zod_1 = require("zod");
// re-export z so CJS consumers (server/controllers/authController) can destructure it
module.exports.z = zod_1.z;
// ── Primitive helpers ───────────────────────────────────────
const probability = (field) => zod_1.z.number().min(0, `${field} must be ≥ 0`).max(1, `${field} must be ≤ 1`);
const probabilityField = (name) => zod_1.z
    .number()
    .min(0, `${name} must be ≥ 0`)
    .max(1, `${name} must be ≤ 1`);
// ── Learner ─────────────────────────────────────────────────
exports.LearnerSchema = zod_1.z.object({
    id: zod_1.z.string().min(1),
    zpdScore: probability('zpdScore'),
    bloomLevelReached: zod_1.z.number().int().min(0).max(6),
    activeTheme: zod_1.z.string().min(1),
    currentTier: zod_1.z.number().int().min(0).max(5),
    reviewQueueIds: zod_1.z.array(zod_1.z.string()),
    journalEntryIds: zod_1.z.array(zod_1.z.string()),
});
// ── Module ──────────────────────────────────────────────────
exports.ModuleSchema = zod_1.z.object({
    moduleId: zod_1.z.string().min(1),
    tier: zod_1.z.number().int().min(0).max(5),
    title: zod_1.z.string().min(1),
    philosophyAnchor: zod_1.z.object({
        thinker: zod_1.z.string().min(1),
        work: zod_1.z.string().min(1),
        year: zod_1.z.number().int().min(0),
        connection: zod_1.z.string().min(1),
        layerIntroduced: zod_1.z.string().min(1),
    }),
    bloomLevels: zod_1.z.array(zod_1.z.number().int().min(0).max(6)),
    vygotskyZone: zod_1.z
        .object({
        min: zod_1.z.number(),
        max: zod_1.z.number(),
    })
        .refine(data => data.min <= data.max, {
        message: 'vygotskyZone.min must be ≤ vygotskyZone.max',
    }),
    prerequisiteModules: zod_1.z.array(zod_1.z.string()),
    estimatedDurationMinutes: zod_1.z.object({
        layer1: zod_1.z.number().int().min(0),
        layer2: zod_1.z.number().int().min(0),
        layer3: zod_1.z.number().int().min(0),
    }),
    spacedReviewTriggerDays: zod_1.z.number().int().min(0),
    themeVariants: zod_1.z.record(zod_1.z.string(), zod_1.z.string()),
    socraticQuestions: zod_1.z
        .array(zod_1.z.string().min(1))
        .min(3, 'socraticQuestions must have at least 3 items'),
});
// ── KnowledgeState ──────────────────────────────────────────
exports.KnowledgeStateSchema = zod_1.z.object({
    learnerId: zod_1.z.string().min(1),
    moduleId: zod_1.z.string().min(1),
    pLearned: probabilityField('pLearned'),
    pSlip: probabilityField('pSlip'),
    pGuess: probabilityField('pGuess'),
    lastSeen: zod_1.z.date(),
    explanationQuality: zod_1.z
        .number()
        .min(0, 'explanationQuality must be ≥ 0')
        .max(100, 'explanationQuality must be ≤ 100'),
    layersCompleted: zod_1.z
        .array(zod_1.z.union([zod_1.z.literal(1), zod_1.z.literal(2), zod_1.z.literal(3)]))
        .min(1),
});
// ── SocraticExchange ────────────────────────────────────────
const SocraticMessageSchema = zod_1.z.object({
    role: zod_1.z.enum(['learner', 'tutor']),
    content: zod_1.z.string().min(1),
    questionTier: zod_1.z.number().int().min(0).max(6),
    timestamp: zod_1.z.date(),
});
exports.SocraticExchangeSchema = zod_1.z.object({
    id: zod_1.z.string().min(1),
    learnerId: zod_1.z.string().min(1),
    moduleId: zod_1.z.string().min(1),
    messages: zod_1.z.array(SocraticMessageSchema),
    resolved: zod_1.z.boolean(),
    misconceptionsIdentified: zod_1.z.array(zod_1.z.string()),
});
// ── ReviewCard ──────────────────────────────────────────────
exports.ReviewCardSchema = zod_1.z.object({
    id: zod_1.z.string().min(1),
    learnerId: zod_1.z.string().min(1),
    moduleId: zod_1.z.string().min(1),
    easeFactor: zod_1.z.number().min(0),
    intervalDays: zod_1.z.number().int().min(0),
    nextReviewDate: zod_1.z.date(),
    repetitionCount: zod_1.z.number().int().min(0),
});
