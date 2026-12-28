import { getDefaultSimParams, SIMULATION_SPECS } from '@/lib/simulations';
import type {
  Concept,
  ExplanationMode,
  LabSetupPlan,
  LearnerPersona,
  MasteryBelief,
  QuizQuestion,
  QuizRole,
} from '@/lib/types';

export const QUIZ_LEVEL_META: Record<
  1 | 2 | 3 | 4 | 5,
  { role: QuizRole; label: string; short: string; desc: string }
> = {
  1: {
    role: 'refresher',
    label: 'Refresher',
    short: 'L1',
    desc: 'Prerequisite foundation check',
  },
  2: {
    role: 'intuition',
    label: 'Foundation',
    short: 'L2',
    desc: 'Plain-English & everyday mental model',
  },
  3: {
    role: 'core',
    label: 'Core',
    short: 'L3',
    desc: 'Equation-to-ML connection',
  },
  4: {
    role: 'applied',
    label: 'Applied',
    short: 'L4',
    desc: 'Failure mode, scaling, or shape debug',
  },
  5: {
    role: 'mastery',
    label: 'Mastery',
    short: 'L5',
    desc: 'Derivation, invariant, or architecture tradeoff',
  },
};

const LEVEL_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Foundations',
  2: 'Building',
  3: 'Connected',
  4: 'Applied',
  5: 'Mastery',
};

/**
 * Picks a failure-mode preset on the concept's simulation so students who missed
 * intuition or applied checks immediately see the mistake happening on the live plot.
 */
function pickDiagnosticPreset(
  concept: Concept,
  missedRoles: QuizRole[]
): { presetId: string | null; params?: Record<string, number> } {
  const spec = SIMULATION_SPECS[concept.vizType];
  if (!spec || spec.presets.length === 0) return { presetId: null };

  if (missedRoles.includes('applied') || missedRoles.includes('core')) {
    const contrast = spec.presets.find((p) =>
      /diverge|vanish|explod|unscaled|collapse|spike|drift|skew|saturat/i.test(
        `${p.id} ${p.label} ${p.summary}`
      )
    );
    if (contrast) return { presetId: contrast.id, params: { ...getDefaultSimParams(concept.vizType), ...contrast.values } };
  }

  if (missedRoles.includes('refresher') || missedRoles.includes('intuition')) {
    const clear = spec.presets[0];
    return { presetId: clear.id, params: { ...getDefaultSimParams(concept.vizType), ...clear.values } };
  }

  const lastPreset = spec.presets[spec.presets.length - 1];
  return { presetId: lastPreset.id, params: { ...getDefaultSimParams(concept.vizType), ...lastPreset.values } };
}

/**
 * Filters out invalid/empty or self-referential root IDs so a concept is never
 * queued as its own weak prerequisite.
 */
export function normalizeWeakRootCandidate(conceptId: string, rootId: string): string | null {
  const cleanConcept = conceptId.trim();
  const cleanRoot = rootId.trim();
  if (!cleanRoot || cleanRoot === cleanConcept) return null;
  return cleanRoot;
}

/**
 * Deduplicates missed upstream prerequisite root IDs across a completed diagnostic.
 */
export function collectUniqueMissedRootIds(
  conceptId: string,
  questions: QuizQuestion[],
  answers: Record<number, number>
): string[] {
  const seen = new Set<string>();
  questions.forEach((q, idx) => {
    const chosen = answers[idx];
    if (chosen !== undefined && chosen !== q.ans) {
      const root = normalizeWeakRootCandidate(conceptId, q.rootId);
      if (root) seen.add(root);
    }
  });
  return Array.from(seen);
}

/**
 * Builds a deterministic LabSetupPlan from a student's 5-level diagnostic answers.
 * Zero LLM dependency required — runs instantaneously offline and online.
 */
