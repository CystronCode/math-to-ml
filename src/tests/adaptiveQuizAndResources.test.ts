import { describe, expect, it } from 'vitest';
import { CONCEPT_MAP, CONCEPTS, getRecursivePowers, getRecursiveRoots } from '@/data/concepts';
import { CONCEPT_RESOURCES } from '@/data/conceptResources';
import { buildIsolatedFlowchartLayout } from '@/lib/flowchartLayout';
import { buildLabSetupPlan } from '@/lib/labConfigurator';
import {
  buildTopicFallbackResources,
  isAllowlistedHttpsUrl,
  rankResourcesForPlan,
} from '@/lib/resourceRanker';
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
  it('provides at least 5 distinct strict-HTTPS resources for every single concept', () => {
    for (const c of CONCEPTS) {
      const list = CONCEPT_RESOURCES[c.id];
      expect(list, `Missing resources for ${c.id}`).toBeDefined();
      expect(list.length, `Expected >=5 resources for ${c.id}`).toBeGreaterThanOrEqual(5);

      const seen = new Set<string>();
      for (const r of list) {
        expect(r.url.startsWith('https://'), `Non-HTTPS URL on ${c.id}: ${r.url}`).toBe(true);
        expect(seen.has(r.url), `Duplicate URL on ${c.id}: ${r.url}`).toBe(false);
        seen.add(r.url);
      }
    }
  });

  it('enforces domain allowlist and ranks gap-matching resources first', () => {
    expect(isAllowlistedHttpsUrl('https://arxiv.org/abs/1706.03762')).toBe(true);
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
