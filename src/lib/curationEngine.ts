import { CONCEPT_MAP, CONCEPTS, getRecursiveRoots } from '@/data/concepts';
import { getMasteryProbability } from '@/lib/masteryModel';
import { slugifyTopic } from '@/lib/slug';
import type {
  CuratedStep,
  CuratedTrack,
  LearnerPersona,
  MasteryBelief,
  MasteryStatus,
  StepFocus,
} from '@/lib/types';

export interface CurationPreset {
  id: string;
  label: string;
  goalTitle: string;
  summary: string;
  targetIds: string[];
  customTopics?: string[];
}

export const CURATION_PRESETS: CurationPreset[] = [
  {
    id: 'transformers',
    label: 'Transformers from scratch',
    goalTitle: 'Understand Self-Attention & Transformers from scratch',
    summary: 'Dot products, matrix shapes, Softmax temperature, and scaled Query-Key attention.',
    targetIds: ['self-attention'],
  },
  {
    id: 'backprop-shapes',
    label: 'Backprop & matrix shapes',
    goalTitle: 'Master Backpropagation & Tensor Shape Debugging',
    summary: 'Chain rule, Jacobians, matrix broadcasting, and reverse-mode gradient flow.',
    targetIds: ['matrix-calc', 'backprop'],
  },
  {
    id: 'optimization-curvature',
    label: 'Optimization & curvature',
    goalTitle: 'Stabilize Gradient Descent, Momentum & Curvature',
    summary: 'Gradients, Hessian bowls vs. saddle points, learning-rate bounds, and descent labs.',
    targetIds: ['hessians', 'grad-descent'],
  },
  {
    id: 'prob-diffusion',
    label: 'Bayes, KL & Diffusion',
    goalTitle: 'Bridge Probability & KL Divergence to Diffusion Models',
    summary: 'Bayes updates, distributions, cross-entropy/KL surprise, and generative denoising.',
    targetIds: ['info-theory', 'vae-diffusion'],
  },
  {
    id: 'xai-rl-sem7',
    label: 'Shapley XAI & RL',
    goalTitle: 'Explainable AI, Bellman RL & Agentic Retrieval',
    summary: 'Coalition attributions, discounted Bellman value iteration, and grounded retrieval.',
    targetIds: ['shapley-xai', 'rl-bellman', 'agentic-retrieval'],
  },
];

