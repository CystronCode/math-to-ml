import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getMasteryProbability } from '@/lib/masteryModel';
import type {
  AcademicYear,
  CaliberAttempt,
  Concept,
  ExplanationMode,
  MasteryBelief,
  MasteryStatus,
  MistakeRecord,
  WeakPrerequisiteItem,
} from '@/lib/types';

export interface AdaptiveConceptProfile {
  /** Automatically resolved depth without requiring manual mode-button clicks */
  mode: ExplanationMode;
  /** Short, quiet human-readable signal showing how the workspace adapted */
  lensLabel: string;
  /** Brief reason explaining the adaptation from observed understanding */
  adaptationNote: string;
  /** Combined confidence score in [0, 1] inferred from beliefs, lab missions, quizzes, and roots */
  understandingScore: number;
  /** Specific upstream math root that needs an automatic bridge callout, if any */
  bridgeRoot: Concept | null;
  /** Whether the user has verified hands-on geometric intuition via the simulation mission */
  missionVerified: boolean;
}

/**
 * Infers a learner's real-time understanding profile for a concept strictly from
 * observed signals (Bayesian mastery belief, prerequisite beliefs, completed lab missions,
 * quiz attempts, and past mistakes) — zero manual settings buttons required.
 */
export function inferConceptUnderstanding(params: {
  concept: Concept;
  beliefs: Record<string, MasteryBelief>;
  progress: Record<string, MasteryStatus>;
  weakQueue: WeakPrerequisiteItem[];
  mistakes: MistakeRecord[];
  caliberAttempts: Record<string, CaliberAttempt>;
  completedMissions: Record<string, boolean>;
}): AdaptiveConceptProfile {
  const {
    concept,
    beliefs,
    progress,
    weakQueue,
    mistakes,
    caliberAttempts,
    completedMissions,
  } = params;

  const baseProb = getMasteryProbability(beliefs[concept.id]);
  const missionVerified = Object.keys(completedMissions).some(
    (k) => k.startsWith(`${concept.id}:`) && completedMissions[k]
  );
  const conceptMistakeCount = mistakes.filter((m) => m.conceptId === concept.id).length;
  const caliber = caliberAttempts[concept.id];

  // Check if any direct prerequisite is weak or flagged
  let weakestRoot: Concept | null = null;
  let weakestRootProb = 1.0;

  for (const pid of concept.prereqs) {
    const rootConcept = CONCEPT_MAP[pid];
    if (!rootConcept) continue;
    const isFlagged =
      weakQueue.some((w) => w.rootId === pid) || progress[pid] === 'refresh';
    const rProb = isFlagged ? Math.min(0.32, getMasteryProbability(beliefs[pid])) : getMasteryProbability(beliefs[pid]);
    if (rProb < weakestRootProb) {
      weakestRootProb = rProb;
      weakestRoot = rootConcept;
    }
  }

  // Combine implicit behavioral signals into one calibrated understanding score
  let score = baseProb;
  if (missionVerified) score += 0.16;
  if (progress[concept.id] === 'solid') score = Math.max(score, 0.82);
  if (progress[concept.id] === 'refresh') score = Math.min(score, 0.36);
  if (caliber && caliber.total > 0) {
    const ratio = caliber.score / caliber.total;
    score = score * 0.55 + ratio * 0.45;
  }
  if (conceptMistakeCount > 0) {
    score -= Math.min(0.22, conceptMistakeCount * 0.1);
  }
  if (weakestRootProb < 0.42) {
    score -= 0.1;
  }

  const understandingScore = Number(Math.min(0.98, Math.max(0.12, score)).toFixed(2));
  const bridgeRoot = weakestRoot && weakestRootProb < 0.45 ? weakestRoot : null;

  if (understandingScore < 0.46 || bridgeRoot) {
    return {
      mode: 'intuition',
      lensLabel: 'Intuition-First Lens',
      adaptationNote: bridgeRoot
        ? `Grounded with a visual bridge from ${bridgeRoot.title}`
        : 'Focusing on geometric & real-world intuition first',
      understandingScore,
      bridgeRoot,
      missionVerified,
    };
  }

  if (understandingScore >= 0.72) {
    return {
      mode: 'exam',
      lensLabel: 'Formal & Derivation Lens',
      adaptationNote: missionVerified
        ? 'Lab verified — surfacing full derivation & failure bounds'
        : 'Surfacing formal invariants, proofs & edge cases',
      understandingScore,
      bridgeRoot: null,
      missionVerified,
    };
  }

  return {
    mode: 'balanced',
    lensLabel: 'Math ↔ ML Connected Lens',
    adaptationNote: 'Connecting symbolic mechanics directly to ML execution',
    understandingScore,
    bridgeRoot: null,
    missionVerified,
  };
}

