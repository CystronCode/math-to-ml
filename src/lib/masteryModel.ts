import type { Concept, ExplanationMode, MasteryBelief } from '@/lib/types';

export type { MasteryBelief };

const STORAGE_PREFIX = 'mathtoml:belief:';

export function createPriorBelief(conceptId: string): MasteryBelief {
  return {
    conceptId,
    alpha: 2,
    beta: 2, // neutral prior: P = 0.50
    updatedAt: new Date().toISOString(),
  };
}

export function getMasteryProbability(belief?: MasteryBelief | null): number {
  if (!belief) return 0.5;
  const denom = belief.alpha + belief.beta;
  if (denom <= 0) return 0.5;
  return Number((belief.alpha / denom).toFixed(2));
}

export function getRecommendedMode(probability: number): ExplanationMode {
  if (probability < 0.45) return 'intuition';
  if (probability < 0.75) return 'balanced';
  return 'exam';
}

export function updateMasteryBelief(
  current: MasteryBelief,
  correct: boolean,
  weight = 1.0
): MasteryBelief {
  return {
    conceptId: current.conceptId,
    alpha: Number((current.alpha + (correct ? weight : 0)).toFixed(2)),
    beta: Number((current.beta + (correct ? 0 : weight)).toFixed(2)),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Pure state transition for Beta-Bernoulli domino updates:
 * updates the target concept belief and applies a 0.35x proportional update
 * to each direct prerequisite root.
 */
export function computeDominoBeliefUpdate(
  beliefs: Record<string, MasteryBelief>,
  conceptId: string,
  prereqIds: string[],
  correct: boolean,
  depthWeight = 1.0
): Record<string, MasteryBelief> {
  const next = { ...beliefs };
  const base = next[conceptId] ?? createPriorBelief(conceptId);
  next[conceptId] = updateMasteryBelief(base, correct, depthWeight);

  const prereqWeight = Number((depthWeight * 0.35).toFixed(2));
  for (const pid of prereqIds) {
    const rootBase = next[pid] ?? createPriorBelief(pid);
    next[pid] = updateMasteryBelief(rootBase, correct, prereqWeight);
  }
  return next;
}

/**
 * Legacy helper kept for backward-compatible standalone tests/migrations.
 */
export function loadBelief(conceptId: string): MasteryBelief {
  if (typeof window === 'undefined') return createPriorBelief(conceptId);
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${conceptId}`);
    if (!raw) return createPriorBelief(conceptId);
    const parsed = JSON.parse(raw) as Partial<MasteryBelief>;
    if (typeof parsed.alpha === 'number' && typeof parsed.beta === 'number') {
      return {
        conceptId,
        alpha: Math.max(0.5, parsed.alpha),
        beta: Math.max(0.5, parsed.beta),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
  } catch {
    // ignore storage errors
  }
  return createPriorBelief(conceptId);
}

export function saveBelief(belief: MasteryBelief): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${belief.conceptId}`, JSON.stringify(belief));
  } catch {
    // ignore storage errors
  }
}

export function recordDominoAttempt(
  conceptId: string,
  prereqIds: string[],
  correct: boolean,
  depthWeight = 1.0
): MasteryBelief {
  const updated = updateMasteryBelief(loadBelief(conceptId), correct, depthWeight);
  saveBelief(updated);

  const prereqWeight = Number((depthWeight * 0.35).toFixed(2));
  for (const pid of prereqIds) {
    const nextRoot = updateMasteryBelief(loadBelief(pid), correct, prereqWeight);
    saveBelief(nextRoot);
  }
  return updated;
}

export const DAILY_LIFE_EXAMPLES: Record<string, string> = {
  matrices:
    'Like a cafe register multiplying a tray of group orders by a menu price table in one sweep instead of ringing up items one by one.',
  'chain-rule':
    'Like linked bicycle gears: if pedals spin gear A twice as fast and gear A spins the rear wheel three times as fast, total speed scales by 2 × 3 = 6.',
  jacobians:
    'Like an audio mixing board chart showing how nudging each slider changes bass, mids, and treble across every speaker at once.',
  eigenvalues:
    'Like stretching a rubber sheet: almost every drawn arrow twists sideways, except two special axes that stay pointed straight while growing or shrinking.',
  gradient:
    'Like checking a hiking compass that always points straight up the steepest slope under your feet on a mountain.',
  lagrange:
    'Like finding the highest viewpoint on a fenced trail: at the peak you can reach, the fence pushes straight back against the uphill slope.',
  'matrix-calc':
    'Like stacking 32 spreadsheets into a 3D binder so one formula updates every customer row and column simultaneously without copy-pasting.',
  'dot-product':
    'Like comparing two music playlists: high positive score when tastes align, zero when completely unrelated, negative when opposite.',
  bayes:
    'Like revising your morning guess about rain after stepping onto the balcony and seeing dark storm clouds.',
  'random-vars':
    'Like tracking daily commute times—not as one fixed number, but an average duration plus a typical spread for traffic.',
  svd:
    'Like compressing a high-resolution photo by keeping the 10 strongest structural patterns and dropping faint pixel grain.',
  hessians:
    'Like feeling whether the ground curves up like a bowl (safe valley), down like a dome, or twists like a horse saddle.',
  'info-theory':
    'Like measuring surprise: a sunny forecast in the desert carries almost zero new information, while snow there carries high surprise.',
  'grad-descent':
    'Like walking down a foggy hill by feeling the slope under your boots and taking a controlled step downhill each time.',
  perceptron:
    'Like a yes/no loan checklist that adds weighted points for income and history, then approves once total points cross a cutoff.',
  backprop:
    'Like an assembly line tracing a defective product backward station by station to adjust each machine in proportion to its error.',
  activations:
    'Like hinged joints in a ruler: flat rulers can only draw straight lines, while hinges let you fold around curved boundaries.',
  softmax:
    'Like converting judges’ raw talent-show scores into percentages that add to 100% so the clear leader stands out.',
  cnn:
    'Like scanning a flashlight stencil across a page to spot the same letter shape whether it sits top-left or bottom-right.',
  rnn:
    'Like reading a novel with a sticky note of key plot points you update after every paragraph instead of forgetting prior pages.',
  pca:
    'Like photographing a 3D bicycle from its side profile rather than head-on so a flat 2D picture preserves maximum detail.',
  svm:
    'Like painting the widest possible two-lane median strip between two neighborhoods of parked cars so new cars have maximum buffer.',
  'self-attention':
    'Like reading “The trophy did not fit the suitcase because it was too big” and immediately linking “it” back to “trophy”.',
  'vae-diffusion':
    'Like restoring a snowy static TV frame step by step until a crisp photograph emerges from pure noise.',
  'shapley-xai':
    'Like splitting a group hackathon prize fairly by measuring how much the team score drops whenever each member steps out.',
  'rl-bellman':
    'Like choosing chess moves by valuing a square not just for an immediate capture, but for the discounted strength of future positions.',
  'fairness-drift':
    'Like noticing a credit scorecard trained on 2021 salaries starts misjudging 2026 applicants after inflation shifts incomes.',
  'agentic-retrieval':
    'Like an open-book researcher who looks up the exact handbook table before calculating an answer instead of guessing from memory.',
};

export function getDailyLifeExample(concept: Concept): string {
  if (concept.dailyLifeExample && concept.dailyLifeExample.trim()) {
    return concept.dailyLifeExample.trim();
  }
  return (
    DAILY_LIFE_EXAMPLES[concept.id] ??
    `Like turning a messy real-world decision into a repeatable rule in ${concept.title} where you can measure each input’s effect directly.`
  );
}
