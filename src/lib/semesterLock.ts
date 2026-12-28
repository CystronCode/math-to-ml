import type { Concept, MasteryStatus } from '@/lib/types';

export interface SemesterLockOptions {
  isAdmin?: boolean;
  requireMission?: boolean;
  completedMissions?: Record<string, boolean>;
}

export interface ConceptLockState {
  locked: boolean;
  /** Earliest prior semester that still has unfinished concepts (null when unlocked) */
  blockingSem: number | null;
  /** Exact unfinished concepts inside the earliest blocking semester */
  blockingConcepts: Concept[];
  remainingCount: number;
  reason: string;
}

export function isConceptCompleted(
  conceptId: string,
  progress: Record<string, MasteryStatus>,
  completedMissions?: Record<string, boolean>,
  requireMission = false
): boolean {
  const isSolid = progress[conceptId] === 'solid';
  if (!isSolid) return false;
  if (!requireMission) return true;
  if (!completedMissions) return false;
  return Object.keys(completedMissions).some(
    (key) => key.startsWith(`${conceptId}:`) && completedMissions[key]
  );
}

/**
 * Returns the highest semester unlocked under strict sequential progression.
 * Semester 1 is always unlocked. Semester N unlocks only once every concept
 * with sem < N is marked completed. Admins bypass all locks.
 */
export function getHighestUnlockedSemester(
  concepts: Concept[],
  progress: Record<string, MasteryStatus>,
  options: SemesterLockOptions = {}
): number {
  const semesters = Array.from(new Set(concepts.map((c) => c.sem))).sort((a, b) => a - b);
  if (semesters.length === 0) return 1;
  if (options.isAdmin) return semesters[semesters.length - 1];

  let highest = semesters[0];
  for (let i = 0; i < semesters.length; i++) {
    const sem = semesters[i];
    const semConcepts = concepts.filter((c) => c.sem === sem);
    const allDone = semConcepts.every((c) =>
      isConceptCompleted(
        c.id,
        progress,
        options.completedMissions,
        options.requireMission
      )
    );
    highest = sem;
    if (!allDone) break;
    if (i + 1 < semesters.length) {
      highest = semesters[i + 1];
    }
  }
  return highest;
}

/**
 * Evaluates whether a specific concept is locked behind incomplete earlier semesters.
 * Returns the earliest blocking semester and its unfinished concepts so the UI can
 * point learners directly to their next valid unlocked step.
 */
export function getConceptLockState(
  concept: Concept,
  concepts: Concept[],
  progress: Record<string, MasteryStatus>,
  options: SemesterLockOptions = {}
): ConceptLockState {
  if (options.isAdmin || concept.sem <= 1) {
    return {
      locked: false,
      blockingSem: null,
      blockingConcepts: [],
      remainingCount: 0,
      reason: '',
    };
  }

  const priorSemesters = Array.from(
    new Set(concepts.filter((c) => c.sem < concept.sem).map((c) => c.sem))
  ).sort((a, b) => a - b);

  for (const sem of priorSemesters) {
    const remaining = concepts.filter(
      (c) =>
        c.sem === sem &&
        !isConceptCompleted(
          c.id,
          progress,
          options.completedMissions,
          options.requireMission
        )
    );
    if (remaining.length > 0) {
      const noun = remaining.length === 1 ? 'concept' : 'concepts';
      return {
        locked: true,
        blockingSem: sem,
        blockingConcepts: remaining,
        remainingCount: remaining.length,
        reason: `Finish ${remaining.length} remaining ${noun} in Semester ${sem} to unlock Semester ${concept.sem}.`,
      };
    }
  }

  return {
    locked: false,
    blockingSem: null,
    blockingConcepts: [],
    remainingCount: 0,
    reason: '',
  };
}