export function matchConceptsFromGoalText(goalText: string): {
  targetIds: string[];
  customTopics: string[];
} {
  const q = goalText.trim().toLowerCase();
  if (!q) return { targetIds: ['grad-descent'], customTopics: [] };

  // Check exact preset trigger words first
  if (q.includes('transformer') || q.includes('attention') || q.includes('llm')) {
    const extra = q.includes('lora') ? ['LoRA Fine-Tuning'] : [];
    return { targetIds: ['self-attention'], customTopics: extra };
  }
  if (q.includes('lora')) {
    return { targetIds: ['svd', 'matrix-calc'], customTopics: ['LoRA Low-Rank Adaptation'] };
  }
  if (q.includes('kalman')) {
    return { targetIds: ['matrices', 'bayes'], customTopics: ['Kalman Filter'] };
  }
  if (q.includes('fourier') || q.includes('fft')) {
    return { targetIds: ['dot-product', 'cnn'], customTopics: ['Fourier Transform in ML'] };
  }

  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const scored = CONCEPTS.map((c) => {
    const hay = `${c.id} ${c.title} ${c.domain} ${c.summary} ${c.whereUsed ?? ''}`.toLowerCase();
    let score = 0;
    if (q.includes(c.title.toLowerCase()) || q.includes(c.id.replace('-', ' '))) score += 8;
    for (const w of words) {
      if (hay.includes(w)) score += 2;
    }
    return { id: c.id, sem: c.sem, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.sem - a.sem);

  if (scored.length > 0) {
    return {
      targetIds: scored.slice(0, 2).map((s) => s.id),
      customTopics: [],
    };
  }

  // Do not treat generic conversational advice questions as a custom topic slug
  const isGenericQuestion =
    /^(where|how|when|what|which|why|can you|should i)\b/i.test(q) &&
    /\b(start|begin|progress|study|weak|improve|next|plan|roadmap|review)\b/i.test(q);
  if (isGenericQuestion) {
    return {
      targetIds: ['matrices', 'chain-rule', 'grad-descent'],
      customTopics: [],
    };
  }

  // Unmatched topic becomes an on-demand dynamic workspace anchored by core math roots
  return {
    targetIds: ['matrices', 'grad-descent'],
    customTopics: [goalText.trim().slice(0, 72)],
  };
}

function chooseStepFocus(prob: number, persona: LearnerPersona, isTarget: boolean): StepFocus {
  if (prob < 0.45) return 'intuition_analogy';
  if (persona === 'builder') return 'code_xray';
  if (persona === 'exam_sprint') return 'derivation_check';
  return isTarget ? 'lab_mission' : 'lab_mission';
}

export function buildCuratedTrack(input: {
  goalTitle: string;
  targetIds: string[];
  customTopics?: string[];
  beliefs?: Record<string, MasteryBelief>;
  progress?: Record<string, MasteryStatus>;
  persona?: LearnerPersona;
}): CuratedTrack {
  const beliefs = input.beliefs ?? {};
  const progress = input.progress ?? {};
  const persona = input.persona ?? 'intuition_first';

  const validTargets = Array.from(
    new Set(input.targetIds.filter((id) => Boolean(CONCEPT_MAP[id])))
  );
  const effectiveTargets = validTargets.length > 0 ? validTargets : ['grad-descent'];
  const targetSet = new Set(effectiveTargets);

  // Gather all upstream prerequisites
  const allNeeded = new Set<string>(effectiveTargets);
  for (const tid of effectiveTargets) {
    for (const rid of getRecursiveRoots(tid)) {
      if (CONCEPT_MAP[rid]) allNeeded.add(rid);
    }
  }

  // Partition into active vs skipped (already mastered prerequisites)
  const skippedMasteredIds: string[] = [];
  const activeIds = new Set<string>();

  for (const cid of allNeeded) {
    const prob = getMasteryProbability(beliefs[cid]);
    const isSolid = progress[cid] === 'solid' || prob >= 0.75;
    if (isSolid && !targetSet.has(cid)) {
      skippedMasteredIds.push(cid);
    } else {
      activeIds.add(cid);
    }
  }

  // Kahn topological sort over activeIds
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const cid of activeIds) {
    inDegree.set(cid, 0);
    adj.set(cid, []);
  }
  for (const cid of activeIds) {
    const c = CONCEPT_MAP[cid];
    if (!c) continue;
    for (const pre of c.prereqs) {
      if (activeIds.has(pre)) {
        adj.get(pre)!.push(cid);
        inDegree.set(cid, (inDegree.get(cid) ?? 0) + 1);
      }
    }
  }

  const queue = Array.from(activeIds)
    .filter((id) => (inDegree.get(id) ?? 0) === 0)
    .sort((a, b) => (CONCEPT_MAP[a]?.sem ?? 1) - (CONCEPT_MAP[b]?.sem ?? 1));

  const orderedIds: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    orderedIds.push(curr);
    for (const nxt of adj.get(curr) ?? []) {
      const deg = (inDegree.get(nxt) ?? 1) - 1;
      inDegree.set(nxt, deg);
      if (deg === 0) {
        queue.push(nxt);
        queue.sort((a, b) => (CONCEPT_MAP[a]?.sem ?? 1) - (CONCEPT_MAP[b]?.sem ?? 1));
      }
    }
  }

  // Cap intermediate prereqs to keep track focused (max 6 core steps, always retaining targets)
  let boundedIds = orderedIds;
  if (boundedIds.length > 6) {
    const nonTargets = boundedIds.filter((id) => !targetSet.has(id));
    const keepPrereqs = new Set(nonTargets.slice(-(6 - targetSet.size)));
    boundedIds = boundedIds.filter((id) => targetSet.has(id) || keepPrereqs.has(id));
  }

  const steps: CuratedStep[] = boundedIds.map((cid) => {
    const c = CONCEPT_MAP[cid]!;
    const prob = getMasteryProbability(beliefs[cid]);
    const isTarget = targetSet.has(cid);
    const focus = chooseStepFocus(prob, persona, isTarget);
    const reason =
      prob < 0.45
        ? `Priority weak root (~${Math.round(prob * 100)}% mastery) — start with daily-life intuition`
        : isTarget
          ? `Target milestone · Sem ${c.sem} ${c.domain}`
          : `Required math bridge feeding into ${effectiveTargets.map((t) => CONCEPT_MAP[t]?.title).filter(Boolean)[0] ?? 'your goal'}`;

    return {
      id: `step-${cid}`,
      conceptId: cid,
      title: c.title,
      sem: c.sem,
      domain: c.domain,
      isDynamic: false,
      focus,
      reason,
      completed: progress[cid] === 'solid',
    };
  });

  // Append any outside-syllabus custom topics as dynamic workspace steps
  for (const rawTopic of (input.customTopics ?? []).slice(0, 2)) {
    const clean = rawTopic.trim();
    const slug = slugifyTopic(clean);
    if (!slug || CONCEPT_MAP[slug]) continue;
    steps.push({
      id: `step-dyn-${slug}`,
      conceptId: slug,
      title: clean,
      isDynamic: true,
      focus: persona === 'builder' ? 'code_xray' : 'lab_mission',
      reason: 'On-demand dynamic workspace generated & customized for your goal',
      completed: false,
    });
  }

  return {
    id: `track-${Date.now().toString(36)}`,
    goalTitle: input.goalTitle.trim() || 'Custom Math → AI Track',
    steps,
    skippedMasteredIds,
    updatedAt: new Date().toISOString(),
  };
}

