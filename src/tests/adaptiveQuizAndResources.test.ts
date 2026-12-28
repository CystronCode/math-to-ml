import { describe, expect, it } from 'vitest';
import {
  CONCEPT_MAP,
  CONCEPTS,
  getRecursivePowers,
  getRecursiveRoots,
  getSymbolsForConcept,
} from '@/data/concepts';
import { CONCEPT_RESOURCES } from '@/data/conceptResources';
import { deriveFallbackSymbolsFromLatex } from '@/data/conceptVariables';
import { buildIsolatedFlowchartLayout } from '@/lib/flowchartLayout';
import {
  buildLabSetupPlan,
  collectUniqueMissedRootIds,
  normalizeWeakRootCandidate,
} from '@/lib/labConfigurator';
import {
  buildTopicFallbackResources,
  filterResourcesForSection,
  isAllowlistedHttpsUrl,
  rankResourcesForPlan,
} from '@/lib/resourceRanker';
import {
  buildBroadQuestionReplies,
  isBroadTutorQuery,
  sanitizeQuickReplies,
} from '@/lib/tutorReplies';
import type { QuizQuestion } from '@/lib/types';

function makeFiveQuestions(rootId = 'chain-rule'): QuizQuestion[] {
  return [
    {
      level: 1,
      role: 'refresher',
      rootId,
      q: 'Refresher question',
      opts: ['A', 'B', 'C', 'D'],
      ans: 0,
      explain: 'Explanation 1',
    },
    {
      level: 2,
      role: 'intuition',
      rootId: 'backprop',
      q: 'Intuition question',
      opts: ['A', 'B', 'C', 'D'],
      ans: 1,
      explain: 'Explanation 2',
    },
    {
      level: 3,
      role: 'core',
      rootId: 'backprop',
      q: 'Core question',
      opts: ['A', 'B', 'C', 'D'],
      ans: 2,
      explain: 'Explanation 3',
    },
    {
      level: 4,
      role: 'applied',
      rootId: 'backprop',
      q: 'Applied question',
      opts: ['A', 'B', 'C', 'D'],
      ans: 3,
      explain: 'Explanation 4',
    },
    {
      level: 5,
      role: 'mastery',
      rootId: 'backprop',
      q: 'Mastery question',
      opts: ['A', 'B', 'C', 'D'],
      ans: 0,
      explain: 'Explanation 5',
    },
  ];
}

describe('buildLabSetupPlan — 5-level dynamic lab configuration', () => {
  const backprop = CONCEPT_MAP.backprop;
  const qs = makeFiveQuestions('chain-rule');

  it('activates intuition mode and flags missed refresher root when L1 is missed', () => {
    const plan = buildLabSetupPlan({
      concept: backprop,
      questions: qs,
      answers: { 0: 2, 1: 1, 2: 2, 3: 3, 4: 0 },
    });
    expect(plan.mode).toBe('intuition');
    expect(plan.missedRoles).toContain('refresher');
    expect(plan.missedRootIds).toContain('chain-rule');
    expect(plan.initialWorkspaceTab).toBe(1);
    expect(plan.initialProofStep).toBe(1);
  });

  it('opens Code X-Ray tab for builder persona when L4 applied question is missed', () => {
    const plan = buildLabSetupPlan({
      concept: backprop,
      questions: qs,
      answers: { 0: 0, 1: 1, 2: 2, 3: 0, 4: 0 },
      persona: 'builder',
    });
    expect(plan.mode).toBe('balanced');
    expect(plan.initialWorkspaceTab).toBe(2);
    expect(plan.missedRoles).toContain('applied');
  });

  it('switches to formal mastery lens when all 5 levels are correct', () => {
    const plan = buildLabSetupPlan({
      concept: backprop,
      questions: qs,
      answers: { 0: 0, 1: 1, 2: 2, 3: 3, 4: 0 },
    });
    expect(plan.estimatedLevel).toBe(5);
    expect(plan.mode).toBe('exam');
    expect(plan.missedRoles).toHaveLength(0);
    expect(plan.initialStudySection).toBe('symbols');
  });
});

