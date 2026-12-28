'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Loader2,
  XCircle,
} from 'lucide-react';
import { CONCEPT_MAP } from '@/data/concepts';
import { buildLabSetupPlan, QUIZ_LEVEL_META } from '@/lib/labConfigurator';
import { rankResourcesForPlan } from '@/lib/resourceRanker';
import { MathRichText } from '@/components/MathRichText';
import type {
  Concept,
  ConceptResource,
  LabSetupPlan,
  LearnerPersona,
  LearningTrackLens,
  MasteryBelief,
  QuizQuestion,
} from '@/lib/types';

export interface PreLabCheckResult {
  questions: QuizQuestion[];
  answers: Record<number, number>;
  score: number;
  total: number;
  setupPlan: LabSetupPlan;
}

interface PreLabCheckCardProps {
  concept: Concept;
  questions: QuizQuestion[];
  loading?: boolean;
  source?: 'ai' | 'curated';
  trackLens?: LearningTrackLens;
  onTrackLensChange?: (lens: LearningTrackLens) => void;
  beliefs?: Record<string, MasteryBelief>;
  persona?: LearnerPersona;
  onComplete: (result: PreLabCheckResult) => void;
  onCancelRetake?: () => void;
}

function getTargetedResourceForQuestion(
  concept: Concept,
  question: QuizQuestion
): ConceptResource | null {
  const pool: ConceptResource[] = [];
  if (question.rootId && question.rootId !== concept.id && CONCEPT_MAP[question.rootId]) {
    pool.push(...CONCEPT_MAP[question.rootId].resources);
  }
  pool.push(...concept.resources);
  const role = question.role ?? 'intuition';
  const ranked = rankResourcesForPlan(pool, {
    missedRoles: [role],
    missedRootIds: question.rootId ? [question.rootId] : [],
    mode: role === 'mastery' ? 'exam' : role === 'refresher' || role === 'intuition' ? 'intuition' : 'balanced',
  });
  return ranked[0] ?? null;
}

