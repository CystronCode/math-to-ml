import { describe, expect, it } from 'vitest';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { CONCEPT_DEEP_DIVES, getDeepDiveForConcept } from '@/data/conceptDeepGuides';
import { inferConceptUnderstanding, inferLearnerFrontier } from '@/lib/adaptiveUnderstanding';
import {
  buildCuratedTrack,
  matchConceptsFromGoalText,
  pinConceptToTrack,
  removeTrackStep,
  reorderTrackStep,
  restoreSkippedPrerequisite,
  setTrackStepFocus,
  toggleTrackStepComplete,
} from '@/lib/curationEngine';
import { hydrateWorkspaceSnapshot } from '@/lib/guestStorage';
import { detectConfiguredProvider } from '@/lib/llmProvider';
import {
  computeDominoBeliefUpdate,
  DAILY_LIFE_EXAMPLES,
  getMasteryProbability,
} from '@/lib/masteryModel';
import {
  evaluateLabMission,
  getDefaultSimParams,
  SIM_LAB_MISSIONS,
} from '@/lib/simulations';
import type { VizType } from '@/lib/types';

describe('curationEngine — topological DAG curation & customization', () => {
  it('orders foundational prerequisites before advanced targets and skips already-solid roots', () => {
    const track = buildCuratedTrack({
      goalTitle: 'Understand Backpropagation',
      targetIds: ['backprop'],
      progress: { matrices: 'solid' },
      beliefs: {
        'chain-rule': {
          conceptId: 'chain-rule',
          alpha: 1.5,
          beta: 4.5, // P = 0.25 -> weak root
          updatedAt: '2026-12-27T00:00:00Z',
        },
      },
      persona: 'builder',
    });

    // 'matrices' is solid so it should be skipped transparently
    expect(track.skippedMasteredIds).toContain('matrices');
    expect(track.steps.some((s) => s.conceptId === 'matrices')).toBe(false);

    // 'chain-rule' is a weak prerequisite so it must precede 'backprop' with intuition_analogy focus
    const chainIdx = track.steps.findIndex((s) => s.conceptId === 'chain-rule');
    const bpIdx = track.steps.findIndex((s) => s.conceptId === 'backprop');
    expect(chainIdx).toBeGreaterThanOrEqual(0);
    expect(bpIdx).toBeGreaterThan(chainIdx);
    expect(track.steps[chainIdx].focus).toBe('intuition_analogy');
    // Builder persona sets non-weak steps to code_xray
    expect(track.steps[bpIdx].focus).toBe('code_xray');
  });

  it('appends outside-syllabus custom topics as dynamic steps and supports user customization mutators', () => {
    const matched = matchConceptsFromGoalText('Learn Kalman Filters for state tracking');
    expect(matched.customTopics).toContain('Kalman Filter');

    let track = buildCuratedTrack({
      goalTitle: 'Kalman Filter Track',
      targetIds: matched.targetIds,
      customTopics: matched.customTopics,
      progress: { matrices: 'solid' },
    });

    const dynStep = track.steps.find((s) => s.isDynamic);
    expect(dynStep?.conceptId).toBe('kalman-filter');

    // Restore skipped prerequisite
    track = restoreSkippedPrerequisite(track, 'matrices');
    expect(track.steps[0].conceptId).toBe('matrices');
    expect(track.skippedMasteredIds).not.toContain('matrices');

    // Reorder, change focus, mark complete, pin extra, remove
    track = reorderTrackStep(track, track.steps[0].id, 'down');
    expect(track.steps[1].conceptId).toBe('matrices');

    track = setTrackStepFocus(track, track.steps[1].id, 'derivation_check');
    expect(track.steps[1].focus).toBe('derivation_check');

    track = toggleTrackStepComplete(track, 'matrices', true);
    expect(track.steps.find((s) => s.conceptId === 'matrices')?.completed).toBe(true);

    track = pinConceptToTrack(track, { conceptId: 'pca' });
    expect(track.steps.some((s) => s.conceptId === 'pca')).toBe(true);

    const pcaStep = track.steps.find((s) => s.conceptId === 'pca')!;
    track = removeTrackStep(track, pcaStep.id);
    expect(track.steps.some((s) => s.conceptId === 'pca')).toBe(false);
  });
});

describe('SIM_LAB_MISSIONS — interactive slider verification across all 12 simulations', () => {
  const targetParamsByViz: Record<VizType, Record<string, number>> = {
    gd: { lr: 0.95, curvatureA: 1.6, momentum: 0.2 },
    dot: { angle: 90, magA: 1.2, magB: 1.0 },
    linear_transform: { a11: 0.6, a12: 0.6, a21: 0.5, a22: 0.5 },
    pca: { trueAngle: 60, pcaAngle: 59, noiseSpread: 0.3, signalSpread: 1.9 },
    distribution: { meanQ: 0.02, stdQ: 0.82, meanP: 0.0, stdP: 0.8 },
    activation: { inputZ: -1.5, depth: 14, leak: 0.2, weightScale: 1.0 },
    backprop: { depth: 14, slope: 0.35, weightNorm: 1.0, residualSkip: 0.85 },
    softmax: { temp: 0.25, logitPeak: 2.6, logitRival: 1.1, logitNoise: 0.2 },
    attention: { dimK: 128, queryMatch: 0.8, distractor: 0.2, temp: 1.0 },
    shapley: { x1: 1.4, x2: 1.5, interaction: -1.2, baseline: 0.0 },
    rl_bellman: { gamma: 0.96, goalReward: 15, stepCost: -0.2, alpha: 0.3 },
    drift_fairness: { threshold: 0.5, driftShift: 0.05, groupGap: 0.1, streamSpread: 1.0 },
  };

  it('requires real parameter interaction (false at default values, true when mission target achieved)', () => {
    for (const vizType of Object.keys(SIM_LAB_MISSIONS) as VizType[]) {
      const mission = SIM_LAB_MISSIONS[vizType];
      const defaults = getDefaultSimParams(vizType);
      expect(
        evaluateLabMission(mission.successPredicate, defaults),
        `Mission ${vizType} should not pass prematurely at default parameters`
      ).toBe(false);

      expect(
        evaluateLabMission(mission.successPredicate, targetParamsByViz[vizType]),
        `Mission ${vizType} should pass when target invariant parameters are reached`
      ).toBe(true);
    }
  });
});

