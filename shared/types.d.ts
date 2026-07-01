/** A learner tracked by the system. */
export interface Learner {
    id: string;
    zpdScore: number;
    bloomLevelReached: number;
    activeTheme: string;
    currentTier: number;
    reviewQueueIds: string[];
    journalEntryIds: string[];
}
/** A curriculum module. */
export interface Module {
    moduleId: string;
    tier: number;
    title: string;
    philosophyAnchor: {
        thinker: string;
        work: string;
        year: number;
        connection: string;
        layerIntroduced: string;
    };
    bloomLevels: number[];
    vygotskyZone: {
        min: number;
        max: number;
    };
    prerequisiteModules: string[];
    estimatedDurationMinutes: {
        layer1: number;
        layer2: number;
        layer3: number;
    };
    spacedReviewTriggerDays: number;
    themeVariants: Record<string, string>;
    socraticQuestions: string[];
}
/** Per-learner, per-module knowledge state (Bayesian tracking). */
export interface KnowledgeState {
    learnerId: string;
    moduleId: string;
    pLearned: number;
    pSlip: number;
    pGuess: number;
    lastSeen: Date;
    explanationQuality: number;
    layersCompleted: (1 | 2 | 3)[];
}
/** A multi-turn Socratic dialogue. */
export interface SocraticExchange {
    id: string;
    learnerId: string;
    moduleId: string;
    messages: SocraticMessage[];
    resolved: boolean;
    misconceptionsIdentified: string[];
}
export interface SocraticMessage {
    role: 'learner' | 'tutor';
    content: string;
    questionTier: number;
    timestamp: Date;
}
/** A single spaced-repetition review card. */
export interface ReviewCard {
    id: string;
    learnerId: string;
    moduleId: string;
    easeFactor: number;
    intervalDays: number;
    nextReviewDate: Date;
    repetitionCount: number;
}
