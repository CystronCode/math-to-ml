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
import { ArrowRight, Search, Sparkles } from 'lucide-react';
import {
  CONCEPT_MAP,
  CONCEPTS,
  getRecursivePowers,
  getRecursiveRoots,
  POWERS_MAP,
  SEM_STAGE_META,
} from '@/data/concepts';
import { getDeepDiveForConcept } from '@/data/conceptDeepGuides';
import { inferLearnerFrontier } from '@/lib/adaptiveUnderstanding';
import { usePortal } from '@/components/PortalProvider';
import { useVizTheme } from '@/lib/useVizTheme';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { CurationBuilderPanel } from '@/components/CurationBuilderPanel';
import { DailyCheckCard } from '@/components/DailyCheckCard';
import { suggestTypoMatches } from '@/components/CommandPalette';
import { slugifyTopic } from '@/lib/slug';
import type { Concept } from '@/lib/types';

const DOMAIN_ORDER = [
  'Linear Algebra',
  'Multivariable Calculus',
  'Probability & Info Theory',
  'Optimization',
  'ML & Deep Learning',
] as const;

type ExplorerTab =
  | 'recommended'
  | 'sem-1'
  | 'sem-2'
  | 'sem-3'
  | 'sem-4'
  | 'sem-5'
  | 'sem-6'
  | 'sem-7';