describe('llmProvider & masteryModel & guestStorage v4', () => {
  it('detects Groq, Google AI Studio (AIza), Vertex Express (AQ.), and unconfigured keys', () => {
    expect(
      detectConfiguredProvider({ NODE_ENV: 'test', GROQ_API_KEY: 'gsk_test123' }).provider
    ).toBe('groq');
    expect(
      detectConfiguredProvider({ NODE_ENV: 'test', GEMINI_API_KEY: 'AIzaSyTest123' }).provider
    ).toBe('gemini_studio');
    expect(
      detectConfiguredProvider({ NODE_ENV: 'test', GEMINI_API_KEY: 'AQ.Ab8RN6Test' }).provider
    ).toBe('vertex_express');
    expect(detectConfiguredProvider({ NODE_ENV: 'test' }).provider).toBe('none');
  });

  it('provides bespoke daily-life analogies for all 28 core syllabus concepts and propagates domino mastery', () => {
    for (const c of CONCEPTS) {
      expect(
        DAILY_LIFE_EXAMPLES[c.id]?.length ?? 0,
        `Missing daily life analogy for ${c.id}`
      ).toBeGreaterThan(20);
    }

    const updated = computeDominoBeliefUpdate({}, 'backprop', ['chain-rule', 'matrices'], true, 1.0);
    expect(getMasteryProbability(updated.backprop)).toBeGreaterThan(0.5);
    expect(getMasteryProbability(updated['chain-rule'])).toBeGreaterThan(0.5);
  });

  it('migrates v3 workspace snapshots and legacy beliefs into v4 without data loss', () => {
    const v4 = hydrateWorkspaceSnapshot(
      {
        progress: { matrices: 'solid' },
      },
      {
        bayes: { conceptId: 'bayes', alpha: 4, beta: 2, updatedAt: '2026-12-27T00:00:00Z' },
      }
    );
    expect(v4.version).toBe(4);
    expect(v4.progress.matrices).toBe('solid');
    expect(getMasteryProbability(v4.masteryBeliefs.bayes)).toBeCloseTo(0.67, 2);
  });

  it('provides bespoke Math->ML deep dives and visual representation decoders for all 28 concepts', () => {
    for (const c of CONCEPTS) {
      expect(CONCEPT_DEEP_DIVES[c.id], `Missing bespoke deepDive for ${c.id}`).toBeDefined();
      const dd = getDeepDiveForConcept(c);
      expect(dd.ahaBridge.length).toBeGreaterThan(30);
      expect(dd.stepByStep.length).toBe(3);
      expect(dd.pitfall.length).toBeGreaterThan(20);
      expect(dd.representation.whatItShows.length).toBeGreaterThan(25);
      expect(dd.representation.howToRead.length).toBe(3);
      expect(dd.representation.mlConnection.length).toBeGreaterThan(20);
    }
  });

  it('adapts explanation depth and prerequisite bridges implicitly from user understanding without buttons', () => {
    const backprop = CONCEPT_MAP.backprop;

    // Low belief + flagged prerequisite root -> automatically surfaces intuition mode + prerequisite bridge
    const struggling = inferConceptUnderstanding({
      concept: backprop,
      beliefs: {
        backprop: { conceptId: 'backprop', alpha: 1, beta: 4, updatedAt: '2026-12-27T00:00:00Z' },
      },
      progress: {},
      weakQueue: [
        {
          conceptId: 'backprop',
          rootId: 'chain-rule',
          sourceQuiz: 'Readiness Check',
          createdAt: '2026-12-27T00:00:00Z',
        },
      ],
      mistakes: [],
      caliberAttempts: {},
      completedMissions: {},
    });
    expect(struggling.mode).toBe('intuition');
    expect(struggling.bridgeRoot?.id).toBe('chain-rule');

    // Strong belief + verified hands-on lab mission -> automatically upgrades to formal derivation lens
    const strong = inferConceptUnderstanding({
      concept: backprop,
      beliefs: {
        backprop: { conceptId: 'backprop', alpha: 6, beta: 2, updatedAt: '2026-12-27T00:00:00Z' },
      },
      progress: {},
      weakQueue: [],
      mistakes: [],
      caliberAttempts: {},
      completedMissions: { 'backprop:mission-1': true },
    });
    expect(strong.mode).toBe('exam');
    expect(strong.missionVerified).toBe(true);

    const frontier = inferLearnerFrontier({
      fallbackYear: 2,
      lastConceptId: 'dot-product',
      beliefs: {},
      progress: { matrices: 'solid' },
      weakQueue: [],
      completedMissions: {},
    });
    expect(frontier.focusConcept.id).toBe('dot-product');
    expect(frontier.adaptiveStream.length).toBeGreaterThan(0);
  });
});
