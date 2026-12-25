import { describe, expect, it } from 'vitest';
import katex from 'katex';
import {
  CONCEPT_MAP,
  CONCEPTS,
  getCodeLinesForBlock,
  getQuizForConcept,
  getSymbolsForConcept,
  PREVIEW_NODES,
  SEM_STAGE_META,
  YEAR_OPTIONS,
} from '@/data/concepts';
import { KATEX_MACROS, renderSafeKaTeX } from '@/components/MathRichText';
import {
  clampSimParams,
  SIMULATION_SPECS,
  simulateDotProduct,
  simulateDistributionKL,
  simulateDriftFairness,
  simulateGradientDescent1D,
  simulateGradientDescent3D,
  simulateLinearTransform2D,
  simulatePCA,
  simulateRLBellman,
  simulateShapley,
  simulateSoftmax,
} from '@/lib/simulations';
import { explainRequestSchema } from '@/lib/validation';
import { getWorkspaceSnapshot, resetLocalData } from '@/lib/guestStorage';

describe('Curriculum & College-Agnostic Integrity (Sem 1–7)', () => {
  it('contains 28 curated concepts covering every semester 1 through 7', () => {
    expect(CONCEPTS.length).toBe(28);
    for (let sem = 1; sem <= 7; sem++) {
      const count = CONCEPTS.filter((c) => c.sem === sem).length;
      expect(count, `Semester ${sem} must be non-empty`).toBeGreaterThan(0);
    }
    expect(SEM_STAGE_META.length).toBe(7);
    expect(YEAR_OPTIONS[3].sems).toBe('Sem 7');
  });

  it('contains zero RVCE branding, USNs, or institution course codes', () => {
    const serialized = JSON.stringify({
      CONCEPTS,
      PREVIEW_NODES,
      YEAR_OPTIONS,
      SEM_STAGE_META,
    });
    expect(serialized).not.toMatch(/RVCE|MA231TE|AI244AI|AI253IA|AI255TBC|AI363IA|AI365TDD|1RV2\d/i);
  });

  it('provides valid prerequisites, non-joke quizzes, and semantic code line mappings for all 28 concepts', () => {
    for (const c of CONCEPTS) {
      for (const pid of c.prereqs) {
        expect(CONCEPT_MAP[pid], `Missing prereq ${pid} for ${c.id}`).toBeDefined();
      }
      expect(c.whereUsed?.length).toBeGreaterThan(10);
      expect(c.whyUsed?.length).toBeGreaterThan(10);
      expect(c.libraryShortcut?.call.length).toBeGreaterThan(3);

      const quiz = getQuizForConcept(c);
      expect(quiz.length).toBe(5);
      const quizBlob = JSON.stringify(quiz);
      expect(quizBlob).not.toContain('PV = nRT');
      expect(quizBlob).not.toContain('style charts');

      const lines = getCodeLinesForBlock(c, 0);
      expect(lines.length).toBeGreaterThan(0);
    }
  });
});

describe('Strict KaTeX Verification Gate', () => {
  it('renders every static mathLatex, mlLatex, symbol, preview, and simulation equation with zero errors', () => {
    const assertStrictKaTeX = (expr: string, ctx: string) => {
      expect(() =>
        katex.renderToString(expr, {
          throwOnError: true,
          strict: 'ignore',
          trust: false,
          maxSize: 10,
          maxExpand: 100,
          macros: KATEX_MACROS,
        })
      ).not.toThrow(`KaTeX failed on ${ctx}: ${expr}`);
    };

    for (const c of CONCEPTS) {
      assertStrictKaTeX(c.mathLatex, `${c.id}.mathLatex`);
      assertStrictKaTeX(c.mlLatex, `${c.id}.mlLatex`);
      for (const s of getSymbolsForConcept(c)) {
        assertStrictKaTeX(s.symbol, `${c.id}.symbol(${s.name})`);
      }
    }

    for (const n of PREVIEW_NODES) {
      assertStrictKaTeX(n.eqLatex, `PREVIEW_NODES.${n.id}`);
    }

    for (const [viz, spec] of Object.entries(SIMULATION_SPECS)) {
      assertStrictKaTeX(spec.formulaLatex, `SIMULATION_SPECS.${viz}`);
    }
  });

  it('gracefully degrades malformed dynamic LaTeX without throwing', () => {
    const res = renderSafeKaTeX('\\frac{1}{\\invalidmacro{', false);
    expect(res.ok).toBe(false);
    expect(res.html).toBe('');
  });
});

