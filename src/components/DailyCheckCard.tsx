'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';
import { MathRichText } from '@/components/MathRichText';
import { computeNextReview, createInitialReviewState } from '@/lib/spacedRepetition';
import type { QuizQuestion } from '@/lib/types';

export function DailyCheckCard() {
  const { weakQueue, progress, mistakes, resolveWeakPrerequisite, showToast } = usePortal();

  const targetConcept = useMemo(() => {
    const firstWeak = weakQueue[0]?.rootId ? CONCEPT_MAP[weakQueue[0].rootId] : null;
    if (firstWeak) return firstWeak;
    const firstRefresh = CONCEPTS.find((c) => progress[c.id] === 'refresh');
    if (firstRefresh) return firstRefresh;
    return CONCEPTS.find((c) => c.id === 'matrices') ?? CONCEPTS[0];
  }, [weakQueue, progress]);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  async function startCheck() {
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
        }),
      });
      const data = (await res.json()) as { questions?: QuizQuestion[] };
      setQuestions(data.questions ?? []);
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
      `Check complete: ${correctCount}/${questions.length} · Next review in ${next.intervalDays}d`
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] border-l-[3px] border-l-[var(--amber)] bg-[var(--surface)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-mono text-[var(--amber)]">
            Today&apos;s 3-Minute Check ·{' '}
            {weakQueue[0] ? 'Priority weak root' : 'Adaptive diagnostic'}
          </div>
          <div className="text-sm font-medium text-[var(--text-primary)]">
            Quick check on{' '}
            <Link href={`/concept/${targetConcept.id}`} className="underline decoration-[var(--border-strong)] hover:text-[var(--accent)]">
              {targetConcept.title}
            </Link>{' '}
            (Sem {targetConcept.sem})
          </div>
        </div>
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : void startCheck())}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
        >
          <span>{open ? 'Hide check' : 'Start 3-min check'}</span>
          {!open && <ArrowRight className="w-4 h-4" strokeWidth={1.75} />}
        </button>
      </div>

      {open && (
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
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
                      <div className="text-xs font-medium text-[var(--text-primary)]">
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
                                      : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                              }`}
                            >
                              <MathRichText text={opt} />
                            </button>
                          );
                        })}
                      </div>
                      {submitted && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          <MathRichText text={q.explain} />
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-2">
                {submitted ? (
                  <button
                    type="button"
                    onClick={() => void startCheck()}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>New check</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={Object.keys(answers).length < questions.length}
                    onClick={handleSubmit}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-ink)] text-xs font-medium"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Check answers</span>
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