describe('buildIsolatedFlowchartLayout — balanced topological lineage layering', () => {
  it('centers selected concept between upstream roots and downstream ML without overlapping nodes', () => {
    const selectedId = 'backprop';
    const roots = getRecursiveRoots(selectedId);
    const powers = getRecursivePowers(selectedId);
    const layout = buildIsolatedFlowchartLayout(selectedId, roots, powers, CONCEPT_MAP);

    expect(layout.length).toBe(1 + roots.size + powers.size);
    const focus = layout.find((n) => n.id === selectedId)!;
    expect(focus.depth).toBe(0);
    expect(focus.role).toBe('selected');

    for (const node of layout) {
      if (node.role === 'root') expect(node.x).toBeLessThan(focus.x);
      if (node.role === 'power') expect(node.x).toBeGreaterThan(focus.x);
    }

    // Ensure no two nodes occupy identical coordinates
    const coords = new Set(layout.map((n) => `${n.x},${n.y}`));
    expect(coords.size).toBe(layout.length);
  });
});

describe('CONCEPT_RESOURCES & resourceRanker — deep verified HTTPS catalog', () => {
  it('provides at least 8 distinct strict-HTTPS resources per concept spanning visual, code & theory sections', () => {
    for (const c of CONCEPTS) {
      const list = CONCEPT_RESOURCES[c.id];
      expect(list, `Missing resources for ${c.id}`).toBeDefined();
      expect(list.length, `Expected >=8 resources for ${c.id}`).toBeGreaterThanOrEqual(8);

      const seen = new Set<string>();
      for (const r of list) {
        expect(r.url.startsWith('https://'), `Non-HTTPS URL on ${c.id}: ${r.url}`).toBe(true);
        expect(seen.has(r.url), `Duplicate URL on ${c.id}: ${r.url}`).toBe(false);
        seen.add(r.url);
      }

      expect(filterResourcesForSection(list, 'visual').length).toBeGreaterThanOrEqual(2);
      expect(filterResourcesForSection(list, 'code').length).toBeGreaterThanOrEqual(2);
      expect(filterResourcesForSection(list, 'theory').length).toBeGreaterThanOrEqual(2);
    }
  });

  it('enforces domain allowlist and ranks gap-matching resources first', () => {
    expect(isAllowlistedHttpsUrl('https://arxiv.org/abs/1706.03762')).toBe(true);
    expect(isAllowlistedHttpsUrl('https://poloclub.github.io/transformer-explainer/')).toBe(true);
    expect(isAllowlistedHttpsUrl('http://arxiv.org/abs/1706.03762')).toBe(false);
    expect(isAllowlistedHttpsUrl('https://evil.example.com/fake')).toBe(false);

    const rankedForCode = rankResourcesForPlan(CONCEPT_RESOURCES.backprop, {
      missedRoles: ['applied'],
      mode: 'balanced',
    });
    expect(rankedForCode[0].tags?.includes('code')).toBe(true);

    const rankedForRefresher = rankResourcesForPlan(CONCEPT_RESOURCES.backprop, {
      missedRoles: ['refresher'],
      mode: 'intuition',
    });
    expect(['Video', 'Interactive']).toContain(rankedForRefresher[0].type);

    const dynResources = buildTopicFallbackResources('Kalman Filter');
    expect(dynResources.length).toBeGreaterThanOrEqual(4);
    expect(dynResources.every((r) => r.url.startsWith('https://'))).toBe(true);
  });
});

