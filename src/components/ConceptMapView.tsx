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
import { ArrowRight, Search, SlidersHorizontal } from 'lucide-react';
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
import { DailyCheckCard } from '@/components/DailyCheckCard';
import { suggestTypoMatches } from '@/components/CommandPalette';
import { slugifyTopic } from '@/lib/curriculum';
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
            'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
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
        reason: `${yearObj.sems} · ${c.domain}`,
        badgeCls:
          'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]',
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
    () =>
      searchQuery.trim().length >= 3 && searchHits.length === 0
        ? suggestTypoMatches(searchQuery)
        : [],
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

    const hdrBg = palette.isDark ? '#1A1E27' : '#EFECE5';
    const hdrBorder = palette.isDark ? 'rgba(238,236,231,0.14)' : 'rgba(28,32,41,0.12)';

    if (mapLayout === 'semester') {
      SEM_STAGE_META.forEach((stage, colIdx) => {
        nodes.push({
          id: `hdr-sem-${stage.sem}`,
          type: 'default',
          draggable: false,
          selectable: false,
          position: { x: colIdx * 244, y: 0 },
          data: { label: `${stage.label} · ${stage.sub}` },
          style: {
            width: 216,
            background: hdrBg,
            color: palette.textMuted,
            border: `1px solid ${hdrBorder}`,
            borderRadius: 6,
            fontSize: 11,
            fontWeight: 500,
            textAlign: 'left',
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
          position: { x: colIdx * 264, y: 0 },
          data: { label: dom },
          style: {
            width: 232,
            background: hdrBg,
            color: palette.textMuted,
            border: `1px solid ${hdrBorder}`,
            borderRadius: 6,
            fontSize: 11,
            fontWeight: 500,
            textAlign: 'left',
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

    const colStepX = mapLayout === 'semester' ? 244 : 264;
    const cardWidth = mapLayout === 'semester' ? 216 : 232;

    for (const [colIdx, list] of columnBuckets.entries()) {
      list.sort((a, b) => a.sem - b.sem);
      list.forEach((c, rowIdx) => {
        const isSel = c.id === selectedId;
        const isRoot = roots.has(c.id);
        const isPower = powers.has(c.id);
        const isDim = !isSel && !isRoot && !isPower;
        const mastery = progress[c.id];

        let bg = palette.isDark ? '#1A1E27' : '#FDFCFA';
        let border = palette.isDark ? 'rgba(238,236,231,0.16)' : 'rgba(28,32,41,0.16)';
        if (isSel) {
          bg = palette.isDark ? '#1E2C3B' : '#EBF2F7';
          border = palette.primary;
        } else if (isRoot) {
          bg = palette.isDark ? '#2E221D' : '#F7EEEA';
          border = palette.accent;
        } else if (isPower) {
          bg = palette.isDark ? '#1B2D28' : '#EBF4F0';
          border = palette.secondary;
        }

        nodes.push({
          id: c.id,
          position: { x: colIdx * colStepX, y: 64 + rowIdx * 96 },
          data: {
            label: (
              <div className="text-left leading-snug">
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono opacity-75">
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
                <div className="text-xs font-medium mt-0.5 line-clamp-2">{c.title}</div>
              </div>
            ),
          },
          style: {
            width: cardWidth,
            background: bg,
            color: palette.text,
            border: `${isSel ? 2 : 1}px solid ${border}`,
            borderRadius: 8,
            padding: '8px 12px',
            opacity: isDim ? 0.24 : 1,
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
          ? palette.accent
          : isPowerEdge
            ? palette.secondary
            : palette.gridMajor;
        edges.push({
          id: `${pid}->${c.id}`,
          source: pid,
          target: c.id,
          animated: false,
          markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
          style: {
            stroke,
            strokeWidth: isRootEdge || isPowerEdge ? 2 : 1,
            opacity: isRootEdge || isPowerEdge ? 0.92 : 0.28,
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

  const yearObj = YEAR_OPTIONS.find((y) => y.year === prefYear) ?? YEAR_OPTIONS[2];

  return (
    <section className="view-fade space-y-8 pb-12">
      {/* Editorial Header + View Controls */}
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono text-[var(--text-secondary)]">
              Curated sequence · {yearObj.label} ({yearObj.sems})
            </div>
            <h1 className="text-3xl sm:text-4xl font-medium text-[var(--text-primary)] leading-tight">
              Sem 1–7 Math → ML Learning Map
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Explore all {CONCEPTS.length} connected concepts across Sem 1–7, trace math roots and
              downstream ML uses, or search any outside-syllabus math topic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)] text-xs font-medium"
              role="group"
              aria-label="Map view mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('pathway')}
                className={`px-3 py-1.5 rounded-[6px] transition-colors duration-150 ${
                  viewMode === 'pathway'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Guided Pathway
              </button>
              <button
                type="button"
                onClick={() => setViewMode('full_map')}
                className={`px-3 py-1.5 rounded-[6px] transition-colors duration-150 ${
                  viewMode === 'full_map'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Full Graph
              </button>
              <button
                type="button"
                onClick={() => setViewMode('outline')}
                className={`px-3 py-1.5 rounded-[6px] transition-colors duration-150 ${
                  viewMode === 'outline'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Accessible Outline
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPreferencesOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
            >
              <SlidersHorizontal className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Stage &amp; Goal</span>
            </button>
          </div>
        </div>

        {/* Search Input + Outside-Syllabus Bridge Trigger */}
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any Sem 1–7 concept (e.g., Backpropagation, SVD, Shapley, Bellman) or enter an outside-syllabus math topic…"
              aria-label="Search concepts or outside-syllabus math topics"
              className="w-full h-11 pl-10 pr-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] transition-colors duration-150"
            />
          </div>

          {searchQuery.trim().length > 0 && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-3">
              {searchHits.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {searchHits.map((c) => (
                    <Link
                      key={c.id}
                      href={`/concept/${c.id}`}
                      className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] transition-colors duration-150"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-primary)]">
                        <span>{c.title}</span>
                        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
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
                <div className="space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
                    <div>
                      <strong className="font-medium text-[var(--text-primary)]">
                        &ldquo;{searchQuery.trim()}&rdquo; is outside the 28-concept core syllabus.
                      </strong>
                      <p className="text-[var(--text-secondary)] mt-1">
                        Create a Math → ML Bridge Card with its KaTeX equation, NumPy example, and
                        connected Sem 1–7 topics.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openOutsideTopicRequest(searchQuery.trim())}
                        className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-[var(--text-primary)] font-medium transition-colors duration-150"
                      >
                        <span>Quick Bridge Card</span>
                      </button>
                      <Link
                        href={`/topic/${slugifyTopic(searchQuery.trim()) || 'topic'}`}
                        className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] font-medium transition-colors duration-150"
                      >
                        <span>Open Dynamic Workspace</span>
                        <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                      </Link>
                    </div>
                  </div>

                  {typoHits.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[var(--text-secondary)] font-medium">Did you mean:</span>
                      {typoHits.map((t) => (
                        <Link
                          key={t.id}
                          href={`/concept/${t.id}`}
                          className="px-2.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] font-medium text-[var(--text-primary)]"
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
      </div>

      {/* Today's 3-Minute Adaptive Check */}
      <DailyCheckCard />

      {/* Quiet Resume Bar */}
      {lastConcept && (
        <div className="rounded-xl border border-[var(--border-hairline)] border-l-[3px] border-l-[var(--accent)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              Resume last concept
            </span>
            <span className="mx-2 text-[var(--border-strong)]">·</span>
            <span className="font-medium text-[var(--text-primary)]">
              Sem {lastConcept.sem} · {lastConcept.title}
            </span>
          </div>
          <Link
            href={`/concept/${lastConcept.id}`}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
          >
            <span>Continue studying</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </Link>
        </div>
      )}

      {/* VIEW 1: GUIDED PATHWAY + ALL 28 SEM 1–7 CONCEPTS */}
      {viewMode === 'pathway' && (
        <div className="space-y-12">
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-2xl font-medium text-[var(--text-primary)]">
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
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--accent)] p-4 transition-colors duration-150 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span
                      className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${badgeCls}`}
                    >
                      {reason}
                    </span>
                    <div className="font-display text-lg font-medium text-[var(--text-primary)] leading-snug">
                      {c.title}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                      {c.summary}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]">
                    <KaTeXFormula latex={c.mlLatex} displayMode={false} />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Complete Sem 1–7 Editorial Grid */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-medium text-[var(--text-primary)]">
                Complete Sem 1–7 Curriculum ({CONCEPTS.length} Concepts)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="hidden md:flex items-center gap-1" role="group" aria-label="Filter by Math Pillar">
                  {DOMAIN_OPTIONS.map((dom) => {
                    const active = domainFilter === dom;
                    return (
                      <button
                        key={dom}
                        type="button"
                        onClick={() => setDomainFilter(dom)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                          active
                            ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                            : 'bg-[var(--surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {dom === 'ALL' ? 'All Pillars' : dom}
                      </button>
                    );
                  })}
                </div>
                <select
                  aria-label="Filter by Math Pillar"
                  value={domainFilter}
                  onChange={(e) => setDomainFilter(e.target.value)}
                  className="md:hidden h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)]"
                >
                  {DOMAIN_OPTIONS.map((dom) => (
                    <option key={dom} value={dom}>
                      {dom === 'ALL' ? 'All 5 Math Pillars' : dom}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CONCEPTS.filter((c) => domainFilter === 'ALL' || c.domain === domainFilter)
                .sort((a, b) => a.sem - b.sem)
                .map((c) => {
                  const st = progress[c.id];
                  return (
                    <Link
                      key={c.id}
                      href={`/concept/${c.id}`}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--accent)] p-4 transition-colors duration-150 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                          <span>
                            Sem {c.sem} · {c.domain}
                          </span>
                          {st && (
                            <span
                              className={`px-1.5 py-0.5 rounded border font-medium ${
                                st === 'solid'
                                  ? 'bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage-border)]'
                                  : st === 'getting_clear'
                                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                                    : 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]'
                              }`}
                            >
                              {st === 'solid' ? 'Solid' : st === 'getting_clear' ? 'Clear' : 'Refresh'}
                            </span>
                          )}
                        </div>
                        <div className="font-display text-lg font-medium text-[var(--text-primary)] leading-snug">
                          {c.title}
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                          {c.summary}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]">
                        <KaTeXFormula latex={c.mlLatex} displayMode={false} />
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
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="inline-flex rounded-lg bg-[var(--surface)] p-1 border border-[var(--border-hairline)] font-medium"
                  role="group"
                  aria-label="Graph layout grouping"
                >
                  <button
                    type="button"
                    onClick={() => setMapLayout('semester')}
                    className={`px-3 py-1 rounded-[6px] transition-colors duration-150 ${
                      mapLayout === 'semester'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    By Sem 1–7
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapLayout('pillar')}
                    className={`px-3 py-1 rounded-[6px] transition-colors duration-150 ${
                      mapLayout === 'pillar'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    By Math Pillar
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isolatePath}
                    onChange={(e) => setIsolatePath(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Isolate lineage</span>
                </label>
              </div>

              <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--terra)]" />
                  Upstream math roots
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--accent)]" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--sage)]" />
                  Downstream ML uses
                </span>
              </div>
            </div>

            <div className="h-[560px] w-full bg-[var(--canvas)]">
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
                      ? palette.primary
                      : roots.has(n.id)
                        ? palette.accent
                        : powers.has(n.id)
                          ? palette.secondary
                          : palette.neutralFill
                  }
                />
              </ReactFlow>
            </div>
          </div>

          {/* Selected Node Inspector */}
          <aside className="lg:col-span-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="font-mono text-xs text-[var(--text-secondary)]">
                  {selectedConcept.track}
                </div>
                <h2 className="text-xl font-medium text-[var(--text-primary)] leading-snug">
                  {selectedConcept.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-1">
                  {selectedConcept.summary}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
                <KaTeXFormula latex={selectedConcept.mlLatex} displayMode={false} />
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-medium text-[var(--terra)]">
                  Direct math roots ({selectedConcept.prereqs.length})
                </div>
                {selectedConcept.prereqs.length === 0 ? (
                  <div className="text-[var(--text-secondary)]">Foundational root topic</div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedConcept.prereqs.map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setSelectedId(pid)}
                        className="px-2 py-1 rounded bg-[var(--terra-soft)] border border-[var(--terra-border)] text-[11px] font-medium text-[var(--terra)] transition-colors duration-150"
                      >
                        {CONCEPT_MAP[pid]?.title ?? pid}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-medium text-[var(--sage)]">
                  Downstream ML uses ({(POWERS_MAP[selectedConcept.id] ?? []).length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {(POWERS_MAP[selectedConcept.id] ?? []).map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setSelectedId(cid)}
                      className="px-2 py-1 rounded bg-[var(--sage-soft)] border border-[var(--sage-border)] text-[11px] font-medium text-[var(--sage)] transition-colors duration-150"
                    >
                      {CONCEPT_MAP[cid]?.title ?? cid}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Link
              href={`/concept/${selectedConcept.id}`}
              className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-medium flex items-center justify-center transition-colors duration-150"
            >
              Open concept studio →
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
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-xl font-medium text-[var(--text-primary)]">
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
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <Link
                          href={`/concept/${c.id}`}
                          className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] hover:underline"
                        >
                          {c.title}
                        </Link>
                        <span className="mx-2 text-[var(--border-strong)]">·</span>
                        <span className="text-[var(--text-secondary)]">{c.domain}</span>
                        {c.prereqs.length > 0 && (
                          <div className="text-[11px] text-[var(--text-secondary)] mt-1">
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
                        className="font-medium text-[var(--accent)] hover:underline shrink-0"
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
