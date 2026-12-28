'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, RotateCcw, X, Zap } from 'lucide-react';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getConceptLockState } from '@/lib/semesterLock';
import { usePortal } from '@/components/PortalProvider';
import { MathRichText } from '@/components/MathRichText';
import { computeNextReview, createInitialReviewState } from '@/lib/spacedRepetition';
import { getDailyLifeExample, getRecommendedMode } from '@/lib/masteryModel';
import type { QuizQuestion } from '@/lib/types';

interface DailyCheckCardProps {
  /** Optional controlled open state so parent can expand quiz across full width */
  expanded?: boolean;
  onExpandedChange?: (open: boolean) => void;
}

export function DailyCheckCard({
  expanded,
  onExpandedChange,
}: DailyCheckCardProps = {}) {
  const {
    user,
    preferences,
    weakQueue,
    progress,
    mistakes,
    masteryBeliefs,
    recordAttemptDomino,
    resolveWeakPrerequisite,
    showToast,
  } = usePortal();
  const isAdmin = user?.role === 'admin';

  const targetConcept = useMemo(() => {
    const isUnlocked = (c: (typeof CONCEPTS)[number]) =>
      !getConceptLockState(c, CONCEPTS, progress, {
        isAdmin,
        stageYear: preferences.year,
      }).locked;
    const firstWeak = weakQueue[0]?.rootId ? CONCEPT_MAP[weakQueue[0].rootId] : null;
    if (firstWeak && isUnlocked(firstWeak)) return firstWeak;
    const firstRefresh = CONCEPTS.find(
      (c) =>
        (progress[c.id] === 'refresh' || progress[c.id] === 'getting_clear') &&
        isUnlocked(c)
    );
    if (firstRefresh) return firstRefresh;
    const firstUnfinished = CONCEPTS.find((c) => progress[c.id] !== 'solid' && isUnlocked(c));
    if (firstUnfinished) return firstUnfinished;
    return CONCEPTS.find((c) => c.id === 'matrices') ?? CONCEPTS[0];
  }, [weakQueue, progress, isAdmin, preferences.year]);

  const [internalOpen, setInternalOpen] = useState(false);
  const open = expanded ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (onExpandedChange) onExpandedChange(next);
    else setInternalOpen(next);
  };

  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [lastProb, setLastProb] = useState<number | null>(null);
  const [attemptSeed, setAttemptSeed] = useState(0);

  async function startCheck() {
    const nextSeed = attemptSeed + 1;
    setAttemptSeed(nextSeed);
    setOpen(true);
    setSubmitted(false);
    setAnswers({});
    setLoading(true);
    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conceptId: targetConcept.id,
          weakRoots: weakQueue.map((w) => w.rootId),
          refreshConcepts: Object.entries(progress)
            .filter(([, s]) => s === 'refresh')
            .map(([id]) => id),
          recentMistakes: mistakes.slice(0, 4).map((m) => m.thinkingError.slice(0, 140)),
          attemptSeed: nextSeed,
        }),
      });
      const data = (await res.json()) as { questions?: QuizQuestion[] };
      if (!res.ok) {
        showToast('Could not generate check right now. Try again shortly.');
        setQuestions([]);
        return;
      }
      setQuestions(data.questions ?? []);
    } catch {
      showToast('Network error while generating check. Try again when connected.');
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit() {
    const correctCount = questions.filter((q, idx) => answers[idx] === q.ans).length;
    const quality = (correctCount === questions.length ? 5 : correctCount >= 1 ? 3 : 1) as
      | 1
      | 3
      | 5;
    const passed = correctCount >= Math.ceil(questions.length / 2);
    recordAttemptDomino(targetConcept.id, targetConcept.prereqs, passed, 1.0);
    const curBelief = masteryBeliefs[targetConcept.id];
    const alpha = (curBelief?.alpha ?? 2) + (passed ? 1 : 0);
    const beta = (curBelief?.beta ?? 2) + (passed ? 0 : 1);
    const prob = Number((alpha / (alpha + beta)).toFixed(2));
    setLastProb(prob);
    const next = computeNextReview(createInitialReviewState(targetConcept.id), quality);
    try {
      window.localStorage.setItem(`mathtoml:srs:${targetConcept.id}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (quality >= 5 && weakQueue.some((w) => w.rootId === targetConcept.id)) {
      void resolveWeakPrerequisite(targetConcept.id);
    }
    setSubmitted(true);
    showToast(
      `Check complete: ${correctCount}/${questions.length} · ~${Math.round(prob * 100)}% mastery · Next review in ${next.intervalDays}d`
    );
  }

  return (
    <div className="rounded-xl glass-panel px-4 py-3 sm:px-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--amber-soft)] border border-[var(--amber-border)] text-[var(--amber)] flex items-center justify-center shrink-0">
            <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:text-[13px]">
            <span className="font-medium text-[var(--amber)]">
              3-Min Recall
            </span>
            <span className="text-[var(--text-faint)]">·</span>
            <Link
              href={`/concept/${targetConcept.id}`}
              className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors truncate"
            >
              {targetConcept.title}
            </Link>
            <span className="font-mono text-[11px] text-[var(--text-faint)]">
              Sem {targetConcept.sem}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (open ? setOpen(false) : void startCheck())}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--amber-border)] hover:bg-[var(--amber-soft)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 shrink-0"
        >
          {open ? (
            <>
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Close</span>
            </>
          ) : (
            <>
              <span>Start</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--amber)]" strokeWidth={1.75} />
            </>
          )}
        </button>
      </div>

      {open && (
        <div className="view-fade pt-4 border-t border-[var(--border-hairline)] space-y-4">
          {loading ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Generating 3 adaptive questions…
            </p>
          ) : (
            <>
              <div className="space-y-4">
                {questions.map((q, qIdx) => {
                  const chosen = answers[qIdx];
                  return (
                    <div key={qIdx} className="space-y-2">
                      <div className="text-xs sm:text-[13px] font-medium text-[var(--text-primary)]">
                        {qIdx + 1}. <MathRichText text={q.q} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.opts.map((opt, oIdx) => {
                          const isPicked = chosen === oIdx;
                          const isRight = submitted && oIdx === q.ans;
                          const isWrong = submitted && isPicked && oIdx !== q.ans;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={submitted}
                              onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                              className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors duration-150 ${
                                isRight
                                  ? 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--text-primary)]'
                                  : isWrong
                                    ? 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--text-primary)]'
                                    : isPicked
                                      ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)]'
                                      : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <MathRichText text={opt} />
                            </button>
                          );
                        })}
                      </div>
                      {submitted && (
                        <p className="text-xs text-[var(--text-secondary)] pl-1">
                          <MathRichText text={q.explain} />
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {submitted && (
                <div className="p-3.5 rounded-lg bg-[var(--sage-soft)] border border-[var(--sage-border)] space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Intuition &amp; ML Takeaway
                    </span>
                    {lastProb !== null && (
                      <span className="font-mono text-[11px] text-[var(--sage)]">
                        ~{Math.round(lastProb * 100)}% mastery · {getRecommendedMode(lastProb)}
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--text-primary)] leading-relaxed">
                    {getDailyLifeExample(targetConcept)}
                  </p>
                  <Link
                    href={`/concept/${targetConcept.id}`}
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline pt-0.5"
                  >
                    <span>Open {targetConcept.title} studio →</span>
                  </Link>
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                {submitted ? (
                  <button
                    type="button"
                    onClick={() => void startCheck()}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Retry</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={Object.keys(answers).length < questions.length}
                    onClick={handleSubmit}
                    className="inline-flex items-center gap-1.5 h-8 px-4 rounded-lg tactile-cta disabled:opacity-50 text-xs font-medium"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Check</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
