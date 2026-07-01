import { z } from 'zod';
export declare const LearnerSchema: z.ZodObject<{
    id: z.ZodString;
    zpdScore: z.ZodNumber;
    bloomLevelReached: z.ZodNumber;
    activeTheme: z.ZodString;
    currentTier: z.ZodNumber;
    reviewQueueIds: z.ZodArray<z.ZodString>;
    journalEntryIds: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type LearnerInput = z.infer<typeof LearnerSchema>;
export declare const ModuleSchema: z.ZodObject<{
    moduleId: z.ZodString;
    tier: z.ZodNumber;
    title: z.ZodString;
    philosophyAnchor: z.ZodObject<{
        thinker: z.ZodString;
        work: z.ZodString;
        year: z.ZodNumber;
        connection: z.ZodString;
        layerIntroduced: z.ZodString;
    }, z.core.$strip>;
    bloomLevels: z.ZodArray<z.ZodNumber>;
    vygotskyZone: z.ZodObject<{
        min: z.ZodNumber;
        max: z.ZodNumber;
    }, z.core.$strip>;
    prerequisiteModules: z.ZodArray<z.ZodString>;
    estimatedDurationMinutes: z.ZodObject<{
        layer1: z.ZodNumber;
        layer2: z.ZodNumber;
        layer3: z.ZodNumber;
    }, z.core.$strip>;
    spacedReviewTriggerDays: z.ZodNumber;
    themeVariants: z.ZodRecord<z.ZodString, z.ZodString>;
    socraticQuestions: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type ModuleInput = z.infer<typeof ModuleSchema>;
export declare const KnowledgeStateSchema: z.ZodObject<{
    learnerId: z.ZodString;
    moduleId: z.ZodString;
    pLearned: z.ZodNumber;
    pSlip: z.ZodNumber;
    pGuess: z.ZodNumber;
    lastSeen: z.ZodDate;
    explanationQuality: z.ZodNumber;
    layersCompleted: z.ZodArray<z.ZodUnion<readonly [z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>]>>;
}, z.core.$strip>;
export type KnowledgeStateInput = z.infer<typeof KnowledgeStateSchema>;
export declare const SocraticExchangeSchema: z.ZodObject<{
    id: z.ZodString;
    learnerId: z.ZodString;
    moduleId: z.ZodString;
    messages: z.ZodArray<z.ZodObject<{
        role: z.ZodEnum<{
            learner: "learner";
            tutor: "tutor";
        }>;
        content: z.ZodString;
        questionTier: z.ZodNumber;
        timestamp: z.ZodDate;
    }, z.core.$strip>>;
    resolved: z.ZodBoolean;
    misconceptionsIdentified: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type SocraticExchangeInput = z.infer<typeof SocraticExchangeSchema>;
export declare const ReviewCardSchema: z.ZodObject<{
    id: z.ZodString;
    learnerId: z.ZodString;
    moduleId: z.ZodString;
    easeFactor: z.ZodNumber;
    intervalDays: z.ZodNumber;
    nextReviewDate: z.ZodDate;
    repetitionCount: z.ZodNumber;
}, z.core.$strip>;
export type ReviewCardInput = z.infer<typeof ReviewCardSchema>;
