import { getMasteryProbability } from '@/lib/masteryModel';
import type {
  Concept,
  MasteryBelief,
  MasteryStatus,
  MathDomain,
} from '@/lib/types';

export interface StudyStreakSummary {
  currentDays: number;
  /** Oldest (6 days ago) -> newest (today) */
  activeLast7: boolean[];
  totalActiveDays: number;
}

export interface SemesterReadinessItem {
  sem: number;
  total: number;
  solid: number;
  clear: number;
  refresh: number;
  pct: number;
  avgBeliefPct: number;
}

export interface DomainReadinessItem {
  domain: MathDomain;
  total: number;
  solid: number;
  clear: number;
  refresh: number;
  pct: number;
  avgBeliefPct: number;
}

const DOMAIN_ORDER: MathDomain[] = [
  'Linear Algebra',
  'Multivariable Calculus',
  'Probability & Info Theory',
  'Optimization',
  'ML & Deep Learning',
];

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes calm, non-punitive active-day rhythm strictly from existing timestamps
 * (notes, quiz attempts, mistakes, mastery belief updates). Zero DB changes required.
 */
export function computeStudyStreak(
  timestamps: Array<string | undefined | null>,
  now: Date = new Date()
): StudyStreakSummary {
  const daySet = new Set<string>();
  for (const raw of timestamps) {
    if (!raw) continue;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) continue;
    daySet.add(toLocalDayKey(parsed));
  }

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const activeLast7: boolean[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(todayStart);
    d.setDate(todayStart.getDate() - offset);
    activeLast7.push(daySet.has(toLocalDayKey(d)));
  }

  // Count consecutive active days ending today (or yesterday if not studied yet today)
  let currentDays = 0;
  const cursor = new Date(todayStart);
  if (!daySet.has(toLocalDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (daySet.has(toLocalDayKey(cursor))) {
    currentDays++;
    cursor.setDate(cursor.getDate() - 1);
    if (currentDays > 365) break;
  }

  return {
    currentDays,
    activeLast7,
    totalActiveDays: daySet.size,
  };
}

function summarizeGroup(
  items: Concept[],
  progress: Record<string, MasteryStatus>,
  beliefs: Record<string, MasteryBelief>
) {
  const total = items.length;
  const solid = items.filter((c) => progress[c.id] === 'solid').length;
  const clear = items.filter((c) => progress[c.id] === 'getting_clear').length;
  const refresh = items.filter((c) => progress[c.id] === 'refresh').length;
  const pct = total > 0 ? Math.round((solid / total) * 100) : 0;
  const avgBelief =
    total > 0
      ? items.reduce((sum, c) => sum + getMasteryProbability(beliefs[c.id]), 0) / total
      : 0;
  return {
    total,
    solid,
    clear,
    refresh,
    pct,
    avgBeliefPct: Math.round(avgBelief * 100),
  };
}

export function computeSemesterReadiness(
  concepts: Concept[],
  progress: Record<string, MasteryStatus>,
  beliefs: Record<string, MasteryBelief> = {}
): SemesterReadinessItem[] {
  const sems = Array.from(new Set(concepts.map((c) => c.sem))).sort((a, b) => a - b);
  return sems.map((sem) => ({
    sem,
    ...summarizeGroup(
      concepts.filter((c) => c.sem === sem),
      progress,
      beliefs
    ),
  }));
}

export function computeDomainReadiness(
  concepts: Concept[],
  progress: Record<string, MasteryStatus>,
  beliefs: Record<string, MasteryBelief> = {}
): DomainReadinessItem[] {
  const domainsPresent = DOMAIN_ORDER.filter((d) => concepts.some((c) => c.domain === d));
  return domainsPresent.map((domain) => ({
    domain,
    ...summarizeGroup(
      concepts.filter((c) => c.domain === domain),
      progress,
      beliefs
    ),
  }));
}