/**
 * Infers the learner's active frontier semester/stage and personalized next concepts
 * automatically from their mastery history and beliefs.
 */
export function inferLearnerFrontier(params: {
  fallbackYear: AcademicYear;
  lastConceptId?: string | null;
  beliefs: Record<string, MasteryBelief>;
  progress: Record<string, MasteryStatus>;
  weakQueue: WeakPrerequisiteItem[];
  completedMissions: Record<string, boolean>;
}) {
  const {
    fallbackYear,
    lastConceptId,
    beliefs,
    progress,
    weakQueue,
    completedMissions,
  } = params;

  const isMastered = (cid: string) => {
    if (progress[cid] === 'solid') return true;
    const prob = getMasteryProbability(beliefs[cid]);
    const hasMission = Object.keys(completedMissions).some(
      (k) => k.startsWith(`${cid}:`) && completedMissions[k]
    );
    return prob >= 0.7 || (prob >= 0.58 && hasMission);
  };

  // Find the earliest semester that still has unmastered core foundations,
  // or center around the user's most recent active concept.
  let activeSem =
    (lastConceptId && CONCEPT_MAP[lastConceptId]?.sem) ||
    (fallbackYear === 4 ? 7 : (fallbackYear - 1) * 2 + 1);

  const hasAnySignal =
    Object.keys(progress).length > 0 ||
    Object.keys(beliefs).length > 0 ||
    Object.keys(completedMissions).length > 0;

  if (!lastConceptId && hasAnySignal) {
    for (let sem = 1; sem <= 7; sem++) {
      const semConcepts = CONCEPTS.filter((c) => c.sem === sem);
      const unmastered = semConcepts.filter((c) => !isMastered(c.id));
      if (unmastered.length > 0) {
        activeSem = sem;
        break;
      }
    }
  }

  // Score every concept to build an adaptive horizontal study stream (not a static dump)
  const ranked = CONCEPTS.map((c) => {
    let priority = 0;
    const flagged = weakQueue.some((w) => w.rootId === c.id);
    const prob = getMasteryProbability(beliefs[c.id]);
    const prereqsReady = c.prereqs.every((p) => isMastered(p));
    const mastered = isMastered(c.id);

    if (c.id === lastConceptId) priority += 100;
    if (flagged) priority += 85;
    if (progress[c.id] === 'refresh') priority += 70;
    if (!mastered && prereqsReady) priority += 45;
    if (Math.abs(c.sem - activeSem) <= 1) priority += 25;
    if (mastered) priority -= 60;
    priority += Math.round((1 - prob) * 20);

    const tag =
      c.id === lastConceptId
        ? 'Continue where you left off'
        : flagged
          ? 'Strengthen prerequisite root'
          : !mastered && prereqsReady
            ? 'Ready to unlock next'
            : mastered
              ? 'Mastered'
              : `Sem ${c.sem} foundation`;

    return { concept: c, priority, tag, mastered, prob };
  }).sort((a, b) => b.priority - a.priority || a.concept.sem - b.concept.sem);

  return {
    activeSem,
    focusConcept: ranked[0]?.concept ?? CONCEPTS[0],
    focusReason: ranked[0]?.tag ?? 'Start your Math → ML journey',
    adaptiveStream: ranked.slice(0, 8),
  };
}
