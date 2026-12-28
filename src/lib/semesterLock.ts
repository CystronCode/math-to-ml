import type { AcademicYear, Concept, MasteryStatus } from '@/lib/types';

export interface SemesterLockOptions {
  isAdmin?: boolean;
  /** Student's academic stage: 1 (Sem 1–2), 2 (Sem 3–4), 3 (Sem 5–6), 4 (Sem 7 / all) */
  stageYear?: AcademicYear;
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

/**
 * Returns the cumulative max semester unlocked purely by the student's stage:
 *   Stage 1 (Sem 1–2) -> 2
 *   Stage 2 (Sem 3–4) -> 4
 *   Stage 3 (Sem 5–6) -> 6
 *   Stage 4 (Sem 7)   -> 7
 */
export function getStageMaxSemester(stageYear?: AcademicYear): number {
  if (!stageYear) return 1;
  return stageYear === 4 ? 7 : Math.min(7, stageYear * 2);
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
 * Returns the highest semester unlocked under cumulative stage-based unlocking
 * plus sequential progression above the student's stage. Admins bypass all locks.
 */
export function getHighestUnlockedSemester(
  concepts: Concept[],
  progress: Record<string, MasteryStatus>,
  options: SemesterLockOptions = {}
): number {
  const semesters = Array.from(new Set(concepts.map((c) => c.sem))).sort((a, b) => a - b);
  if (semesters.length === 0) return 1;
  if (options.isAdmin) return semesters[semesters.length - 1];

  const stageMax = getStageMaxSemester(options.stageYear);

  let sequentialMax = semesters[0];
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
    sequentialMax = sem;
    if (!allDone) break;
    if (i + 1 < semesters.length) {
      sequentialMax = semesters[i + 1];
    }
  }

  const maxAvailable = semesters[semesters.length - 1];
  return Math.min(maxAvailable, Math.max(stageMax, sequentialMax));
}

/**
 * Evaluates whether a specific concept is locked behind incomplete earlier semesters.
 * Concepts inside or below the student's cumulative stage (e.g., Sem 1–2 for Stage 1,
 * Sem 1–4 for Stage 2, Sem 1–6 for Stage 3, Sem 1–7 for Stage 4) are immediately open.
 */
export function getConceptLockState(
  concept: Concept,
  concepts: Concept[],
  progress: Record<string, MasteryStatus>,
  options: SemesterLockOptions = {}
): ConceptLockState {
  const stageMax = getStageMaxSemester(options.stageYear);
  if (options.isAdmin || concept.sem <= Math.max(1, stageMax)) {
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
