'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { ArrowRight, LayoutGrid, List, Lock, Search, Sparkles } from 'lucide-react';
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
import { buildIsolatedFlowchartLayout } from '@/lib/flowchartLayout';
import { getConceptLockState, getHighestUnlockedSemester } from '@/lib/semesterLock';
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
  | 'all'
  | 'sem-1'
  | 'sem-2'
  | 'sem-3'
  | 'sem-4'
  | 'sem-5'
  | 'sem-6'
  | 'sem-7';

export function ConceptMapView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusParam = searchParams.get('focus');
  const viewParam = searchParams.get('view');
  const pathParam = searchParams.get('path');
  const palette = useVizTheme();

  const {
    user,
    preferences,
    progress,
    weakQueue,
    masteryBeliefs,
    completedMissions,
    curatedTrack,
    openOutsideTopicRequest,
    showToast,
  } = usePortal();
  const isAdmin = user?.role === 'admin';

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

  const viewMode: 'pathway' | 'full_map' = viewParam === 'graph' ? 'full_map' : 'pathway';
  const studyPathOpen = viewMode === 'pathway' && pathParam === 'open';
  const [deckLayout, setDeckLayout] = useState<'grid' | 'row'>('grid');
  const [activeScrollTab, setActiveScrollTab] = useState<ExplorerTab>('recommended');
  const [pillarFilter, setPillarFilter] = useState<string>('ALL');
  const [mapLayout, setMapLayout] = useState<'semester' | 'pillar' | 'flowchart'>('semester');
  const [isolatePath, setIsolatePath] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [checkExpanded, setCheckExpanded] = useState(false);

  const setViewMode = (next: 'pathway' | 'full_map') => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'full_map') {
      params.set('view', 'graph');
      params.delete('path');
    } else {
      params.delete('view');
    }
    const qs = params.toString();
    router.replace(qs ? `/map?${qs}` : '/map', { scroll: false });
  };

  const setStudyPathOpen = (next: boolean) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('view');
    if (next) params.set('path', 'open');
    else params.delete('path');
    const qs = params.toString();
    router.replace(qs ? `/map?${qs}` : '/map', { scroll: false });
  };

  const initialSelected =
    (focusParam && CONCEPT_MAP[focusParam] ? focusParam : null) ??
    frontier.focusConcept.id;

  const [selectedId, setSelectedId] = useState<string>(initialSelected);

  const roots = useMemo(() => getRecursiveRoots(selectedId), [selectedId]);
  const powers = useMemo(() => getRecursivePowers(selectedId), [selectedId]);

  const highestUnlockedSem = useMemo(
    () =>
      getHighestUnlockedSemester(CONCEPTS, progress, {
        isAdmin,
        stageYear: preferences.year,
      }),
    [progress, isAdmin, preferences.year]
  );

  const heroConcept = useMemo(() => {
    const frontierLock = getConceptLockState(frontier.focusConcept, CONCEPTS, progress, {
      isAdmin,
      stageYear: preferences.year,
    });
    if (!frontierLock.locked) return frontier.focusConcept;
    return (
      CONCEPTS.find(
        (c) => c.sem <= highestUnlockedSem && progress[c.id] !== 'solid'
      ) ?? CONCEPTS[0]
    );
  }, [frontier.focusConcept, progress, isAdmin, preferences.year, highestUnlockedSem]);
  const heroDeepDive = useMemo(() => getDeepDiveForConcept(heroConcept), [heroConcept]);

  const solidCount = useMemo(
    () => CONCEPTS.filter((c) => progress[c.id] === 'solid').length,
    [progress]
  );

  const getStatusMeta = (cid: string) => {
    const flagged = weakQueue.some((w) => w.rootId === cid);
    if (flagged) return { label: 'Flagged', dot: 'bg-[var(--amber)]', text: 'text-[var(--amber)]' };
    const st = progress[cid];
    if (st === 'solid') return { label: 'Mastered', dot: 'bg-[var(--sage)]', text: 'text-[var(--sage)]' };
    if (st === 'refresh' || st === 'getting_clear')
      return { label: 'Review', dot: 'bg-[var(--amber)]', text: 'text-[var(--amber)]' };
    return null;
  };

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
      // Deduplicate hero spotlight and show unlocked concepts first
      pool = frontier.adaptiveStream
        .map((item) => item.concept)
        .filter((c) => c.id !== heroConcept.id);
      pool.sort((a, b) => {
        const aLocked = getConceptLockState(a, CONCEPTS, progress, {
          isAdmin,
          stageYear: preferences.year,
        }).locked
          ? 1
          : 0;
        const bLocked = getConceptLockState(b, CONCEPTS, progress, {
          isAdmin,
          stageYear: preferences.year,
        }).locked
          ? 1
          : 0;
        if (aLocked !== bLocked) return aLocked - bLocked;
        return a.sem - b.sem;
      });
    } else if (activeScrollTab === 'all') {
      pool = CONCEPTS;
    } else {
      const semNum = Number(activeScrollTab.replace('sem-', ''));
      pool = CONCEPTS.filter((c) => c.sem === semNum);
    }

    if (pillarFilter !== 'ALL') {
      pool = pool.filter((c) => c.domain === pillarFilter);
    }
    return pool;
  }, [activeScrollTab, frontier.adaptiveStream, heroConcept.id, isAdmin, pillarFilter, preferences.year, progress, searchQuery]);

  const typoHits = useMemo(
    () =>
      searchQuery.trim().length >= 3 && activeTabConcepts.length === 0
        ? suggestTypoMatches(searchQuery)
        : [],
    [searchQuery, activeTabConcepts.length]
  );

  // Build React Flow graph nodes & smooth curved Bézier edges (supports Sem / Pillar / Isolated Flowchart)
  const { rfNodes, rfEdges } = useMemo(() => {
    const activeLineage = new Set<string>([selectedId, ...roots, ...powers]);
    const useFlowchart = mapLayout === 'flowchart';

    if (useFlowchart) {
      const layout = buildIsolatedFlowchartLayout(selectedId, roots, powers, CONCEPT_MAP);
      const flowIds = new Set(layout.map((n) => n.id));
      const nodes: Node[] = layout.map((pos) => {
        const c = CONCEPT_MAP[pos.id];
        const st = progress[c.id];
        const isSel = pos.role === 'selected';
        const isRoot = pos.role === 'root';
        const badgeColor =
          st === 'solid'
            ? palette.secondary
            : st === 'refresh' || st === 'getting_clear'
              ? '#D97706'
              : null;

        let bg = palette.isDark ? '#0F172A' : '#FFFFFF';
        let border = palette.isDark ? 'rgba(226,232,240,0.14)' : 'rgba(15,23,42,0.10)';
        let shadow = '0 6px 20px -10px rgba(15,23,42,0.12)';
        if (isSel) {
          bg = palette.isDark ? '#1E1B4B' : '#EEF2FF';
          border = palette.primary;
          shadow = `0 0 0 3px ${palette.isDark ? 'rgba(129,140,248,0.22)' : 'rgba(79,70,229,0.18)'}, 0 12px 28px -10px rgba(79,70,229,0.28)`;
        } else if (isRoot) {
          bg = palette.isDark ? '#2E1065' : '#F5F3FF';
          border = palette.accent;
        } else {
          bg = palette.isDark ? '#042F2E' : '#F0FDFA';
          border = palette.secondary;
        }

        return {
          id: c.id,
          position: { x: pos.x, y: pos.y },
          sourcePosition: 'right' as unknown as Node['sourcePosition'],
          targetPosition: 'left' as unknown as Node['targetPosition'],
          data: {
            label: (
              <div className="text-left space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="opacity-75 truncate">
                    Sem {c.sem} · {isSel ? 'Focus' : isRoot ? 'Root' : 'ML'}
                  </span>
                  {badgeColor && (
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 999,
                        backgroundColor: badgeColor,
                        display: 'inline-block',
                      }}
                    />
                  )}
                </div>
                <div className="text-[13px] font-semibold leading-snug line-clamp-2">
                  {c.title}
                </div>
                <div
                  className="px-2 py-1 rounded-md text-[10px] overflow-hidden"
                  style={{
                    background: palette.isDark
                      ? 'rgba(15,23,42,0.55)'
                      : 'rgba(255,255,255,0.72)',
                    border: `1px solid ${palette.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'}`,
                  }}
                >
                  <KaTeXFormula latex={c.mlLatex} displayMode={false} />
                </div>
              </div>
            ),
          },
          style: {
            width: 248,
            background: bg,
            color: palette.text,
            border: `${isSel ? 2 : 1.5}px solid ${border}`,
            borderRadius: 14,
            padding: '11px 13px',
            cursor: 'pointer',
            boxShadow: shadow,
          },
        };
      });

      const edges: Edge[] = [];
      for (const id of flowIds) {
        const c = CONCEPT_MAP[id];
        if (!c) continue;
        for (const pid of c.prereqs) {
          if (!flowIds.has(pid)) continue;
          const isRootEdge = (c.id === selectedId || roots.has(c.id)) && roots.has(pid);
          const stroke = isRootEdge ? palette.accent : palette.secondary;
          edges.push({
            id: `${pid}->${c.id}`,
            type: 'default', // Smooth cubic Bézier curve
            source: pid,
            target: c.id,
            animated: c.id === selectedId || pid === selectedId,
            markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 18, height: 18 },
            style: {
              stroke,
              strokeWidth: c.id === selectedId || pid === selectedId ? 2.4 : 1.8,
              opacity: 0.92,
            },
          });
        }
      }
      return { rfNodes: nodes, rfEdges: edges };
    }

    const visibleConcepts = CONCEPTS.filter(
      (c) => pillarFilter === 'ALL' || c.domain === pillarFilter
    );
    const finalConcepts = isolatePath
      ? visibleConcepts.filter((c) => activeLineage.has(c.id))
      : visibleConcepts;
    const finalIds = new Set(finalConcepts.map((c) => c.id));

    const nodes: Node[] = [];
    const columnBuckets = new Map<number, Concept[]>();

    const hdrBg = palette.isDark ? '#1A2234' : '#F1F5F9';
    const hdrBorder = palette.isDark ? 'rgba(226,232,240,0.12)' : 'rgba(15,23,42,0.08)';

    if (mapLayout === 'semester') {
      SEM_STAGE_META.forEach((stage, colIdx) => {
        nodes.push({
          id: `hdr-sem-${stage.sem}`,
          type: 'default',
          draggable: false,
          selectable: false,
          position: { x: colIdx * 276, y: 0 },
          data: { label: `${stage.label} · ${stage.sub}` },
          style: {
            width: 228,
            background: hdrBg,
            color: palette.textMuted,
            border: `1px solid ${hdrBorder}`,
            borderRadius: 8,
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
          position: { x: colIdx * 292, y: 0 },
          data: { label: dom },
          style: {
            width: 244,
            background: hdrBg,
            color: palette.textMuted,
            border: `1px solid ${hdrBorder}`,
            borderRadius: 8,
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

    const colStepX = mapLayout === 'semester' ? 276 : 292;
    const cardWidth = mapLayout === 'semester' ? 228 : 244;

    for (const [colIdx, list] of columnBuckets.entries()) {
      list.sort((a, b) => a.sem - b.sem);
      list.forEach((c, rowIdx) => {
        const isSel = c.id === selectedId;
        const isRoot = roots.has(c.id);
        const isPower = powers.has(c.id);
        const isDim = !isSel && !isRoot && !isPower;
        const st = progress[c.id];
        const statusColor =
          st === 'solid'
            ? palette.secondary
            : st === 'refresh' || st === 'getting_clear'
              ? '#D97706'
              : null;

        let bg = palette.isDark ? '#111827' : '#FFFFFF';
        let border = palette.isDark ? 'rgba(226,232,240,0.12)' : 'rgba(15,23,42,0.10)';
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
          position: { x: colIdx * colStepX, y: 64 + rowIdx * 102 },
          data: {
            label: (
              <div className="text-left leading-snug">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-80">
                  <span>Sem {c.sem}</span>
                  {statusColor && (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 999,
                        backgroundColor: statusColor,
                        display: 'inline-block',
                      }}
                    />
                  )}
                </div>
                <div className="text-[13px] font-medium mt-0.5 line-clamp-2">{c.title}</div>
              </div>
            ),
          },
          style: {
            width: cardWidth,
            background: bg,
            color: palette.text,
            border: `${isSel ? 2 : 1}px solid ${border}`,
            borderRadius: 10,
            padding: '9px 12px',
            opacity: isDim ? 0.45 : 1,
            cursor: 'pointer',
            boxShadow: isSel ? '0 2px 10px rgba(79,70,229,0.18)' : '0 1px 2px rgba(15,23,42,0.04)',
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
          type: 'default', // Smooth curved cubic Bézier edge
          source: pid,
          target: c.id,
          animated: false,
          markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
          style: {
            stroke,
            strokeWidth: isRootEdge || isPowerEdge ? 2 : 1.15,
            opacity: isRootEdge || isPowerEdge ? 0.94 : 0.28,
          },
        });
      }
    }

    return { rfNodes: nodes, rfEdges: edges };
  }, [pillarFilter, isolatePath, mapLayout, palette, powers, progress, roots, selectedId]);

  const selectedConcept = CONCEPT_MAP[selectedId] ?? CONCEPTS[0];

  const visibleForYouCount = useMemo(
    () => frontier.adaptiveStream.filter((item) => item.concept.id !== heroConcept.id).length,
    [frontier.adaptiveStream, heroConcept.id]
  );

  const trackDone = curatedTrack?.steps.filter((s) => s.completed).length ?? 0;
  const trackTotal = curatedTrack?.steps.length ?? 0;

  const scrollTabs: Array<{ id: ExplorerTab; label: string; count?: number }> = [
    { id: 'recommended', label: 'For You', count: visibleForYouCount },
    { id: 'all', label: 'All', count: CONCEPTS.length },
    ...SEM_STAGE_META.map((s) => ({
      id: `sem-${s.sem}` as ExplorerTab,
      label: s.label,
    })),
  ];

  return (
    <section className="view-fade space-y-5 pb-10">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            Sem 1–7 Math → ML Curriculum
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {CONCEPTS.length} connected concepts · {solidCount} mastered
          </p>
        </div>

        <div className="flex items-center gap-2">
          {viewMode === 'pathway' && (
            <button
              type="button"
              aria-expanded={studyPathOpen}
              onClick={() => setStudyPathOpen(!studyPathOpen)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                studyPathOpen
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
              <span>Path</span>
              {trackTotal > 0 && (
                <span className="font-mono text-[10px] opacity-80">
                  {trackDone}/{trackTotal}
                </span>
              )}
            </button>
          )}

          <div
            className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0.5 text-xs font-medium"
            role="group"
            aria-label="Map view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('pathway')}
              className={`px-3 py-1 rounded-md transition-colors duration-150 ${
                viewMode === 'pathway'
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-2xs border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              Focus
            </button>
            <button
              type="button"
              aria-label="Dependency Graph"
              onClick={() => setViewMode('full_map')}
              className={`px-3 py-1 rounded-md transition-colors duration-150 ${
                viewMode === 'full_map'
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-2xs border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              Graph
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'pathway' && (
        <>
          {/* Continue / Recommended Spotlight */}
          <div className="rounded-xl glass-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent)]">
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>
                    {frontier.focusReason} · Sem {heroConcept.sem} · {heroConcept.domain}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] leading-snug">
                  {heroConcept.title}
                </h2>
                <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {heroDeepDive.ahaBridge}
                </p>
              </div>

              <Link
                href={`/concept/${heroConcept.id}`}
                className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg tactile-cta text-xs font-medium shrink-0 self-start md:self-center"
              >
                <span>Open Lab</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="px-3.5 py-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-0.5 overflow-x-auto">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--terra)]">
                  Pure Math Foundation
                </div>
                <KaTeXFormula latex={heroConcept.mathLatex} displayMode={false} />
              </div>
              <div className="px-3.5 py-2.5 rounded-lg bg-[var(--accent-soft)]/60 border border-[var(--accent-border)] space-y-0.5 overflow-x-auto">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent)]">
                  Inside Machine Learning
                </div>
                <KaTeXFormula latex={heroConcept.mlLatex} displayMode={false} />
              </div>
            </div>
          </div>

          {/* Slim Spaced Recall Strip (never stretches into a blank box!) */}
          <DailyCheckCard
            expanded={checkExpanded}
            onExpandedChange={setCheckExpanded}
          />

          {/* Collapsible Study Path Builder (wrapping chips, zero clipping) */}
          {studyPathOpen && (
            <CurationBuilderPanel onClose={() => setStudyPathOpen(false)} />
          )}

          {/* Unified Curriculum Explorer */}
          <div className="rounded-xl glass-panel p-5 space-y-4">
            {/* Single Clean Control Bar */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Curriculum stages"
                className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
              >
                {scrollTabs.map((tab) => {
                  const active = !searchQuery.trim() && activeScrollTab === tab.id;
                  const semMatch = tab.id.startsWith('sem-') ? Number(tab.id.slice(4)) : null;
                  const isTabLocked = semMatch !== null && semMatch > highestUnlockedSem;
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
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 shrink-0 flex items-center gap-1 ${
                        active
                          ? 'bg-[var(--text-primary)] text-[var(--surface)]'
                          : isTabLocked
                            ? 'text-[var(--text-faint)] hover:text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {isTabLocked && <Lock className="w-3 h-3 shrink-0" strokeWidth={1.75} />}
                      <span>{tab.label}</span>
                      {tab.count !== undefined && (
                        <span className={`text-[10px] font-mono ${active ? 'opacity-75' : 'text-[var(--text-faint)]'}`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="Filter by math pillar"
                  value={pillarFilter}
                  onChange={(e) => setPillarFilter(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)]"
                >
                  <option value="ALL">All pillars</option>
                  {DOMAIN_ORDER.map((dom) => (
                    <option key={dom} value={dom}>
                      {dom}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[var(--text-faint)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter or type any topic…"
                    aria-label="Find concept or enter outside-syllabus topic"
                    className="h-8 w-44 sm:w-52 pl-8 pr-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
                  />
                </div>

                <div
                  className="hidden sm:inline-flex items-center p-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]"
                  role="group"
                  aria-label="Card layout"
                >
                  <button
                    type="button"
                    onClick={() => setDeckLayout('grid')}
                    aria-pressed={deckLayout === 'grid'}
                    aria-label="Grid view"
                    className={`p-1.5 rounded-md ${
                      deckLayout === 'grid'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-2xs'
                        : 'text-[var(--text-faint)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeckLayout('row')}
                    aria-pressed={deckLayout === 'row'}
                    aria-label="Compact row scroll view"
                    className={`p-1.5 rounded-md ${
                      deckLayout === 'row'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-2xs'
                        : 'text-[var(--text-faint)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </div>

            {/* Concept Cards — Clean Responsive Grid or Horizontal Row */}
            {activeTabConcepts.length > 0 ? (
              <div
                className={
                  deckLayout === 'grid'
                    ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'
                    : 'flex items-stretch gap-3 overflow-x-auto scroll-strip pb-2 pt-0.5'
                }
              >
                {activeTabConcepts.map((c) => {
                  const deep = getDeepDiveForConcept(c);
                  const statusMeta = getStatusMeta(c.id);
                  const lockState = getConceptLockState(c, CONCEPTS, progress, {
                    isAdmin,
                    stageYear: preferences.year,
                  });

                  if (lockState.locked) {
                    return (
                      <div
                        key={c.id}
                        role="button"
                        tabIndex={0}
                        aria-disabled="true"
                        onClick={() => showToast(lockState.reason)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            showToast(lockState.reason);
                          }
                        }}
                        className={`rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/55 opacity-75 p-4 flex flex-col justify-between gap-3.5 cursor-not-allowed select-none ${
                          deckLayout === 'row' ? 'w-[290px] sm:w-[310px] shrink-0' : ''
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-faint)]">
                            <span className="truncate">
                              Sem {c.sem} · {c.domain}
                            </span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-hairline)] text-[10px] font-sans font-medium text-[var(--text-secondary)] shrink-0">
                              <Lock className="w-3 h-3" strokeWidth={1.75} />
                              Locked
                            </span>
                          </div>

                          <div className="font-display text-[15px] font-semibold text-[var(--text-secondary)] leading-snug">
                            {c.title}
                          </div>

                          <p className="text-xs text-[var(--text-faint)] leading-relaxed line-clamp-2">
                            {deep.ahaBridge}
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <div className="px-3 py-2 rounded-lg bg-[var(--surface)]/70 border border-[var(--border-hairline)] text-xs text-[var(--text-faint)] overflow-x-auto">
                            <KaTeXFormula latex={c.mlLatex} displayMode={false} />
                          </div>
                          <div className="text-[10px] font-mono text-[var(--text-faint)] flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5 shrink-0" strokeWidth={1.75} />
                            <span className="truncate">Finish Sem {lockState.blockingSem} ({lockState.remainingCount} left)</span>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={c.id}
                      href={`/concept/${c.id}`}
                      className={`group rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]/40 p-4 flex flex-col justify-between gap-3.5 transition-colors duration-150 ${
                        deckLayout === 'row' ? 'w-[290px] sm:w-[310px] shrink-0' : ''
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-faint)]">
                          <span className="truncate">
                            Sem {c.sem} · {c.domain}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {statusMeta && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-sans font-medium ${statusMeta.text}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                                {statusMeta.label}
                              </span>
                            )}
                            <ArrowRight
                              className="w-3.5 h-3.5 text-[var(--text-faint)] group-hover:text-[var(--accent)] transition-colors"
                              strokeWidth={1.75}
                            />
                          </div>
                        </div>

                        <div className="font-display text-[15px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors leading-snug">
                          {c.title}
                        </div>

                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                          {deep.ahaBridge}
                        </p>
                      </div>

                      <div className="px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] overflow-x-auto">
                        <KaTeXFormula latex={c.mlLatex} displayMode={false} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : searchQuery.trim().length > 0 ? (
              <div className="p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <strong className="font-semibold text-[var(--text-primary)]">
                    &ldquo;{searchQuery.trim()}&rdquo; is outside the 28 core concepts
                  </strong>
                  {typoHits.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="text-[var(--text-secondary)]">Did you mean:</span>
                      {typoHits.map((t) => (
                        <Link
                          key={t.id}
                          href={`/concept/${t.id}`}
                          className="px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--accent)] font-medium hover:border-[var(--accent-border)]"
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
                    className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] font-medium"
                  >
                    Bridge Card
                  </button>
                  <Link
                    href={`/topic/${slugifyTopic(searchQuery.trim()) || 'topic'}`}
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg tactile-cta font-medium"
                  >
                    <span>Open Lab</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                No concepts in this stage match the selected pillar filter.
              </p>
            )}
          </div>
        </>
      )}

      {/* VIEW 2: FULL INTERACTIVE DEPENDENCY GRAPH */}
      {viewMode === 'full_map' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-9 rounded-xl glass-panel overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-0.5 font-medium"
                  role="group"
                  aria-label="Graph layout grouping"
                >
                  <button
                    type="button"
                    onClick={() => setMapLayout('semester')}
                    className={`px-2.5 py-1 rounded-md transition-colors duration-150 ${
                      mapLayout === 'semester'
                        ? 'bg-[var(--text-primary)] text-[var(--surface)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Sem 1–7
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapLayout('pillar')}
                    className={`px-2.5 py-1 rounded-md transition-colors duration-150 ${
                      mapLayout === 'pillar'
                        ? 'bg-[var(--text-primary)] text-[var(--surface)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Pillar
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapLayout('flowchart')}
                    className={`px-2.5 py-1 rounded-md transition-colors duration-150 ${
                      mapLayout === 'flowchart'
                        ? 'bg-[var(--text-primary)] text-[var(--surface)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Flowchart
                  </button>
                </div>

                {mapLayout !== 'flowchart' && (
                  <>
                    <select
                      aria-label="Filter graph by math pillar"
                      value={pillarFilter}
                      onChange={(e) => setPillarFilter(e.target.value)}
                      className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="ALL">All pillars</option>
                      {DOMAIN_ORDER.map((dom) => (
                        <option key={dom} value={dom}>
                          {dom}
                        </option>
                      ))}
                    </select>

                    <label className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isolatePath}
                        onChange={(e) => setIsolatePath(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      <span>Isolate</span>
                    </label>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3.5 text-[11px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--terra)]" />
                  Math roots
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--sage)]" />
                  Downstream ML
                </span>
              </div>
            </div>

            <div className="h-[520px] sm:h-[620px] w-full bg-[var(--canvas)]">
              <ReactFlow
                key={`${mapLayout}-${mapLayout === 'flowchart' || isolatePath ? selectedId : 'all'}`}
                nodes={rfNodes}
                edges={rfEdges}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                onNodeClick={(_e, node) => {
                  if (CONCEPT_MAP[node.id]) setSelectedId(node.id);
                }}
                proOptions={{ hideAttribution: true }}
              >
                <Background color={palette.gridMajor} gap={22} size={1} />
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

          <aside className="lg:col-span-3 rounded-xl glass-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="font-mono text-[11px] text-[var(--accent)]">
                  {selectedConcept.track}
                </div>
                <h2 className="text-base font-semibold text-[var(--text-primary)] leading-snug">
                  {selectedConcept.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-0.5">
                  {getDeepDiveForConcept(selectedConcept).ahaBridge}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] overflow-x-auto">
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
                        className="px-2 py-1 rounded-md bg-[var(--terra-soft)] border border-[var(--terra-border)] text-[11px] font-medium text-[var(--terra)] hover:opacity-90"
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
                        className="px-2 py-1 rounded-md bg-[var(--sage-soft)] border border-[var(--sage-border)] text-[11px] font-medium text-[var(--sage)] hover:opacity-90"
                      >
                        {CONCEPT_MAP[cid]?.title ?? cid}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {(() => {
              const selLock = getConceptLockState(selectedConcept, CONCEPTS, progress, {
                isAdmin,
                stageYear: preferences.year,
              });
              if (selLock.locked) {
                return (
                  <div className="space-y-2">
                    <div className="text-[11px] text-[var(--amber)] leading-snug">
                      {selLock.reason}
                    </div>
                    <button
                      type="button"
                      disabled
                      className="w-full h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-faint)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Locked · Finish Sem {selLock.blockingSem}</span>
                    </button>
                  </div>
                );
              }
              return (
                <Link
                  href={`/concept/${selectedConcept.id}`}
                  className="w-full h-9 rounded-lg tactile-cta text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <span>Open Lab</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Link>
              );
            })()}
          </aside>
        </div>
      )}
    </section>
  );
}
