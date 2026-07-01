// ============================================================
// PyDiscovery — Shared TypeScript Interfaces
// Imported by relative path from both /client and /server.
// Do not put runtime logic here — only types.
// ============================================================

/** A learner tracked by the system. */
export interface Learner {
  id: string;
  zpdScore: number;          // 0–1
  bloomLevelReached: number; // 0–6  (Bloom's taxonomy)
  activeTheme: string;
  currentTier: number;       // 0–5
  reviewQueueIds: string[];
  journalEntryIds: string[];
}

/** A curriculum module. */
export interface Module {
  moduleId: string;
  tier: number;              // 0–5
  title: string;
  philosophyAnchor: {
    thinker: string;
    work: string;
    year: number;
    connection: string;
    layerIntroduced: string;
  };
  bloomLevels: number[];     // 0–6  (e.g. [1, 2, 3])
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
  themeVariants: Record<string, string>; // themeName → variantId
  socraticQuestions: string[];           // min 3
}

/** Per-learner, per-module knowledge state (Bayesian tracking). */
export interface KnowledgeState {
  learnerId: string;
  moduleId: string;
  pLearned: number;          // 0–1
  pSlip: number;             // 0–1
  pGuess: number;            // 0–1
  lastSeen: Date;
  explanationQuality: number; // 0–100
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
  questionTier: number; // 0–6  (Bloom's)
  timestamp: Date;
}

/** A single spaced-repetition review card. */
export interface ReviewCard {
  id: string;
  learnerId: string;
  moduleId: string;
  easeFactor: number;     // SM-2 ease factor (default ~2.5)
  intervalDays: number;
  nextReviewDate: Date;
  repetitionCount: number;
}