export function PreLabCheckCard({
  concept,
  questions,
  loading = false,
  source = 'curated',
  trackLens = 'math_for_ml',
  onTrackLensChange,
  beliefs,
  persona,
  onComplete,
  onCancelRetake,
}: PreLabCheckCardProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showSummary, setShowSummary] = useState(false);

  const total = questions.length;
  const currentQ = questions[stepIdx];
  const chosenIdx = answers[stepIdx];
  const isAnswered = chosenIdx !== undefined;
  const isCorrect = isAnswered && currentQ && chosenIdx === currentQ.ans;

  const currentLevel = (currentQ?.level ?? Math.min(5, stepIdx + 1)) as 1 | 2 | 3 | 4 | 5;
  const levelMeta = QUIZ_LEVEL_META[currentLevel];

  const wrongResource = useMemo(() => {
    if (!isAnswered || isCorrect || !currentQ) return null;
    return getTargetedResourceForQuestion(concept, currentQ);
  }, [concept, currentQ, isAnswered, isCorrect]);

  const summaryPlan = useMemo(() => {
    if (!showSummary) return null;
    return buildLabSetupPlan({ concept, questions, answers, beliefs, persona });
  }, [showSummary, concept, questions, answers, beliefs, persona]);

  const summaryScore = useMemo(
    () => questions.filter((q, idx) => answers[idx] === q.ans).length,
    [questions, answers]
  );

  const summaryResources = useMemo(() => {
    if (!summaryPlan) return [];
    const pool: ConceptResource[] = [];
    for (const rid of summaryPlan.missedRootIds) {
      if (CONCEPT_MAP[rid]) pool.push(...CONCEPT_MAP[rid].resources.slice(0, 2));
    }
    pool.push(...concept.resources);
    return rankResourcesForPlan(pool, {
      missedRoles: summaryPlan.missedRoles,
      missedRootIds: summaryPlan.missedRootIds,
      mode: summaryPlan.mode,
    }).slice(0, 2);
  }, [concept.resources, summaryPlan]);

  if (loading && questions.length === 0) {
    return (
      <div className="rounded-xl glass-panel p-6 sm:p-8 max-w-2xl mx-auto flex items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" strokeWidth={1.75} />
        <span>Preparing 5-level diagnostic for {concept.title}…</span>
      </div>
    );
  }

  if (total === 0) return null;

  // Summary step right before entering the customized Lab
  if (showSummary && summaryPlan) {
    return (
      <div className="view-fade rounded-xl glass-panel p-6 sm:p-7 max-w-2xl mx-auto space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent)]">
              Lab Tailored · Level {summaryPlan.estimatedLevel}/5 ({summaryPlan.levelLabel})
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
              {summaryScore}/{total} correct — your workspace is ready
            </h2>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] font-mono text-xs font-medium text-[var(--accent)]">
            {summaryPlan.mode === 'intuition'
              ? 'Intuition'
              : summaryPlan.mode === 'exam'
                ? 'Formal'
                : 'Balanced'}
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
          {summaryPlan.summaryLine}
        </p>

        {/* Per-level recap pills */}
        <div className="grid grid-cols-5 gap-1.5">
          {questions.map((q, idx) => {
            const lvl = (q.level ?? Math.min(5, idx + 1)) as 1 | 2 | 3 | 4 | 5;
            const ok = answers[idx] === q.ans;
            return (
              <div
                key={idx}
                className={`px-2 py-2 rounded-lg border text-center text-[11px] font-medium ${
                  ok
                    ? 'bg-[var(--sage-soft)] border-[var(--sage-border)] text-[var(--sage)]'
                    : 'bg-[var(--amber-soft)] border-[var(--amber-border)] text-[var(--amber)]'
                }`}
              >
                <div className="font-mono text-[10px]">{QUIZ_LEVEL_META[lvl].short}</div>
                <div className="truncate mt-0.5">{QUIZ_LEVEL_META[lvl].label}</div>
              </div>
            );
          })}
        </div>

        {/* Missed prerequisite roots (if any) */}
        {summaryPlan.missedRootIds.length > 0 && (
          <div className="p-3.5 rounded-lg bg-[var(--terra-soft)] border border-[var(--terra-border)] space-y-2 text-xs">
            <div className="font-semibold text-[var(--terra)]">
              Refresher roots flagged automatically
            </div>
            <div className="flex flex-wrap gap-1.5">
              {summaryPlan.missedRootIds.map((rid) => {
                const rc = CONCEPT_MAP[rid];
                if (!rc) return null;
                return (
                  <Link
                    key={rid}
                    href={`/concept/${rid}`}
                    className="px-2.5 py-1 rounded-md bg-[var(--surface)] border border-[var(--terra-border)] text-[var(--text-primary)] hover:text-[var(--terra)] font-medium transition-colors"
                  >
                    {rc.title} →
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Top 2 gap-matched verified links */}
        {summaryResources.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-faint)]">
              Recommended for your gaps
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {summaryResources.map((res) => (
                <a
                  key={res.url}
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 hover:border-[var(--accent-border)] transition-colors flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-mono text-[10px] text-[var(--accent)]">
                      {res.type} · {res.source}
                    </div>
                    <div className="font-medium text-[var(--text-primary)] line-clamp-1">
                      {res.ref}
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--text-faint)] shrink-0 mt-0.5" strokeWidth={1.75} />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() =>
              onComplete({
                questions,
                answers,
                score: summaryScore,
                total,
                setupPlan: summaryPlan,
              })
            }
            className="inline-flex items-center gap-2 h-9 px-5 rounded-lg tactile-cta text-xs font-medium"
          >
            <span>Start Lab</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={`Pre-lab diagnostic for ${concept.title}`}
      className="view-fade rounded-xl glass-panel p-5 sm:p-7 max-w-2xl mx-auto space-y-5"
    >
      {/* Top 5-level difficulty stepper */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] border border-[var(--accent-border)] font-mono text-[10px] font-semibold text-[var(--accent)] shrink-0">
              {levelMeta.short} · {levelMeta.label}
            </span>
            <span className="text-[var(--text-faint)] truncate">{levelMeta.desc}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onTrackLensChange && (
              <div
                role="group"
                aria-label="Quiz focus track"
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]"
              >
                {(
                  [
                    { id: 'pure_math' as const, label: 'Math' },
                    { id: 'math_for_ml' as const, label: 'Bridge' },
                    { id: 'ml_code' as const, label: 'Code' },
                  ] as const
                ).map((lens) => (
                  <button
                    key={lens.id}
                    type="button"
                    aria-pressed={trackLens === lens.id}
                    onClick={() => onTrackLensChange(lens.id)}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                      trackLens === lens.id
                        ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--accent-border)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    {lens.label}
                  </button>
                ))}
              </div>
            )}
            <span className="font-mono text-[11px] text-[var(--text-faint)]">
              {stepIdx + 1}/{total}
            </span>
            {onCancelRetake && (
              <button
                type="button"
                onClick={onCancelRetake}
                className="text-[11px] font-medium text-[var(--text-faint)] hover:text-[var(--text-primary)]"
              >
                Close
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
          {questions.map((q, idx) => {
            const ans = answers[idx];
            const cls =
              ans !== undefined
                ? ans === q.ans
                  ? 'bg-[var(--sage)]'
                  : 'bg-[var(--amber)]'
                : idx === stepIdx
                  ? 'bg-[var(--accent)]'
                  : 'bg-[var(--border-strong)]/60';
            return <div key={idx} className={`h-1.5 rounded-full transition-colors ${cls}`} />;
          })}
        </div>
      </div>

      {/* Question text */}
      <div className="space-y-1">
        <h2 className="text-base sm:text-[17px] font-semibold text-[var(--text-primary)] leading-snug">
          <MathRichText text={currentQ.q} />
        </h2>
        {source === 'ai' && (
          <p className="font-mono text-[10px] text-[var(--text-faint)]">
            Adaptive question tailored to your history
          </p>
        )}
      </div>

      {/* Options */}
      <div className="space-y-2">
        {currentQ.opts.map((opt, oIdx) => {
          const isPicked = chosenIdx === oIdx;
          const isRightOpt = oIdx === currentQ.ans;
          let cls =
            'bg-[var(--surface-subtle)]/80 border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:bg-[var(--surface)]';

          if (isAnswered) {
            if (isRightOpt) {
              cls = 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--text-primary)]';
            } else if (isPicked && !isRightOpt) {
              cls = 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--text-primary)]';
            } else {
              cls =
                'bg-[var(--surface-subtle)]/40 border-[var(--border-hairline)] text-[var(--text-faint)] opacity-70';
            }
          }

          return (
            <button
              key={oIdx}
              type="button"
              disabled={isAnswered}
              onClick={() => setAnswers((prev) => ({ ...prev, [stepIdx]: oIdx }))}
              className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-[13px] leading-snug transition-colors duration-150 flex items-start gap-3 ${cls}`}
            >
              <span className="font-mono text-[11px] font-semibold opacity-70 mt-0.5 shrink-0">
                {String.fromCharCode(65 + oIdx)}
              </span>
              <span className="flex-1 min-w-0">
                <MathRichText text={opt} />
              </span>
              {isAnswered && isRightOpt && (
                <CheckCircle2 className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" strokeWidth={2} />
              )}
              {isAnswered && isPicked && !isRightOpt && (
                <XCircle className="w-4 h-4 text-[var(--crimson)] shrink-0 mt-0.5" strokeWidth={2} />
              )}
            </button>
          );
        })}
      </div>

      {/* Immediate Teaching Feedback — teaches what went wrong + analogy fix + gap link */}
      {isAnswered && (
        <div
          className={`view-fade rounded-xl border p-4 space-y-2.5 text-xs leading-relaxed ${
            isCorrect
              ? 'bg-[var(--sage-soft)] border-[var(--sage-border)]'
              : 'bg-[var(--amber-soft)]/70 border-[var(--amber-border)]'
          }`}
        >
          <div
            className={`font-semibold ${
              isCorrect ? 'text-[var(--sage)]' : 'text-[var(--amber)]'
            }`}
          >
            {isCorrect ? 'Correct — why this holds' : 'What went wrong'}
          </div>
          <p className="text-[var(--text-primary)]">
            <MathRichText
              text={currentQ.optionFeedback?.[chosenIdx] ?? currentQ.explain}
            />
          </p>

          {!isCorrect && currentQ.analogyFix && (
            <div className="pt-2 border-t border-[var(--amber-border)]/60 flex items-start gap-2 text-[var(--text-secondary)]">
              <Lightbulb className="w-3.5 h-3.5 text-[var(--amber)] shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>
                <strong className="text-[var(--text-primary)]">Mental model:</strong>{' '}
                <MathRichText text={currentQ.analogyFix} />
              </span>
            </div>
          )}

          {!isCorrect && wrongResource && (
            <a
              href={wrongResource.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)] hover:underline pt-0.5"
            >
              <span>
                {wrongResource.type}: {wrongResource.source} — {wrongResource.ref}
              </span>
              <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} />
            </a>
          )}
        </div>
      )}

      {/* Single Primary Footer Action */}
      <div className="flex items-center justify-end pt-1">
        {isAnswered ? (
          <button
            type="button"
            onClick={() => {
              if (stepIdx + 1 < total) setStepIdx((i) => i + 1);
              else setShowSummary(true);
            }}
            className="inline-flex items-center gap-2 h-9 px-5 rounded-lg tactile-cta text-xs font-medium"
          >
            <span>{stepIdx + 1 < total ? 'Next' : 'See Lab Plan'}</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        ) : (
          <span className="text-[11px] text-[var(--text-faint)]">
            Pick an answer to continue and calibrate your Lab.
          </span>
        )}
      </div>
    </div>
  );
}
