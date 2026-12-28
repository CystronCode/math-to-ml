'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bookmark, BookmarkCheck, Loader2, Lock, X } from 'lucide-react';
import { usePortal } from '@/components/PortalProvider';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getConceptLockState } from '@/lib/semesterLock';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';
import { slugifyTopic } from '@/lib/slug';
import type { BridgeCard } from '@/lib/types';

export function BridgeCardModal() {
  const {
    user,
    progress,
    activeBridgeCard,
    setActiveBridgeCard,
    pendingOutsideTopic,
    clearPendingOutsideTopic,
    bridgeCards,
    saveBridgeCard,
    deleteBridgeCard,
    learnerMemory,
    showToast,
  } = usePortal();
  const isAdmin = user?.role === 'admin';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingOutsideTopic) return;
    let active = true;
    const topic = pendingOutsideTopic;

    const timer = setTimeout(() => {
      if (!active) return;
      const existing = bridgeCards.find(
        (c) => c.topic.toLowerCase() === topic.toLowerCase()
      );
      if (existing) {
        setActiveBridgeCard(existing);
        clearPendingOutsideTopic();
        return;
      }

      setLoading(true);
      setError(null);
      fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'bridge_card',
          outsideTopic: topic,
          mode: learnerMemory.preferredDepth,
          question: `Generate Math-to-ML Bridge Card for ${topic}`,
          learnerMemory,
        }),
      })
        .then((r) => r.json())
        .then((data: { card?: BridgeCard; error?: string }) => {
          if (!active) return;
          if (data.card) {
            setActiveBridgeCard(data.card);
          } else {
            setError(data.error ?? 'Could not build Bridge Card right now.');
          }
        })
        .catch(() => {
          if (active) setError('Network error while generating Bridge Card.');
        })
        .finally(() => {
          if (active) {
            setLoading(false);
            clearPendingOutsideTopic();
          }
        });
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    pendingOutsideTopic,
    bridgeCards,
    learnerMemory,
    setActiveBridgeCard,
    clearPendingOutsideTopic,
  ]);

  useEffect(() => {
    if (!activeBridgeCard && !loading && !error) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveBridgeCard(null);
        setError(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeBridgeCard, loading, error, setActiveBridgeCard]);

  if (!activeBridgeCard && !loading && !error) return null;

  const isSaved = activeBridgeCard
    ? bridgeCards.some((c) => c.id === activeBridgeCard.id)
    : false;
  const topicSlug = activeBridgeCard ? slugifyTopic(activeBridgeCard.topic) || 'topic' : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Outside-Syllabus Math-to-ML Bridge Card"
      className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setActiveBridgeCard(null);
          setError(null);
        }
      }}
    >
      <div className="popover-enter bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl rounded-xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-[var(--accent)]">
              Outside-syllabus Math → ML Bridge Card
            </div>
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              {loading ? 'Generating Bridge Card…' : activeBridgeCard?.title ?? 'Outside-syllabus topic'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Bridge Card"
            onClick={() => {
              setActiveBridgeCard(null);
              setError(null);
            }}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {loading && (
          <div className="py-12 flex flex-col items-center gap-3 text-xs text-[var(--text-secondary)]">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" strokeWidth={1.75} />
            <span>Drafting intuition, KaTeX formula, NumPy snippet, and core links…</span>
          </div>
        )}

        {error && !loading && (
          <div className="p-4 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--crimson)]">
            {error}
          </div>
        )}

        {activeBridgeCard && !loading && (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-3 text-xs leading-relaxed text-[var(--text-primary)]">
              <div>
                <div className="text-[11px] font-semibold text-[var(--accent)]">Intuition</div>
                <p className="mt-1">
                  <MathRichText text={activeBridgeCard.intuition} />
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-hairline)]">
                <div>
                  <div className="text-[11px] font-semibold text-[var(--sage)]">Where ML uses it</div>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    <MathRichText text={activeBridgeCard.whereUsed} />
                  </p>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[var(--terra)]">Why it matters</div>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    <MathRichText text={activeBridgeCard.whyUsed} />
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--text-faint)]">
                Core mathematical form
              </div>
              <KaTeXFormula latex={activeBridgeCard.formulaLatex} displayMode={true} />
            </div>

            <div className="rounded-lg overflow-hidden border border-[var(--border-hairline)] bg-[var(--code-bg)] text-[var(--code-ink)]">
              <div className="px-4 py-2 border-b border-white/10 font-mono text-[11px] text-[var(--code-muted)]">
                NumPy illustration
              </div>
              <pre className="p-4 font-mono text-xs leading-relaxed overflow-x-auto text-[var(--code-ink)]">
                {activeBridgeCard.numpySnippet}
              </pre>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--text-faint)]">
                Connected Sem 1–7 concepts
              </div>
              <div className="flex flex-wrap gap-2">
                {activeBridgeCard.relatedConceptIds.map((id) => {
                  const target = CONCEPT_MAP[id];
                  if (!target) return null;
                  const lockState = getConceptLockState(target, CONCEPTS, progress, { isAdmin });
                  if (lockState.locked) {
                    return (
                      <span
                        key={id}
                        title={lockState.reason}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/60 text-xs font-medium text-[var(--text-faint)] cursor-not-allowed"
                      >
                        <Lock className="w-3 h-3" strokeWidth={1.75} />
                        <span>
                          Sem {target.sem} · {target.title}
                        </span>
                      </span>
                    );
                  }
                  return (
                    <Link
                      key={id}
                      href={`/concept/${id}`}
                      onClick={() => setActiveBridgeCard(null)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
                    >
                      Sem {target.sem} · {target.title} →
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (isSaved) {
                    deleteBridgeCard(activeBridgeCard.id);
                    showToast('Removed Bridge Card bookmark');
                  } else {
                    saveBridgeCard(activeBridgeCard);
                    showToast('Bookmarked Bridge Card locally');
                  }
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck className="w-3.5 h-3.5 text-[var(--sage)]" strokeWidth={1.75} />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                    <span>Bookmark</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <Link
                  href={`/topic/${topicSlug}`}
                  onClick={() => setActiveBridgeCard(null)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors duration-150"
                >
                  <span>Full Interactive Lab</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveBridgeCard(null)}
                  className="h-9 px-4 rounded-lg tactile-cta text-xs font-medium"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
