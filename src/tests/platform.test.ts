import { describe, expect, it } from 'vitest';
import { evaluateSafeExpr } from '@/lib/safeExpr';
import { dynamicSimSpecSchema } from '@/lib/simSchemas';
import { computeNextReview, createInitialReviewState, isReviewDue } from '@/lib/spacedRepetition';
import { executeAgentTool } from '@/lib/agentTools';
import {
  createPriorBelief,
  getMasteryProbability,
  getRecommendedMode,
  updateMasteryBelief,
} from '@/lib/masteryModel';

describe('evaluateSafeExpr', () => {
  it('evaluates arithmetic, powers, and whitelisted math functions', () => {
    expect(evaluateSafeExpr('2 * x^2 + a', { x: 3, a: 1 })).toBe(19);
    expect(evaluateSafeExpr('sigmoid(0)', {})).toBeCloseTo(0.5, 5);
    expect(evaluateSafeExpr('relu(-3) + relu(4)', {})).toBe(4);
    expect(evaluateSafeExpr('sin(0) + cos(0)', {})).toBeCloseTo(1, 5);
  });

  it('rejects unknown variables, disallowed functions, and code injection', () => {
    expect(() => evaluateSafeExpr('alert(1)', {})).toThrow();
    expect(() => evaluateSafeExpr('process.exit(0)', {})).toThrow();
    expect(() => evaluateSafeExpr('unknown_var + 1', {})).toThrow();
  });
});

describe('dynamicSimSpecSchema', () => {
  it('accepts valid function_plot_1d JSON spec', () => {
    const parsed = dynamicSimSpecSchema.safeParse({
      kind: 'function_plot_1d',
      title: 'Quadratic Loss',
      xMin: -4,
      xMax: 4,
      expression: '0.5 * a * x^2',
      showDerivative: true,
      sliders: [{ key: 'a', label: 'Curvature', min: 0.2, max: 3, step: 0.1, defaultValue: 1 }],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects unsupported simulation kind', () => {
    const parsed = dynamicSimSpecSchema.safeParse({ kind: 'eval_js', title: 'Bad' });
    expect(parsed.success).toBe(false);
  });
});

describe('spacedRepetition (SM-2)', () => {
  it('expands interval on repeated successful recalls', () => {
    const base = createInitialReviewState('grad-descent', new Date('2026-01-01T00:00:00Z'));
    expect(isReviewDue(base, new Date('2026-01-01T00:00:00Z'))).toBe(true);

    const r1 = computeNextReview(base, 5, new Date('2026-01-01T00:00:00Z'));
    expect(r1.intervalDays).toBe(1);
    expect(r1.repetitions).toBe(1);

    const r2 = computeNextReview(r1, 5, new Date('2026-01-02T00:00:00Z'));
    expect(r2.intervalDays).toBe(3);

    const r3 = computeNextReview(r2, 5, new Date('2026-01-05T00:00:00Z'));
    expect(r3.intervalDays).toBeGreaterThan(3);
  });

  it('resets interval and lowers ease factor on missed recall', () => {
    const passed = {
      conceptId: 'bayes',
      easeFactor: 2.5,
      intervalDays: 14,
      repetitions: 4,
      dueAt: '2026-01-15T00:00:00Z',
    };
    const missed = computeNextReview(passed, 1, new Date('2026-01-15T00:00:00Z'));
    expect(missed.intervalDays).toBe(1);
    expect(missed.repetitions).toBe(0);
    expect(missed.easeFactor).toBe(2.3);
  });
});

describe('executeAgentTool', () => {
  it('searches curriculum and traces concept lineage', () => {
    const search = executeAgentTool('search_curriculum', { query: 'backprop' });
    expect(search.summary).toContain('Searched curriculum');
    expect((search.output.matches as Array<unknown>).length).toBeGreaterThan(0);

    const lineage = executeAgentTool('get_concept_lineage', { conceptId: 'grad-descent' });
    expect(lineage.summary).toContain('Traced lineage');
  });

  it('safely evaluates math and verifies matrix multiplication shapes', () => {
    const math = executeAgentTool('evaluate_math', { expression: '2 * x + 1', vars: { x: 4 } });
    expect(math.output.value).toBe(9);

    const validShape = executeAgentTool('check_matmul_shape', { shapeA: [32, 128], shapeB: [128, 64] });
    expect(validShape.output.valid).toBe(true);
    expect(validShape.output.outputShape).toEqual([32, 64]);

    const badShape = executeAgentTool('check_matmul_shape', { shapeA: [32, 128], shapeB: [64, 16] });
    expect(badShape.output.valid).toBe(false);
  });
});

describe('masteryModel (probabilistic)', () => {
  it('starts at 0.50 prior and adjusts probability and recommended mode', () => {
    const prior = createPriorBelief('grad-descent');
    expect(getMasteryProbability(prior)).toBe(0.5);
    expect(getRecommendedMode(0.5)).toBe('balanced');

    const missed = updateMasteryBelief(prior, false, 1.5);
    const pLow = getMasteryProbability(missed);
    expect(pLow).toBeLessThan(0.45);
    expect(getRecommendedMode(pLow)).toBe('intuition');

    let high = prior;
    for (let i = 0; i < 6; i++) high = updateMasteryBelief(high, true, 1.0);
    const pHigh = getMasteryProbability(high);
    expect(pHigh).toBeGreaterThanOrEqual(0.75);
    expect(getRecommendedMode(pHigh)).toBe('exam');
  });
});