export function reorderTrackStep(
  track: CuratedTrack,
  stepId: string,
  direction: 'up' | 'down'
): CuratedTrack {
  const idx = track.steps.findIndex((s) => s.id === stepId);
  if (idx < 0) return track;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= track.steps.length) return track;
  const nextSteps = [...track.steps];
  const [item] = nextSteps.splice(idx, 1);
  nextSteps.splice(swapIdx, 0, item);
  return { ...track, steps: nextSteps, updatedAt: new Date().toISOString() };
}

export function toggleTrackStepComplete(track: CuratedTrack, conceptId: string, force?: boolean): CuratedTrack {
  return {
    ...track,
    steps: track.steps.map((s) =>
      s.conceptId === conceptId ? { ...s, completed: force ?? !s.completed } : s
    ),
    updatedAt: new Date().toISOString(),
  };
}

export function setTrackStepFocus(
  track: CuratedTrack,
  stepId: string,
  focus: StepFocus
): CuratedTrack {
  return {
    ...track,
    steps: track.steps.map((s) => (s.id === stepId ? { ...s, focus } : s)),
    updatedAt: new Date().toISOString(),
  };
}

export function removeTrackStep(track: CuratedTrack, stepId: string): CuratedTrack {
  return {
    ...track,
    steps: track.steps.filter((s) => s.id !== stepId),
    updatedAt: new Date().toISOString(),
  };
}

export function pinConceptToTrack(
  track: CuratedTrack | null,
  item: { conceptId: string; title?: string; isDynamic?: boolean; focus?: StepFocus }
): CuratedTrack {
  const base: CuratedTrack = track ?? {
    id: `track-${Date.now().toString(36)}`,
    goalTitle: 'My Custom Study Track',
    steps: [],
    skippedMasteredIds: [],
    updatedAt: new Date().toISOString(),
  };

  if (base.steps.some((s) => s.conceptId === item.conceptId)) {
    return base;
  }

  const core = CONCEPT_MAP[item.conceptId];
  const step: CuratedStep = {
    id: `step-${item.isDynamic ? 'dyn-' : ''}${item.conceptId}`,
    conceptId: item.conceptId,
    title: core?.title ?? item.title ?? item.conceptId,
    sem: core?.sem,
    domain: core?.domain,
    isDynamic: Boolean(item.isDynamic || !core),
    focus: item.focus ?? 'lab_mission',
    reason: core ? `Pinned by you · Sem ${core.sem} ${core.domain}` : 'Pinned custom dynamic topic',
    completed: false,
  };

  return {
    ...base,
    steps: [...base.steps, step],
    skippedMasteredIds: base.skippedMasteredIds.filter((id) => id !== item.conceptId),
    updatedAt: new Date().toISOString(),
  };
}

export function restoreSkippedPrerequisite(track: CuratedTrack, conceptId: string): CuratedTrack {
  const core = CONCEPT_MAP[conceptId];
  if (!core || track.steps.some((s) => s.conceptId === conceptId)) return track;
  const restored: CuratedStep = {
    id: `step-${conceptId}`,
    conceptId,
    title: core.title,
    sem: core.sem,
    domain: core.domain,
    isDynamic: false,
    focus: 'intuition_analogy',
    reason: `Restored prerequisite · Sem ${core.sem} ${core.domain}`,
    completed: false,
  };
  return {
    ...track,
    steps: [restored, ...track.steps],
    skippedMasteredIds: track.skippedMasteredIds.filter((id) => id !== conceptId),
    updatedAt: new Date().toISOString(),
  };
}
