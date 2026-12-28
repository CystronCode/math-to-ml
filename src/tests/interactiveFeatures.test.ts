import { describe, expect, it } from 'vitest';
import { CONCEPTS, supports3DVisualizer } from '@/data/concepts';
import { getBugChallengeForConcept } from '@/data/bugChallenges';
import { getProofStepsForViz } from '@/data/proofSteps';
import { SIMULATION_SPECS } from '@/lib/simulations';
import {
  getConceptLockState,
  getHighestUnlockedSemester,
} from '@/lib/semesterLock';
import {
  computeDomainReadiness,
  computeSemesterReadiness,
  computeStudyStreak,
} from '@/lib/studyStreak';
import type { MasteryStatus, VizType } from '@/lib/types';

describe('Interactive Math2ML features', () => {
  it('provides a valid Spot-the-Bug challenge for every core concept', () => {
    for (const concept of CONCEPTS) {
      const challenge = getBugChallengeForConcept(concept);
      expect(challenge, `Missing bug challenge for ${concept.id}`).not.toBeNull();
      expect(challenge!.bugLine).toBeGreaterThanOrEqual(1);
      expect(challenge!.bugLine).toBeLessThanOrEqual(challenge!.codeLines.length);
      expect(challenge!.fixLine.trim().length).toBeGreaterThan(0);
    }
  });

  it('provides valid Proof Scrubber steps whose simParams match SIMULATION_SPECS', () => {
    const vizTypes = Object.keys(SIMULATION_SPECS) as VizType[];
    for (const vizType of vizTypes) {
      const steps = getProofStepsForViz(vizType);
      expect(steps.length).toBeGreaterThanOrEqual(3);
      const validKeys = new Set(SIMULATION_SPECS[vizType].params.map((p) => p.key));
      for (const step of steps) {
        expect(step.latex.trim().length).toBeGreaterThan(0);
        if (step.simParams) {
          for (const key of Object.keys(step.simParams)) {
            expect(validKeys.has(key), `Invalid param "${key}" on vizType "${vizType}"`).toBe(true);
          }
        }
      }
    }
  });

  it('populates description and symbolLatex on every primary simulation parameter', () => {
    const vizTypes = Object.keys(SIMULATION_SPECS) as VizType[];
    for (const vizType of vizTypes) {
      const primaries = SIMULATION_SPECS[vizType].params.filter((p) => p.primary);
      expect(primaries.length).toBeGreaterThan(0);
      for (const p of primaries) {
        expect(p.description.trim().length).toBeGreaterThan(5);
        expect(p.symbolLatex?.trim().length ?? 0).toBeGreaterThan(0);
        expect(p.formulaRole?.trim().length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it('enables 3D visualization for all 6 supported vizTypes', () => {
    const expected3D: VizType[] = [
      'gd',
      'pca',
      'dot',
      'attention',
      'linear_transform',
      'distribution',
    ];
    for (const vizType of expected3D) {
      const synthetic = { ...CONCEPTS[0], vizType, supports3D: undefined };
      expect(supports3DVisualizer(synthetic)).toBe(true);
    }
    const selfAttn = CONCEPTS.find((c) => c.id === 'self-attention')!;
    const matrices = CONCEPTS.find((c) => c.id === 'matrices')!;
    const infoTheory = CONCEPTS.find((c) => c.id === 'info-theory')!;
    expect(supports3DVisualizer(selfAttn)).toBe(true);
    expect(supports3DVisualizer(matrices)).toBe(true);
    expect(supports3DVisualizer(infoTheory)).toBe(true);
  });

  it('enforces strict sequential semester progression locks (Sem 1 -> Sem 7)', () => {
    const emptyProgress: Record<string, MasteryStatus> = {};
    expect(getHighestUnlockedSemester(CONCEPTS, emptyProgress)).toBe(1);

    const sem1 = CONCEPTS.filter((c) => c.sem === 1);
    const sem2 = CONCEPTS.filter((c) => c.sem === 2);
    const sem3 = CONCEPTS.filter((c) => c.sem === 3);

    expect(getConceptLockState(sem1[0], CONCEPTS, emptyProgress).locked).toBe(false);
    const sem2Locked = getConceptLockState(sem2[0], CONCEPTS, emptyProgress);
    expect(sem2Locked.locked).toBe(true);
    expect(sem2Locked.blockingSem).toBe(1);
    expect(sem2Locked.remainingCount).toBe(sem1.length);

    // Complete all Sem 1 -> Sem 2 unlocks, Sem 3 stays locked behind Sem 2
    const afterSem1: Record<string, MasteryStatus> = {};
    for (const c of sem1) afterSem1[c.id] = 'solid';
    expect(getHighestUnlockedSemester(CONCEPTS, afterSem1)).toBe(2);
    expect(getConceptLockState(sem2[0], CONCEPTS, afterSem1).locked).toBe(false);
    const sem3Locked = getConceptLockState(sem3[0], CONCEPTS, afterSem1);
    expect(sem3Locked.locked).toBe(true);
    expect(sem3Locked.blockingSem).toBe(2);

    // Admin bypasses all locks
    expect(getHighestUnlockedSemester(CONCEPTS, emptyProgress, { isAdmin: true })).toBe(7);
    expect(getConceptLockState(sem3[0], CONCEPTS, emptyProgress, { isAdmin: true }).locked).toBe(
      false
    );

    // Cumulative stage-based unlocking: Sem 1-2 -> 2, Sem 3-4 -> 4, Sem 5-6 -> 6, Sem 7 -> 7
    const sem4 = CONCEPTS.filter((c) => c.sem === 4);
    const sem5 = CONCEPTS.filter((c) => c.sem === 5);
    const sem6 = CONCEPTS.filter((c) => c.sem === 6);
    const sem7 = CONCEPTS.filter((c) => c.sem === 7);

    expect(getHighestUnlockedSemester(CONCEPTS, emptyProgress, { stageYear: 1 })).toBe(2);
    expect(getConceptLockState(sem2[0], CONCEPTS, emptyProgress, { stageYear: 1 }).locked).toBe(false);
    expect(getConceptLockState(sem3[0], CONCEPTS, emptyProgress, { stageYear: 1 }).locked).toBe(true);

    expect(getHighestUnlockedSemester(CONCEPTS, emptyProgress, { stageYear: 2 })).toBe(4);
    expect(getConceptLockState(sem4[0], CONCEPTS, emptyProgress, { stageYear: 2 }).locked).toBe(false);
    expect(getConceptLockState(sem5[0], CONCEPTS, emptyProgress, { stageYear: 2 }).locked).toBe(true);

    expect(getHighestUnlockedSemester(CONCEPTS, emptyProgress, { stageYear: 3 })).toBe(6);
    expect(getConceptLockState(sem6[0], CONCEPTS, emptyProgress, { stageYear: 3 }).locked).toBe(false);
    expect(getConceptLockState(sem7[0], CONCEPTS, emptyProgress, { stageYear: 3 }).locked).toBe(true);

    expect(getHighestUnlockedSemester(CONCEPTS, emptyProgress, { stageYear: 4 })).toBe(7);
    expect(getConceptLockState(sem7[0], CONCEPTS, emptyProgress, { stageYear: 4 }).locked).toBe(false);
  });

  it('computes study streak and semester/domain readiness accurately', () => {
    const now = new Date(2026, 11, 28, 12, 0, 0);
    expect(computeStudyStreak([], now)).toEqual({
      currentDays: 0,
      activeLast7: [false, false, false, false, false, false, false],
      totalActiveDays: 0,
    });

    const stamps = [
      new Date(2026, 11, 28, 9, 0, 0).toISOString(),
      new Date(2026, 11, 28, 11, 0, 0).toISOString(), // duplicate day
      new Date(2026, 11, 27, 22, 0, 0).toISOString(),
      new Date(2026, 11, 26, 8, 0, 0).toISOString(),
      new Date(2026, 11, 24, 15, 0, 0).toISOString(), // gap on 25th
    ];
    const streak = computeStudyStreak(stamps, now);
    expect(streak.currentDays).toBe(3);
    expect(streak.totalActiveDays).toBe(4);
    expect(streak.activeLast7).toEqual([false, false, true, false, true, true, true]);

    const semReadiness = computeSemesterReadiness(CONCEPTS, { matrices: 'solid' });
    expect(semReadiness.length).toBe(7);
    expect(semReadiness[0].solid).toBe(1);

    const domReadiness = computeDomainReadiness(CONCEPTS, { matrices: 'solid' });
    expect(domReadiness.length).toBeGreaterThanOrEqual(4);
    expect(domReadiness.reduce((s, d) => s + d.total, 0)).toBe(CONCEPTS.length);
  });
});
