'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, Loader2, Sparkles, X } from 'lucide-react';
import { usePortal } from '@/components/PortalProvider';
import { CONCEPT_MAP } from '@/data/concepts';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';
import type { BridgeCard } from '@/lib/types';

export function BridgeCardModal() {
  const {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Outside-Syllabus Math-to-ML Bridge Card"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setActiveBridgeCard(null);
          setError(null);
        }
      }}
    >
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-2xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Outside-Syllabus Math → ML Bridge Card
            </span>
            <h2 className="text-lg font-bold text-[var(--text-primary)] mt-1.5">
              {loading ? 'Generating Bridge Card…' : activeBridgeCard?.title ?? 'Outside-Syllabus Topic'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Bridge Card"
            onClick={() => {
              setActiveBridgeCard(null);
              setError(null);
            }}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading && (
          <div className="py-12 flex flex-col items-center gap-3 text-xs text-[var(--text-secondary)]">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <span>Drafting intuition, KaTeX formula, NumPy snippet, and core links…</span>
          </div>
        )}

        {error && !loading && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        {activeBridgeCard && !loading && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-2.5 text-xs leading-relaxed text-[var(--text-primary)]">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Intuition
                </div>
                <p className="mt-1">
                  <MathRichText text={activeBridgeCard.intuition} />
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]">
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Where ML Uses It
                  </div>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    <MathRichText text={activeBridgeCard.whereUsed} />
                  </p>
                </div>
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Why It Matters
                  </div>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    <MathRichText text={activeBridgeCard.whyUsed} />
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                Core Mathematical Form
              </div>
              <KaTeXFormula latex={activeBridgeCard.formulaLatex} displayMode={true} />
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#0B1120] text-slate-100">
              <div className="px-3.5 py-2 bg-slate-950/80 border-b border-white/10 font-mono text-xs text-slate-300">
                NumPy Illustration
              </div>
              <pre className="p-3.5 font-mono text-xs leading-relaxed overflow-x-auto text-emerald-300">
                {activeBridgeCard.numpySnippet}
              </pre>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Connected Core Sem 1–7 Concepts
              </div>
              <div className="flex flex-wrap gap-2">
                {activeBridgeCard.relatedConceptIds.map((id) => {
                  const target = CONCEPT_MAP[id];
                  if (!target) return null;
                  return (
                    <Link
                      key={id}
                      href={`/concept/${id}`}
                      onClick={() => setActiveBridgeCard(null)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-blue-500 text-xs font-semibold text-[var(--text-primary)] transition"
                    >
                      Sem {target.sem} · {target.title} →
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:bg-[var(--surface)] text-xs font-semibold text-[var(--text-primary)] transition"
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4 text-emerald-600" />
                    <span>Saved Locally (Click to Remove)</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4 text-blue-600" />
                    <span>Bookmark Locally</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveBridgeCard(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