export function ConceptMapView() {
  const searchParams = useSearchParams();
  const focusParam = searchParams.get('focus');
  const palette = useVizTheme();

  const {
    preferences,
    progress,
    weakQueue,
    masteryBeliefs,
    completedMissions,
    openOutsideTopicRequest,
  } = usePortal();

  const frontier = useMemo(
    () =>
      inferLearnerFrontier({
        fallbackYear: preferences.year,
        lastConceptId: preferences.lastConceptId,
        beliefs: masteryBeliefs,
        progress,
        weakQueue,
        completedMissions,
      }),
    [
      preferences.year,
      preferences.lastConceptId,
      masteryBeliefs,
      progress,
      weakQueue,
      completedMissions,
    ]
  );

  const [viewMode, setViewMode] = useState<'pathway' | 'full_map'>('pathway');
  const [activeScrollTab, setActiveScrollTab] = useState<ExplorerTab>('recommended');
  const [pillarFilter, setPillarFilter] = useState<string>('ALL');
  const [mapLayout, setMapLayout] = useState<'semester' | 'pillar'>('semester');
  const [isolatePath, setIsolatePath] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const initialSelected =
    (focusParam && CONCEPT_MAP[focusParam] ? focusParam : null) ??
    frontier.focusConcept.id;

  const [selectedId, setSelectedId] = useState<string>(initialSelected);

  const roots = useMemo(() => getRecursiveRoots(selectedId), [selectedId]);
  const powers = useMemo(() => getRecursivePowers(selectedId), [selectedId]);

  const heroConcept = frontier.focusConcept;
  const heroDeepDive = useMemo(() => getDeepDiveForConcept(heroConcept), [heroConcept]);

  // Concepts shown inside the active horizontal scroll tab (only 3–7 items at a time, NEVER a 28-card wall!)
  const activeTabConcepts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return CONCEPTS.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.domain.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q) ||
          `sem ${c.sem}`.includes(q)
      );
    }

    let pool: Concept[];
    if (activeScrollTab === 'recommended') {
      pool = frontier.adaptiveStream.map((item) => item.concept);
    } else {
      const semNum = Number(activeScrollTab.replace('sem-', ''));
      pool = CONCEPTS.filter((c) => c.sem === semNum);
    }

    if (pillarFilter !== 'ALL') {
      pool = pool.filter((c) => c.domain === pillarFilter);
    }
    return pool;
  }, [activeScrollTab, frontier.adaptiveStream, pillarFilter, searchQuery]);

  const typoHits = useMemo(
    () =>
      searchQuery.trim().length >= 3 && activeTabConcepts.length === 0
        ? suggestTypoMatches(searchQuery)
        : [],
    [searchQuery, activeTabConcepts.length]
  );

  // Build React Flow graph nodes
  const { rfNodes, rfEdges } = useMemo(() => {
    const visibleConcepts = CONCEPTS.filter(
      (c) => pillarFilter === 'ALL' || c.domain === pillarFilter
    );
    const activeLineage = new Set<string>([selectedId, ...roots, ...powers]);
    const finalConcepts = isolatePath
      ? visibleConcepts.filter((c) => activeLineage.has(c.id))
      : visibleConcepts;
    const finalIds = new Set(finalConcepts.map((c) => c.id));

    const nodes: Node[] = [];
    const columnBuckets = new Map<number, Concept[]>();

    const hdrBg = palette.isDark ? '#111827' : '#EEF2FF';
    const hdrBorder = palette.isDark ? 'rgba(148,163,184,0.18)' : 'rgba(79,70,229,0.14)';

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
            borderRadius: 10,
            fontSize: 11,
            fontWeight: 600,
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
            borderRadius: 10,
            fontSize: 11,
            fontWeight: 600,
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

        let bg = palette.isDark ? '#0F172A' : '#FFFFFF';
        let border = palette.isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.12)';
        if (isSel) {
          bg = palette.isDark ? '#1E1B4B' : '#EEF2FF';
          border = palette.primary;
        } else if (isRoot) {
          bg = palette.isDark ? '#2E1065' : '#F5F3FF';
          border = palette.accent;
        } else if (isPower) {
          bg = palette.isDark ? '#042F2E' : '#F0FDFA';
          border = palette.secondary;
        }

        nodes.push({
          id: c.id,
          position: { x: colIdx * colStepX, y: 64 + rowIdx * 96 },
          data: {
            label: (
              <div className="text-left leading-snug">
                <div className="text-[10px] font-mono opacity-75">Sem {c.sem}</div>
                <div className="text-xs font-semibold mt-0.5 line-clamp-2">{c.title}</div>
              </div>
            ),
          },
          style: {
            width: cardWidth,
            background: bg,
            color: palette.text,
            border: `${isSel ? 2 : 1}px solid ${border}`,
            borderRadius: 12,
            padding: '9px 12px',
            opacity: isDim ? 0.28 : 1,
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
            opacity: isRootEdge || isPowerEdge ? 0.94 : 0.32,
          },
        });
      }
    }

    return { rfNodes: nodes, rfEdges: edges };
  }, [pillarFilter, isolatePath, mapLayout, palette, powers, roots, selectedId]);

  const selectedConcept = CONCEPT_MAP[selectedId] ?? CONCEPTS[0];

  const scrollTabs: Array<{ id: ExplorerTab; label: string; sub?: string }> = [
    { id: 'recommended', label: 'For You', sub: `${frontier.adaptiveStream.length}` },
    ...SEM_STAGE_META.map((s) => ({
      id: `sem-${s.sem}` as ExplorerTab,
      label: s.label,
      sub: s.sub,
    })),
  ];

  return (
    <section className="view-fade space-y-6 pb-12">
      {/* Compact Header — Zero Unnecessary Blurb Paragraphs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
            Sem 1–7 Math → ML Learning Map
          </h1>
          <span className="hidden sm:inline-block font-mono text-xs text-[var(--text-faint)]">
            {CONCEPTS.length} connected concepts
          </span>
        </div>

        <div
          className="inline-flex rounded-xl glass-pill p-1 text-xs font-medium"
          role="group"
          aria-label="Map view mode"
        >
          <button
            type="button"
            onClick={() => setViewMode('pathway')}
            className={`px-3.5 py-1.5 rounded-lg transition-all duration-150 ${
              viewMode === 'pathway'
                ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            Focus Studio
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full_map')}
            className={`px-3.5 py-1.5 rounded-lg transition-all duration-150 ${
              viewMode === 'full_map'
                ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            Dependency Graph
          </button>
        </div>
      </div>

      {viewMode === 'pathway' && (
        <>
          {/* HERO SPOTLIGHT: Immediate Visceral Math → ML Connection (Personalised Automatically!) */}
          <div className="rounded-2xl glass-panel p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] font-mono text-[var(--accent)]">
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>
                    {frontier.focusReason} · Sem {heroConcept.sem} {heroConcept.domain}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] leading-snug">
                  {heroConcept.title}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {heroDeepDive.ahaBridge}
                </p>
              </div>

              <Link
                href={`/concept/${heroConcept.id}`}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl tactile-cta text-xs sm:text-sm font-medium shrink-0 self-start"
              >
                <span>Enter Interactive Lab</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </Link>
            </div>

            {/* Side-by-Side Pure Math ↔ Inside ML Equation Bridge */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="px-4 py-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-1 overflow-x-auto">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--terra)]">
                  Pure Math Foundation
                </div>
                <KaTeXFormula latex={heroConcept.mathLatex} displayMode={false} />
              </div>
              <div className="px-4 py-3 rounded-xl bg-[var(--accent-soft)]/45 border border-[var(--accent-border)] space-y-1 overflow-x-auto">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent)]">
                  Inside Machine Learning
                </div>
                <KaTeXFormula latex={heroConcept.mlLatex} displayMode={false} />
              </div>
            </div>
          </div>

          {/* Goal Curator + Adaptive 3-Minute Check Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7">
              <CurationBuilderPanel />
            </div>
            <div className="lg:col-span-5">
              <DailyCheckCard />
            </div>
          </div>

          {/* SCROLLABLE CURRICULUM TABS & HORIZONTAL CARD DECK (Never dumps 28 cards at once) */}
          <div className="rounded-2xl glass-panel p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Scrollable Semester / Adaptive Tabs */}
              <div
                role="tablist"
                aria-label="Curriculum stages"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
              >
                {scrollTabs.map((tab) => {
                  const active = !searchQuery.trim() && activeScrollTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => {
                        setSearchQuery('');
                        setActiveScrollTab(tab.id);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all duration-150 shrink-0 flex items-center gap-1.5 ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-xs'
                          : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.sub && (
                        <span
                          className={`text-[10px] font-mono ${
                            active ? 'opacity-85' : 'text-[var(--text-faint)]'
                          }`}
                        >
                          · {tab.sub}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Compact Inline Filter */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[var(--text-faint)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Find or type any topic…"
                    aria-label="Find concept or enter outside-syllabus topic"
                    className="h-9 w-48 sm:w-56 pl-8 pr-3 rounded-xl glass-pill text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
                  />
                </div>
              </div>
            </div>

            {/* Secondary Scrollable Math Pillar Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['ALL', ...DOMAIN_ORDER] as const).map((dom) => {
                const active = pillarFilter === dom;
                return (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => setPillarFilter(dom)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors shrink-0 ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    {dom === 'ALL' ? 'All Pillars' : dom}
                  </button>
                );
              })}
            </div>

            {/* Horizontal Scrollable Concept Deck */}
            {activeTabConcepts.length > 0 ? (
              <div className="flex items-stretch gap-3.5 overflow-x-auto scroll-strip pb-2 pt-1">
                {activeTabConcepts.map((c) => {
                  const deep = getDeepDiveForConcept(c);
                  return (
                    <Link
                      key={c.id}
                      href={`/concept/${c.id}`}
                      className="group w-[290px] sm:w-[320px] shrink-0 rounded-2xl glass-panel-interactive p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-secondary)]">
                          <span>
                            Sem {c.sem} · {c.domain}
                          </span>
                          <ArrowRight
                            className="w-3.5 h-3.5 text-[var(--text-faint)] group-hover:text-[var(--accent)] group-hover:translate-x-0.5 transition-all"
                            strokeWidth={1.75}
                          />
                        </div>

                        <div className="font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors leading-snug">
                          {c.title}
                        </div>

                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                          {deep.ahaBridge}
                        </p>
                      </div>

                      <div className="px-3 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] overflow-x-auto">
                        <KaTeXFormula latex={c.mlLatex} displayMode={false} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : searchQuery.trim().length > 0 ? (
              <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <strong className="font-semibold text-[var(--text-primary)]">
                    &ldquo;{searchQuery.trim()}&rdquo; — generate a live Math → ML workspace
                  </strong>
                  {typoHits.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="text-[var(--text-secondary)]">Closest syllabus match:</span>
                      {typoHits.map((t) => (
                        <Link
                          key={t.id}
                          href={`/concept/${t.id}`}
                          className="px-2 py-0.5 rounded-md glass-pill text-[var(--accent)] font-medium"
                        >
                          {t.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openOutsideTopicRequest(searchQuery.trim())}
                    className="h-9 px-3 rounded-xl glass-pill text-[var(--text-primary)] font-medium"
                  >
                    Bridge Card
                  </button>
                  <Link
                    href={`/topic/${slugifyTopic(searchQuery.trim()) || 'topic'}`}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl tactile-cta font-medium"
                  >
                    <span>Open Dynamic Lab</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)] py-4">
                No concepts in this stage match the selected pillar filter.
              </p>
            )}
          </div>
        </>
      )}

      {/* VIEW 2: FULL INTERACTIVE DEPENDENCY GRAPH */}
      {viewMode === 'full_map' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-9 rounded-2xl glass-panel overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="inline-flex rounded-xl glass-pill p-1 font-medium"
                  role="group"
                  aria-label="Graph layout grouping"
                >
                  <button
                    type="button"
                    onClick={() => setMapLayout('semester')}
                    className={`px-3 py-1 rounded-lg transition-colors duration-150 ${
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
                    className={`px-3 py-1 rounded-lg transition-colors duration-150 ${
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
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--terra)]" />
                  Math roots
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--sage)]" />
                  Downstream ML
                </span>
              </div>
            </div>

            <div className="h-[400px] sm:h-[560px] w-full bg-[var(--canvas)]/60">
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

          <aside className="lg:col-span-3 rounded-2xl glass-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="font-mono text-xs text-[var(--accent)]">
                  {selectedConcept.track}
                </div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)] leading-snug">
                  {selectedConcept.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-1">
                  {getDeepDiveForConcept(selectedConcept).ahaBridge}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] overflow-x-auto">
                <KaTeXFormula latex={selectedConcept.mlLatex} displayMode={false} />
              </div>

              {selectedConcept.prereqs.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <div className="font-medium text-[var(--terra)]">Math roots</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedConcept.prereqs.map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setSelectedId(pid)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--terra-soft)] border border-[var(--terra-border)] text-[11px] font-medium text-[var(--terra)]"
                      >
                        {CONCEPT_MAP[pid]?.title ?? pid}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(POWERS_MAP[selectedConcept.id] ?? []).length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <div className="font-medium text-[var(--sage)]">Powers in ML</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(POWERS_MAP[selectedConcept.id] ?? []).map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setSelectedId(cid)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--sage-soft)] border border-[var(--sage-border)] text-[11px] font-medium text-[var(--sage)]"
                      >
                        {CONCEPT_MAP[cid]?.title ?? cid}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href={`/concept/${selectedConcept.id}`}
              className="w-full h-10 rounded-xl tactile-cta text-xs font-medium flex items-center justify-center"
            >
              Enter Interactive Lab →
            </Link>
          </aside>
        </div>
      )}
    </section>
  );
}