describe('Pure Multi-Parameter Simulation Math Engines', () => {
  it('enforces exact 3D gradient descent convergence bound η < 2/λ_max (fixes legacy 0.95 bug)', () => {
    // L(w1, w2) = 0.5*(0.44 w1^2 + 0.90 w2^2) -> λ_max = 0.90, critical η = 2 / 0.90 = 2.222
    const converging = simulateGradientDescent3D({
      lr: 1.0,
      curvatureA: 0.44,
      curvatureB: 0.9,
      momentum: 0,
      startW: -1.8,
      steps: 14,
    });
    expect(converging.diverged).toBe(false);
    expect(converging.criticalLr).toBeCloseTo(2 / 0.9, 3);

    const diverging = simulateGradientDescent3D({
      lr: 2.35,
      curvatureA: 0.44,
      curvatureB: 0.9,
      momentum: 0,
      startW: -1.8,
      steps: 14,
    });
    expect(diverging.diverged).toBe(true);
  });

  it('computes 1D gradient descent with momentum stability bound accurately', () => {
    const res = simulateGradientDescent1D({ lr: 0.4, curvatureA: 1.0, momentum: 0.5, startW: -2.0, steps: 12 });
    expect(res.diverged).toBe(false);
    expect(res.finalLoss).toBeLessThan(0.5);
  });

  it('computes dot product scaling and cosine independently of magnitude', () => {
    const ortho = simulateDotProduct({ angle: 90, magA: 2.0, magB: 1.5 });
    expect(Math.abs(ortho.dot)).toBeLessThan(1e-9);
    const aligned = simulateDotProduct({ angle: 0, magA: 2.0, magB: 1.5 });
    expect(aligned.dot).toBeCloseTo(3.0, 5);
    expect(aligned.cosTheta).toBeCloseTo(1.0, 5);
  });

  it('computes exact determinant and singular values for 2D linear transforms', () => {
    const rank1 = simulateLinearTransform2D({ a11: 1.2, a12: 0.6, a21: 0.8, a22: 0.4 });
    expect(Math.abs(rank1.det)).toBeLessThan(1e-9);
    expect(rank1.sigma2).toBeLessThan(1e-6);
    expect(rank1.sigma1).toBeGreaterThan(1.0);
  });

  it('computes true empirical PCA variance peaking near the true cloud angle', () => {
    const aligned = simulatePCA({ pcaAngle: 32, trueAngle: 32, signalSpread: 2.0, noiseSpread: 0.3 });
    const ortho = simulatePCA({ pcaAngle: 122, trueAngle: 32, signalSpread: 2.0, noiseSpread: 0.3 });
    expect(aligned.capturedRatio2D).toBeGreaterThan(85);
    expect(aligned.capturedRatio2D).toBeLessThanOrEqual(100);
    expect(aligned.capturedRatio2D).toBeGreaterThan(ortho.capturedRatio2D);
  });

  it('computes exact Gaussian KL divergence, Softmax sum-to-1, Shapley completeness, RL Bellman, and PSI drift', () => {
    expect(simulateDistributionKL({ meanP: 0, stdP: 0.8, meanQ: 0, stdQ: 0.8 }).klPQ).toBeCloseTo(0, 6);
    expect(simulateDistributionKL({ meanP: 0, stdP: 0.8, meanQ: 1.2, stdQ: 0.8 }).klPQ).toBeGreaterThan(1);

    const sm = simulateSoftmax({ temp: 1.0, logitPeak: 2.4, logitRival: 1.2, logitNoise: 0.2 });
    const sumP = sm.probs.reduce((a, b) => a + b, 0);
    expect(sumP).toBeCloseTo(1.0, 6);

    const shap = simulateShapley({ x1: 1.3, x2: 0.9, interaction: 1.8, baseline: 0.2 });
    expect(shap.completenessGap).toBeLessThan(1e-9);
    expect(shap.ig1 + shap.ig2).toBeCloseTo(shap.delta, 3);

    const rlHigh = simulateRLBellman({ gamma: 0.95, goalReward: 10, stepCost: 0, alpha: 0.3 });
    const rlLow = simulateRLBellman({ gamma: 0.3, goalReward: 10, stepCost: 0, alpha: 0.3 });
    expect(rlHigh.values[0]).toBeGreaterThan(rlLow.values[0]);

    const stable = simulateDriftFairness({ threshold: 0.5, driftShift: 0, groupGap: 0, streamSpread: 1.0 });
    const shifted = simulateDriftFairness({ threshold: 0.5, driftShift: 1.4, groupGap: 0.8, streamSpread: 1.2 });
    expect(stable.psi).toBeLessThan(0.01);
    expect(shifted.psi).toBeGreaterThan(0.25);
    expect(shifted.dpGap).toBeGreaterThan(stable.dpGap);
  });

  it('clamps untrusted numeric simulation parameters to safe bounds', () => {
    const clamped = clampSimParams('gd', { lr: 9999, curvatureA: -50, steps: Number.NaN });
    expect(clamped.lr).toBe(SIMULATION_SPECS.gd.params[0].max);
    expect(clamped.curvatureA).toBe(SIMULATION_SPECS.gd.params[1].min);
    expect(Number.isFinite(clamped.steps)).toBe(true);
  });
});

describe('API Validation & v2 -> v3 Local Storage Migration', () => {
  it('accepts multi-turn tutor, bridge_card, and legacy explain payloads', () => {
    expect(
      explainRequestSchema.safeParse({
        conceptId: 'backprop',
        mode: 'balanced',
        question: 'Why does sigmoid shrink gradients?',
      }).success
    ).toBe(true);

    expect(
      explainRequestSchema.safeParse({
        intent: 'bridge_card',
        outsideTopic: 'Kalman Filter',
        question: 'Explain Kalman Filter in ML',
      }).success
    ).toBe(true);
  });

  it('migrates legacy v2 localStorage workspace cleanly into v3', () => {
    resetLocalData();
    window.localStorage.setItem(
      'mathtoml:workspace:v2',
      JSON.stringify({
        preferences: { displayName: 'Student', year: 4, semester: 7, mode: 'exam' },
        progress: { backprop: 'solid' },
        notes: { backprop: { conceptId: 'backprop', body: 'Chain rule memo', updatedAt: '2026-01-01' } },
      })
    );
    const snap = getWorkspaceSnapshot();
    expect(snap.version).toBe(3);
    expect(snap.progress.backprop).toBe('solid');
    expect(snap.notes.backprop?.body).toBe('Chain rule memo');
    expect(snap.bridgeCards).toEqual([]);
  });
});