describe('Per-concept variable explanations, self-root filtering & broad tutor reply pills', () => {
  it('explains every concept variables with explicit mathematical meaning and ML representation', () => {
    for (const c of CONCEPTS) {
      const vars = getSymbolsForConcept(c);
      expect(vars.length, `Expected >=4 variables for ${c.id}`).toBeGreaterThanOrEqual(4);
      for (const v of vars) {
        expect(v.symbol.trim().length).toBeGreaterThan(0);
        expect(v.name.trim().length).toBeGreaterThan(0);
        expect((v.meaning ?? '').trim().length, `Missing meaning on ${c.id}:${v.symbol}`).toBeGreaterThan(8);
        expect((v.represents ?? '').trim().length, `Missing represents on ${c.id}:${v.symbol}`).toBeGreaterThan(8);
        expect((v.shapeHint ?? '').trim().length).toBeGreaterThan(0);
      }
    }

    const dynVars = deriveFallbackSymbolsFromLatex(
      String.raw`g(x) = \alpha \tanh(k x) + \tfrac{1}{2}\lambda \|x\|_2^2`,
      String.raw`\theta_{t+1} = \theta_t - \eta \nabla_\theta L(x, \theta_t)`
    );
    expect(dynVars.length).toBeGreaterThanOrEqual(4);
    expect(dynVars.every((d) => Boolean(d.meaning && d.represents))).toBe(true);
  });

  it('filters self-referential prerequisite roots and deduplicates cloud flag calls', () => {
    expect(normalizeWeakRootCandidate('matrices', 'matrices')).toBeNull();
    expect(normalizeWeakRootCandidate('matrices', '  ')).toBeNull();
    expect(normalizeWeakRootCandidate('backprop', 'chain-rule')).toBe('chain-rule');

    const qs = [
      { level: 1 as const, role: 'refresher' as const, rootId: 'chain-rule', q: 'Q1', opts: ['a', 'b', 'c', 'd'], ans: 0, explain: 'e' },
      { level: 2 as const, role: 'intuition' as const, rootId: 'backprop', q: 'Q2', opts: ['a', 'b', 'c', 'd'], ans: 1, explain: 'e' },
      { level: 3 as const, role: 'core' as const, rootId: 'chain-rule', q: 'Q3', opts: ['a', 'b', 'c', 'd'], ans: 2, explain: 'e' },
    ];
    const missedRoots = collectUniqueMissedRootIds('backprop', qs, { 0: 2, 1: 0, 2: 0 });
    expect(missedRoots).toEqual(['chain-rule']);
  });

  it('detects broad questions and attaches bounded inline reply buttons instead of header clutter', () => {
    expect(isBroadTutorQuery("I don't understand this")).toBe(true);
    expect(isBroadTutorQuery('where should i start')).toBe(true);
    expect(isBroadTutorQuery('explain attention')).toBe(true);
    expect(isBroadTutorQuery('why is X.shape (32, 128) producing a shape mismatch error on line 7?')).toBe(false);

    const tutorReplies = buildBroadQuestionReplies({
      intent: 'tutor',
      question: 'explain this',
      concept: CONCEPT_MAP['chain-rule'],
    });
    expect(tutorReplies).toHaveLength(3);
    expect(tutorReplies.every((r) => r.label.length > 0 && r.prompt.length > 5)).toBe(true);

    const advisorReplies = buildBroadQuestionReplies({
      intent: 'advisor',
      question: 'where should i start?',
      weakRoots: ['matrices'],
      year: 2,
    });
    expect(advisorReplies).toHaveLength(3);

    const sanitized = sanitizeQuickReplies([
      { id: '1', label: 'A', prompt: 'too short' },
      { id: '2', label: 'Decode vars', prompt: 'Decode the equation variables cleanly.' },
      { id: '3', label: 'Decode vars', prompt: 'Duplicate label ignored' },
      { id: '4', label: 'Analogies', prompt: 'Give a simple everyday analogy.' },
      { id: '5', label: 'Failure test', prompt: 'Show a failure simulation preset.' },
      { id: '6', label: 'Fourth overflow', prompt: 'Should cap at 3.' },
    ]);
    expect(sanitized).toHaveLength(3);
    expect(sanitized.map((s) => s.label)).toEqual(['Decode vars', 'Analogies', 'Failure test']);
  });
});
