/**
 * SM-2 inspired spaced repetition scheduler for adaptive Math -> ML review.
 */

export interface ReviewState {
  conceptId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: string;
}

export function createInitialReviewState(conceptId: string, now = new Date()): ReviewState {
  return {
    conceptId,
    easeFactor: 2.5,
    intervalDays: 1,
    repetitions: 0,
    dueAt: now.toISOString(),
  };
}

/**
 * quality: 0..2 = missed / needs refresh, 3..5 = recalled / solid
 */
export function computeNextReview(
  current: ReviewState,
  quality: 0 | 1 | 2 | 3 | 4 | 5,
  now = new Date()
): ReviewState {
  let { easeFactor, intervalDays, repetitions } = current;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 3;
    else intervalDays = Math.min(365, Math.round(intervalDays * easeFactor));

    const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
    easeFactor = Math.max(1.3, Math.min(3.5, Number((easeFactor + delta).toFixed(2))));
  }

  const due = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    conceptId: current.conceptId,
    easeFactor,
    intervalDays,
    repetitions,
    dueAt: due.toISOString(),
  };
}

export function isReviewDue(state: ReviewState, now = new Date()): boolean {
  return new Date(state.dueAt).getTime() <= now.getTime();
}