export function buildLabSetupPlan(input: {
  concept: Concept;
  questions: QuizQuestion[];
  answers: Record<number, number>;
  beliefs?: Record<string, MasteryBelief>;
  persona?: LearnerPersona;
}): LabSetupPlan {
  const { concept, questions, answers, persona } = input;

  const missedLevels: Array<1 | 2 | 3 | 4 | 5> = [];
  const missedRolesSet = new Set<QuizRole>();
  const missedRootsSet = new Set<string>();
  let correctCount = 0;

  questions.forEach((q, idx) => {
    const lvl = (q.level ?? Math.min(5, idx + 1)) as 1 | 2 | 3 | 4 | 5;
    const role = q.role ?? QUIZ_LEVEL_META[lvl].role;
    if (answers[idx] === q.ans) {
      correctCount++;
    } else {
      missedLevels.push(lvl);
      missedRolesSet.add(role);
      if (q.rootId && q.rootId !== concept.id) {
        missedRootsSet.add(q.rootId);
      }
    }
  });

  const missedRoles = Array.from(missedRolesSet);
  const missedRootIds = Array.from(missedRootsSet);

  // Estimate mastery level: highest contiguous level demonstrated (clamped 1..5)
  let estimatedLevel: 1 | 2 | 3 | 4 | 5 = 1;
  if (questions.length > 0) {
    const passed = questions.map((q, idx) => answers[idx] === q.ans);
    if (correctCount === questions.length) {
      estimatedLevel = 5;
    } else if (passed.slice(0, 4).every(Boolean)) {
      estimatedLevel = 4;
    } else if (passed.slice(0, 3).every(Boolean)) {
      estimatedLevel = 3;
    } else if (passed.slice(0, 2).every(Boolean)) {
      estimatedLevel = 2;
    } else if (correctCount >= 3) {
      estimatedLevel = 3;
    } else if (correctCount >= 2) {
      estimatedLevel = 2;
    } else {
      estimatedLevel = 1;
    }
  }

  let mode: ExplanationMode = 'balanced';
  let initialWorkspaceTab: 1 | 2 | 3 = 1;
  let initialStudySection: LabSetupPlan['initialStudySection'] = 'bridge';
  let initialProofStep: number | null = 1;
  let summaryLine = 'Connected Math → ML view with live simulation ready.';

  const presetPick = pickDiagnosticPreset(concept, missedRoles);

  if (missedRolesSet.has('refresher') || missedRolesSet.has('intuition') || estimatedLevel <= 2) {
    mode = 'intuition';
    initialWorkspaceTab = 1;
    initialStudySection = missedRolesSet.has('intuition') ? 'visual_guide' : 'bridge';
    initialProofStep = 1;
    summaryLine =
      missedRootIds.length > 0
        ? 'Intuition lens active · Prerequisite refresher & visual plot pre-loaded.'
        : 'Intuition lens active · Visual story & guided steps opened first.';
  } else if (missedRolesSet.has('applied')) {
    mode = 'balanced';
    initialWorkspaceTab = persona === 'builder' ? 2 : 1;
    initialStudySection = 'walkthrough';
    initialProofStep = 2;
    summaryLine =
      initialWorkspaceTab === 2
        ? 'Opened Code X-Ray & debugging check to sharpen applied shapes.'
        : 'Failure-mode preset pre-loaded on the plot with step-by-step walkthrough.';
  } else if (missedRolesSet.has('core')) {
    mode = 'balanced';
    initialWorkspaceTab = 1;
    initialStudySection = 'visual_guide';
    initialProofStep = 2;
    summaryLine = 'Math ↔ ML lens active · Plot guide opened alongside equation proof.';
  } else if (missedRolesSet.has('mastery')) {
    mode = 'exam';
    initialWorkspaceTab = 1;
    initialStudySection = 'symbols';
    initialProofStep = 3;
    summaryLine = 'Formal lens active · Notation, invariants & research papers prioritized.';
  } else {
    mode = 'exam';
    initialWorkspaceTab = 1;
    initialStudySection = 'symbols';
    initialProofStep = 3;
    summaryLine = 'Mastery verified · Ready for the Lab Mission & deeper papers.';
  }

  return {
    conceptId: concept.id,
    estimatedLevel,
    levelLabel: LEVEL_LABELS[estimatedLevel],
    mode,
    initialWorkspaceTab,
    initialStudySection,
    initialSimPresetId: presetPick.presetId,
    initialSimParams: presetPick.params,
    initialProofStep,
    missedLevels,
    missedRoles,
    missedRootIds,
    summaryLine,
    createdAt: new Date().toISOString(),
  };
}
