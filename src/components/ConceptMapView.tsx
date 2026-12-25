'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { ArrowRight, GitFork, List, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  CONCEPT_MAP,
  CONCEPTS,
  DOMAIN_OPTIONS,
  getRecursivePowers,
  getRecursiveRoots,
  POWERS_MAP,
  SEM_STAGE_META,
  YEAR_OPTIONS,
} from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';
import { useVizTheme } from '@/lib/useVizTheme';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { suggestTypoMatches } from '@/components/CommandPalette';
import type { Concept } from '@/lib/types';

const DOMAIN_ORDER = [
  'Linear Algebra',
  'Multivariable Calculus',
  'Probability & Info Theory',
  'Optimization',
  'ML & Deep Learning',
] as const;

export function ConceptMapView() {
  const searchParams = useSearchParams();
  const focusParam = searchParams.get('focus');
  const palette = useVizTheme();

  const {
    preferences,
    progress,
    weakQueue,
    setPreferencesOpen,
    openOutsideTopicRequest,
  } = usePortal();

  const [viewMode, setViewMode] = useState<'pathway' | 'full_map' | 'outline'>('pathway');
  const [mapLayout, setMapLayout] = useState<'semester' | 'pillar'>('semester');
  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [isolatePath, setIsolatePath] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const prefYear = preferences.year;

  // Recommended pathway (non-empty for all Stages 1–4 including Sem 7)
  const recommendedPath = useMemo(() => {
    const picks: Array<{ concept: Concept; reason: string; badgeCls: string }> = [];
    const seen = new Set<string>();

    for (const w of weakQueue) {
      const c = CONCEPT_MAP[w.rootId];
      if (c && !seen.has(c.id)) {
        seen.add(c.id);
        picks.push({
          concept: c,
          reason: `Flagged root from ${CONCEPT_MAP[w.conceptId]?.title ?? 'Readiness Check'}`,
          badgeCls:
            'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800',
        });
      }
      if (picks.length >= 2) break;
    }

    const yearObj = YEAR_OPTIONS.find((y) => y.year === prefYear) ?? YEAR_OPTIONS[2];
    const semMin = yearObj.year === 4 ? 7 : (yearObj.year - 1) * 2 + 1;
    const semMax = yearObj.year === 4 ? 7 : yearObj.year * 2;

    const stageMatches = CONCEPTS.filter(
      (c) => !seen.has(c.id) && c.sem >= semMin && c.sem <= semMax
    ).sort((a, b) => {
      const aScore = progress[a.id] === 'refresh' ? -2 : progress[a.id] === 'solid' ? 2 : 0;
      const bScore = progress[b.id] === 'refresh' ? -2 : progress[b.id] === 'solid' ? 2 : 0;
      return aScore - bScore || a.sem - b.sem;
    });

    for (const c of stageMatches) {
      if (picks.length >= 4) break;
      seen.add(c.id);
      picks.push({
        concept: c,
        reason: `${yearObj.label} (${yearObj.sems}) · ${c.domain}`,
        badgeCls:
          'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-200 border-blue-200 dark:border-blue-800',
      });
    }

    return picks;
  }, [weakQueue, prefYear, progress]);

  const initialSelected =
    (focusParam && CONCEPT_MAP[focusParam] ? focusParam : null) ??
    (preferences.lastConceptId && CONCEPT_MAP[preferences.lastConceptId]
      ? preferences.lastConceptId
      : null) ??
    recommendedPath[0]?.concept.id ??
    'grad-descent';

  const [selectedId, setSelectedId] = useState<string>(initialSelected);

  const roots = useMemo(() => getRecursiveRoots(selectedId), [selectedId]);
  const powers = useMemo(() => getRecursivePowers(selectedId), [selectedId]);

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return CONCEPTS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        `sem ${c.sem}`.includes(q)
    ).slice(0, 6);
  }, [searchQuery]);

  const typoHits = useMemo(
    () => (searchQuery.trim().length >= 3 && searchHits.length === 0 ? suggestTypoMatches(searchQuery) : []),
    [searchQuery, searchHits.length]
  );

  // Build React Flow graph nodes + header banners for either By Sem 1-7 or By Math Pillar
  const { rfNodes, rfEdges } = useMemo(() => {
    const visibleConcepts = CONCEPTS.filter(
      (c) => domainFilter === 'ALL' || c.domain === domainFilter
    );
    const activeLineage = new Set<string>([selectedId, ...roots, ...powers]);
    const finalConcepts = isolatePath
      ? visibleConcepts.filter((c) => activeLineage.has(c.id))
      : visibleConcepts;
    const finalIds = new Set(finalConcepts.map((c) => c.id));

    const nodes: Node[] = [];
    const columnBuckets = new Map<number, Concept[]>();

    if (mapLayout === 'semester') {
      SEM_STAGE_META.forEach((stage, colIdx) => {
        nodes.push({
          id: `hdr-sem-${stage.sem}`,
          type: 'default',
          draggable: false,
          selectable: false,
          position: { x: colIdx * 245, y: 0 },
          data: { label: `${stage.label} · ${stage.sub}` },
          style: {
            width: 215,
            background: palette.isDark ? '#162238' : '#EFF6FF',
            color: palette.isDark ? '#93C5FD' : '#1D4ED8',
            border: `1px solid ${palette.isDark ? '#334155' : '#BFDBFE'}`,
            borderRadius: 10,
            fontSize: 11,
            fontWeight: 700,
            textAlign: 'center',
            pointerEvents: 'none',
          },
        });
      });
      for (const c of finalConcepts) {
        const colIdx = Math.min(6, Math.max(0, c.sem - 1));
        const list = columnBuckets.get(colIdx) ?? [];
        list.push(c);
        columnBuckets.set(colIdx, list);
      }
    } else {
      DOMAIN_ORDER.forEach((dom, colIdx) => {
        nodes.push({
          id: `hdr-dom-${colIdx}`,
          type: 'default',
          draggable: false,
          selectable: false,
          position: { x: colIdx * 265, y: 0 },
          data: { label: dom },
          style: {
            width: 230,
            background: palette.isDark ? '#162238' : '#EFF6FF',
            color: palette.isDark ? '#93C5FD' : '#1D4ED8',
            border: `1px solid ${palette.isDark ? '#334155' : '#BFDBFE'}`,
            borderRadius: 10,
            fontSize: 11,
            fontWeight: 700,
            textAlign: 'center',
            pointerEvents: 'none',
          },
        });
      });
      for (const c of finalConcepts) {
        const colIdx = Math.max(0, DOMAIN_ORDER.indexOf(c.domain));
        const list = columnBuckets.get(colIdx) ?? [];
        list.push(c);
        columnBuckets.set(colIdx, list);
      }
    }

    const colStepX = mapLayout === 'semester' ? 245 : 265;
    const cardWidth = mapLayout === 'semester' ? 215 : 230;

    for (const [colIdx, list] of columnBuckets.entries()) {
      list.sort((a, b) => a.sem - b.sem);
      list.forEach((c, rowIdx) => {
        const isSel = c.id === selectedId;
        const isRoot = roots.has(c.id);
        const isPower = powers.has(c.id);
        const isDim = !isSel && !isRoot && !isPower;
        const mastery = progress[c.id];

        let bg = palette.isDark ? '#0F172A' : '#FFFFFF';
        let border = palette.isDark ? '#334155' : '#CBD5E1';
        if (isSel) {
          bg = palette.isDark ? '#1E3A8A' : '#EFF6FF';
          border = '#3B82F6';
        } else if (isRoot) {
          bg = palette.isDark ? '#451A03' : '#FFFBEB';
          border = '#D97706';
        } else if (isPower) {
          bg = palette.isDark ? '#064E3B' : '#ECFDF5';
          border = '#10B981';
        }

        nodes.push({
          id: c.id,
          position: { x: colIdx * colStepX, y: 66 + rowIdx * 96 },
          data: {
            label: (
              <div className="text-left leading-snug">
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono opacity-80">
                  <span>Sem {c.sem}</span>
                  <span>
                    {mastery === 'solid'
                      ? 'Solid'
                      : mastery === 'getting_clear'
                        ? 'Clear'
                        : mastery === 'refresh'
                          ? 'Refresh'
                          : ''}
                  </span>
                </div>
                <div className="text-xs font-bold mt-0.5 line-clamp-2">{c.title}</div>
              </div>
            ),
          },
          style: {
            width: cardWidth,
            background: bg,
            color: palette.text,
            border: `2px solid ${border}`,
            borderRadius: 12,
            padding: '8px 10px',
            opacity: isDim ? 0.32 : 1,
            cursor: 'pointer',
          },
        });
      });
    }

    const edges: Edge[] = [];
    for (const c of finalConcepts) {
      for (const pid of c.prereqs) {
        if (!finalIds.has(pid)) continue;
        const isRootEdge = (c.id === selectedId || roots.has(c.id)) && roots.has(pid);
        const isPowerEdge = (pid === selectedId || powers.has(pid)) && powers.has(c.id);
        const stroke = isRootEdge
          ? '#D97706'
          : isPowerEdge
            ? '#10B981'
            : palette.isDark
              ? '#334155'
              : '#CBD5E1';
        edges.push({
          id: `${pid}->${c.id}`,
          source: pid,
          target: c.id,
          animated: false,
          markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
          style: {
            stroke,
            strokeWidth: isRootEdge || isPowerEdge ? 2.2 : 1.2,
            opacity: isRootEdge || isPowerEdge ? 0.95 : 0.25,
          },
        });
      }
    }

    return { rfNodes: nodes, rfEdges: edges };
  }, [domainFilter, isolatePath, mapLayout, palette, powers, progress, roots, selectedId]);

  const selectedConcept = CONCEPT_MAP[selectedId] ?? CONCEPTS[0];
  const lastConcept =
    preferences.lastConceptId && CONCEPT_MAP[preferences.lastConceptId]
      ? CONCEPT_MAP[preferences.lastConceptId]
      : null;

  return (
    <section className="view-fade space-y-6 pb-10">
      {/* Top Search & View Controls Card */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              Sem 1–7 Math → ML Learning Map
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Explore all {CONCEPTS.length} connected concepts across Sem 1–7, trace math roots and
              downstream ML uses, or type any outside-syllabus math topic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)] text-xs font-semibold"
              role="group"
              aria-label="Map view mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('pathway')}
                className={`px-3 py-1.5 rounded-md transition ${
                  viewMode === 'pathway'
                    ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Guided Pathway
              </button>
              <button
                type="button"
                onClick={() => setViewMode('full_map')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md transition ${
                  viewMode === 'full_map'
                    ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <GitFork className="w-3.5 h-3.5" />
                <span>Full Graph</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('outline')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md transition ${
                  viewMode === 'outline'
                    ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Accessible Outline</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPreferencesOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Stage &amp; Goal</span>
            </button>
          </div>
        </div>

        {/* Unified Search + Outside-Syllabus Bridge Trigger */}
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search any Sem 1–7 concept (e.g., Backpropagation, SVD, Shapley, Bellman) or enter any outside-syllabus math topic…"
            aria-label="Search concepts or outside-syllabus math topics"
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus-visible:ring-2 focus-visible:ring-blue-500 transition"
          />
        </div>

        {searchQuery.trim().length > 0 && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3 space-y-2">
            {searchHits.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {searchHits.map((c) => (
                  <Link
                    key={c.id}
                    href={`/concept/${c.id}`}
                    className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-blue-500 transition"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                      <span>{c.title}</span>
                      <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                        Sem {c.sem}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                      {c.summary}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                  <div>
                    <strong className="text-[var(--text-primary)]">
                      &ldquo;{searchQuery.trim()}&rdquo; is outside the 28-concept core syllabus.
                    </strong>
                    <p className="text-[var(--text-secondary)] mt-0.5">
                      Generate a fast Math → ML Bridge Card with KaTeX formula, NumPy snippet, and
                      core syllabus links.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openOutsideTopicRequest(searchQuery.trim())}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shrink-0 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Bridge Card →</span>
                  </button>
                </div>

                {typoHits.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[var(--text-secondary)] font-semibold">Did you mean:</span>
                    {typoHits.map((t) => (
                      <Link
                        key={t.id}
                        href={`/concept/${t.id}`}
                        className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-blue-500 font-semibold text-[var(--text-primary)]"
                      >
                        {t.title} (Sem {t.sem})
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Resume Banner */}
      {lastConcept && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <span className="font-mono uppercase tracking-wider text-blue-700 dark:text-blue-300 font-bold">
              Resume Last Workspace
            </span>
            <span className="mx-2 text-[var(--text-secondary)]">·</span>
            <strong className="text-[var(--text-primary)]">
              Sem {lastConcept.sem} · {lastConcept.title}
            </strong>
          </div>
          <Link
            href={`/concept/${lastConcept.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            <span>Continue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* VIEW 1: GUIDED PATHWAY + ALL 28 SEM 1-7 CONCEPTS */}
      {viewMode === 'pathway' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Recommended Starting Path ({recommendedPath.length})
              </h2>
              <span className="text-xs text-[var(--text-secondary)]">
                Showing {recommendedPath.length} prioritized · All {CONCEPTS.length} concepts below
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {recommendedPath.map(({ concept: c, reason, badgeCls }) => (
                <Link
                  key={c.id}
                  href={`/concept/${c.id}`}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-blue-500 p-4 shadow-xs transition flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badgeCls}`}
                    >
                      {reason}
                    </span>
                    <div className="text-sm font-bold text-[var(--text-primary)]">{c.title}</div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                      {c.summary}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-hairline)] text-xs text-blue-700 dark:text-blue-300">
                    <KaTeXFormula latex={c.mlLatex} displayMode={false} />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Complete Sem 1–7 Grid */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Complete Sem 1–7 Curriculum ({CONCEPTS.length} Concepts)
              </h2>
              <select
                aria-label="Filter by Math Pillar"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {DOMAIN_OPTIONS.map((dom) => (
                  <option key={dom} value={dom}>
                    {dom === 'ALL' ? 'All 5 Math Pillars' : dom}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {CONCEPTS.filter((c) => domainFilter === 'ALL' || c.domain === domainFilter)
                .sort((a, b) => a.sem - b.sem)
                .map((c) => {
                  const st = progress[c.id];
                  return (
                    <Link
                      key={c.id}
                      href={`/concept/${c.id}`}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-blue-500 p-3.5 transition flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                          <span>Sem {c.sem} · {c.domain}</span>
                          {st && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold ${
                                st === 'solid'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : st === 'getting_clear'
                                    ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {st === 'solid' ? 'Solid' : st === 'getting_clear' ? 'Clear' : 'Refresh'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                          {c.title}
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                          {c.summary}
                        </p>
                      </div>
                      <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Open Workspace →
                      </div>
                    </Link>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: FULL INTERACTIVE REACT FLOW GRAPH */}
      {viewMode === 'full_map' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-lg bg-[var(--surface)] p-0.5 border border-[var(--border-hairline)] font-semibold"
                  role="group"
                  aria-label="Graph layout grouping"
                >
                  <button
                    type="button"
                    onClick={() => setMapLayout('semester')}
                    className={`px-2.5 py-1 rounded-md transition ${
                      mapLayout === 'semester'
                        ? 'bg-blue-600 text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    By Sem 1–7
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapLayout('pillar')}
                    className={`px-2.5 py-1 rounded-md transition ${
                      mapLayout === 'pillar'
                        ? 'bg-blue-600 text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    By Math Pillar
                  </button>
                </div>

                <label className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isolatePath}
                    onChange={(e) => setIsolatePath(e.target.checked)}
                    className="accent-blue-600"
                  />
                  <span>Show Connected Path Only</span>
                </label>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  Math Roots
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  ML Uses
                </span>
              </div>
            </div>

            <div className="h-[560px] w-full">
              <ReactFlow
                nodes={rfNodes}
                edges={rfEdges}
                fitView
                onNodeClick={(_e, node) => {
                  if (CONCEPT_MAP[node.id]) setSelectedId(node.id);
                }}
                proOptions={{ hideAttribution: true }}
              >
                <Background color={palette.gridMajor} gap={20} />
                <Controls />
                <MiniMap
                  nodeColor={(n) =>
                    n.id === selectedId
                      ? '#3B82F6'
                      : roots.has(n.id)
                        ? '#D97706'
                        : powers.has(n.id)
                          ? '#10B981'
                          : '#64748B'
                  }
                />
              </ReactFlow>
            </div>
          </div>

          {/* Selected Node Inspector */}
          <aside className="lg:col-span-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                {selectedConcept.track}
              </div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {selectedConcept.title}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {selectedConcept.summary}
              </p>

              <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
                <KaTeXFormula latex={selectedConcept.mlLatex} displayMode={false} />
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-amber-700 dark:text-amber-300">
                  Direct Math Roots ({selectedConcept.prereqs.length})
                </div>
                {selectedConcept.prereqs.length === 0 ? (
                  <div className="text-[var(--text-secondary)]">Foundational root topic</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedConcept.prereqs.map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setSelectedId(pid)}
                        className="px-2 py-1 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-900 dark:text-amber-200"
                      >
                        {CONCEPT_MAP[pid]?.title ?? pid}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-emerald-700 dark:text-emerald-300">
                  Powers Downstream ML ({(POWERS_MAP[selectedConcept.id] ?? []).length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(POWERS_MAP[selectedConcept.id] ?? []).map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setSelectedId(cid)}
                      className="px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200"
                    >
                      {CONCEPT_MAP[cid]?.title ?? cid}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Link
              href={`/concept/${selectedConcept.id}`}
              className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold text-center transition"
            >
              Open Interactive Workspace →
            </Link>
          </aside>
        </div>
      )}

      {/* VIEW 3: KEYBOARD-ACCESSIBLE SEM 1–7 OUTLINE */}
      {viewMode === 'outline' && (
        <div className="space-y-4">
          {SEM_STAGE_META.map((stage) => {
            const semConcepts = CONCEPTS.filter((c) => c.sem === stage.sem);
            return (
              <div
                key={stage.sem}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {stage.label} — {stage.sub}
                  </h2>
                  <span className="font-mono text-xs text-[var(--text-secondary)]">
                    {semConcepts.length} concepts
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {semConcepts.map((c) => (
                    <div
                      key={c.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <Link
                          href={`/concept/${c.id}`}
                          className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {c.title}
                        </Link>
                        <span className="mx-2 text-[var(--text-secondary)]">·</span>
                        <span className="text-[var(--text-secondary)]">{c.domain}</span>
                        {c.prereqs.length > 0 && (
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Requires:{' '}
                            {c.prereqs
                              .map((pid) => CONCEPT_MAP[pid]?.title)
                              .filter(Boolean)
                              .join(', ')}
                          </div>
                        )}
                      </div>
                      <Link
                        href={`/concept/${c.id}`}
                        className="font-semibold text-[var(--text-primary)] hover:text-blue-600 shrink-0"
                      >
                        Study →
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
