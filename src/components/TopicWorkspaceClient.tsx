'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Loader2, Plus, RefreshCw, X } from 'lucide-react';
import { BridgeWorkspace } from '@/components/BridgeWorkspace';
import { pinConceptToTrack } from '@/lib/curationEngine';
import { usePortal } from '@/components/PortalProvider';
import type { Concept } from '@/lib/types';

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

interface TopicWorkspaceClientProps {
  slug: string;
  initialConcept: Concept | null;
}

export function TopicWorkspaceClient({ slug, initialConcept }: TopicWorkspaceClientProps) {
  const {
    generatedConcepts,
    cacheGeneratedConcept,
    curatedTrack,
    setCuratedTrack,
    showToast,
  } = usePortal();

  const cachedLocal = generatedConcepts[slug] ?? null;
  const [generatedOverride, setGeneratedOverride] = useState<Concept | null>(null);
  const concept = generatedOverride ?? initialConcept ?? cachedLocal;
  const [loading, setLoading] = useState<boolean>(!initialConcept && !cachedLocal);
  const [customFocus, setCustomFocus] = useState<'balanced' | 'intuition' | 'code' | 'derivation'>(
    'balanced'
  );
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const loadingStages = [
    'Mapping mathematical intuition & daily-life analogy…',
    'Deriving governing KaTeX equations & notation…',
    'Writing synchronized NumPy implementation & plot…',
  ];

  useEffect(() => {
    if (!loading) {
      setStageIndex(0);
      return;
    }
    const id = setInterval(() => {
      setStageIndex((prev) => (prev + 1) % loadingStages.length);
    }, 2800);
    return () => clearInterval(id);
  }, [loading, loadingStages.length]);

  const generateWorkspace = useCallback(
    async (focus: 'balanced' | 'intuition' | 'code' | 'derivation', forceRegenerate: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/topics/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            topic: titleFromSlug(slug) || slug,
            customFocus: focus,
            forceRegenerate,
          }),
        });
        const data = (await res.json()) as {
          concept?: Concept;
          diagnostic?: string | null;
          error?: string;
        };
        if (!res.ok || !data.concept) {
          setError(data.error ?? 'Could not generate dynamic workspace.');
          return;
        }
        setGeneratedOverride(data.concept);
        cacheGeneratedConcept(data.concept);
        setDiagnostic(data.diagnostic ?? null);
        if (forceRegenerate) {
          showToast(`Customized "${data.concept.title}" for ${focus} focus`);
        }
      } catch {
        setError('Network error while generating topic workspace.');
      } finally {
        setLoading(false);
      }
    },
    [slug, cacheGeneratedConcept, showToast]
  );

  useEffect(() => {
    if (initialConcept || generatedConcepts[slug]) {
      return;
    }
    let active = true;
    fetch('/api/topics/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: titleFromSlug(slug) || slug,
        customFocus: 'balanced',
        forceRegenerate: false,
      }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          concept?: Concept;
          diagnostic?: string | null;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.concept) {
          setError(data.error ?? 'Could not generate dynamic workspace.');
          return;
        }
        setGeneratedOverride(data.concept);
        cacheGeneratedConcept(data.concept);
        setDiagnostic(data.diagnostic ?? null);
      })
      .catch(() => {
        if (active) setError('Network error while generating topic workspace.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, initialConcept, generatedConcepts, cacheGeneratedConcept]);

  const isPinned = Boolean(curatedTrack?.steps.some((s) => s.conceptId === slug));

  if (loading && !concept) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-8 space-y-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[var(--accent)]">
            <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
            <span>{loadingStages[stageIndex]}</span>
          </div>
          <Link
            href="/map"
            onClick={() => abortRef.current?.abort()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Cancel &amp; Back to Map</span>
          </Link>
        </div>
        <h1 className="text-2xl font-medium text-[var(--text-primary)]">
          {titleFromSlug(slug)}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
          Building governing KaTeX equations, daily-life analogy, verified parameterized plot,
          Hands-On Lab Mission, and synchronized NumPy snippet.
        </p>
      </div>
    );
  }

  if (error && !concept) {
    return (
      <div className="rounded-xl border border-[var(--crimson-border)] bg-[var(--crimson-soft)] p-6 space-y-3 text-xs text-[var(--crimson)]">
        <div className="font-medium">{error}</div>
        <button
          type="button"
          onClick={() => void generateWorkspace(customFocus, true)}
          className="h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] font-medium"
        >
          Retry generation
        </button>
      </div>
    );
  }

  if (!concept) return null;

  return (
    <div className="space-y-4">
      {/* Dynamic Workspace Customizer & Pin Bar */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-mono text-[var(--accent)]">
            On-demand dynamic topic · Cached in your workspace
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Tailor how this lesson emphasizes intuition, NumPy shapes, or formal derivations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Customize dynamic lesson emphasis"
            value={customFocus}
            onChange={(e) =>
              setCustomFocus(
                e.target.value as 'balanced' | 'intuition' | 'code' | 'derivation'
              )
            }
            className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="balanced">Emphasis: Balanced Math + ML</option>
            <option value="intuition">Emphasis: Plain Intuition &amp; Analogy</option>
            <option value="code">Emphasis: NumPy Code &amp; Shapes</option>
            <option value="derivation">Emphasis: Formal Derivation</option>
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => void generateWorkspace(customFocus, true)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            <span>{loading ? 'Updating…' : 'Customize lesson'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isPinned) {
                void setCuratedTrack(
                  pinConceptToTrack(curatedTrack, {
                    conceptId: slug,
                    title: concept.title,
                    isDynamic: true,
                  })
                );
                showToast(`Pinned "${concept.title}" to your study track`);
              }
            }}
            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border text-xs font-medium transition-colors duration-150 ${
              isPinned
                ? 'bg-[var(--sage-soft)] border-[var(--sage-border)] text-[var(--sage)]'
                : 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
            }`}
          >
            {isPinned ? (
              <>
                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>In My Track</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Pin to My Track</span>
              </>
            )}
          </button>
        </div>
      </div>

      {diagnostic && (
        <div
          role="status"
          className="p-3 rounded-lg bg-[var(--amber-soft)] border border-[var(--amber-border)] text-xs text-[var(--text-primary)]"
        >
          <strong className="font-medium text-[var(--amber)]">Provider diagnostic:</strong>{' '}
          {diagnostic} Rendered verified parameterized simulation and NumPy scaffold so you can
          keep studying immediately.
        </div>
      )}

      <BridgeWorkspace key={`${concept.id}-${concept.mathLatex}`} concept={concept} />
    </div>
  );
}
