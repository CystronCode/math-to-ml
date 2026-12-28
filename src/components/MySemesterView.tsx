'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Lock,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CONCEPT_MAP, CONCEPTS, YEAR_OPTIONS } from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';
import { MathRichText } from '@/components/MathRichText';
import { ReadinessRings } from '@/components/ReadinessRings';
import { getConceptLockState, getHighestUnlockedSemester } from '@/lib/semesterLock';
import {
  computeDomainReadiness,
  computeSemesterReadiness,
  computeStudyStreak,
} from '@/lib/studyStreak';
import { noteSchema } from '@/lib/validation';
import type { LearnerMemoryProfile, MasteryStatus } from '@/lib/types';

type FilterType = 'all' | MasteryStatus | 'untagged';
type ProgressTab = 'mastery' | 'gaps' | 'library' | 'settings';

export function MySemesterView() {
  const {
    user,
    preferences,
    progress,
    weakQueue,
    mistakes,
    caliberAttempts,
    notes,
    bridgeCards,
    generatedConcepts,
    learnerMemory,
    masteryBeliefs,
    setPreferencesOpen,
    setConceptStatus,
    resolveWeakPrerequisite,
    resolveMistake,
    saveConceptNote,
    deleteConceptNote,
    updateLearnerMemory,
    resetLearnerMemory,
    setActiveBridgeCard,
    deleteBridgeCard,
    resetLocalWorkspace,
    showToast,
  } = usePortal();

  const [activeTab, setActiveTab] = useState<ProgressTab>('mastery');
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const [checklistSearch, setChecklistSearch] = useState('');
  const [noteSearch, setNoteSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [editingNoteError, setEditingNoteError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (!confirmResetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setConfirmResetOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmResetOpen]);

  const yearObj = YEAR_OPTIONS.find((y) => y.year === preferences.year) ?? YEAR_OPTIONS[2];
  const semMin = yearObj.year === 4 ? 7 : (yearObj.year - 1) * 2 + 1;
  const semMax = yearObj.year === 4 ? 7 : yearObj.year * 2;

  const list = useMemo(
    () => CONCEPTS.filter((c) => showAll || (c.sem >= semMin && c.sem <= semMax)),
    [showAll, semMin, semMax]
  );

  const solid = list.filter((c) => progress[c.id] === 'solid').length;
  const clear = list.filter((c) => progress[c.id] === 'getting_clear').length;
  const refresh = list.filter((c) => progress[c.id] === 'refresh').length;

  const totalSolidAll = CONCEPTS.filter((c) => progress[c.id] === 'solid').length;
  const solidPct = list.length ? Math.round((solid / list.length) * 100) : 0;
  const clearPct = list.length ? Math.round((clear / list.length) * 100) : 0;
  const refreshPct = list.length ? Math.round((refresh / list.length) * 100) : 0;

  const filtered = useMemo(() => {
    const q = checklistSearch.trim().toLowerCase();
    return list.filter((c) => {
      const cf = progress[c.id];
      const matchesStatus =
        filter === 'all' ? true : filter === 'untagged' ? !cf : cf === filter;
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [list, progress, filter, checklistSearch]);

  const noteEntries = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    return Object.values(notes).filter((n) => {
      if (!q) return true;
      const title = CONCEPT_MAP[n.conceptId]?.title ?? n.conceptId;
      return title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
    });
  }, [notes, noteSearch]);

  const generatedList = useMemo(() => Object.values(generatedConcepts), [generatedConcepts]);
  const caliberList = useMemo(() => Object.values(caliberAttempts), [caliberAttempts]);
  const displayName = user?.displayName || preferences.displayName || 'ML Learner';
  const isAdmin = user?.role === 'admin';

  const highestUnlockedSem = useMemo(
    () => getHighestUnlockedSemester(CONCEPTS, progress, { isAdmin }),
    [progress, isAdmin]
  );

  const semesterReadiness = useMemo(
    () => computeSemesterReadiness(CONCEPTS, progress, masteryBeliefs),
    [progress, masteryBeliefs]
  );

  const domainReadiness = useMemo(
    () => computeDomainReadiness(CONCEPTS, progress, masteryBeliefs),
    [progress, masteryBeliefs]
  );

  const studyStreak = useMemo(() => {
    const timestamps: Array<string | undefined> = [
      ...Object.values(notes).map((n) => n.updatedAt),
      ...Object.values(caliberAttempts).map((a) => a.completedAt),
      ...mistakes.map((m) => m.createdAt),
      ...Object.values(masteryBeliefs).map((b) => b.updatedAt),
    ];
    return computeStudyStreak(timestamps);
  }, [notes, caliberAttempts, mistakes, masteryBeliefs]);

  async function handleSaveInlineNote(conceptId: string) {
    const parsed = noteSchema.safeParse({ conceptId, body: editingBody });
    if (!parsed.success) {
      setEditingNoteError(parsed.error.issues[0]?.message ?? 'Invalid note.');
      return;
    }
    setEditingNoteError(null);
    await saveConceptNote(conceptId, parsed.data.body);
    setEditingNoteId(null);
    showToast('Note updated');
  }

  const tabs: Array<{ id: ProgressTab; label: string; badge?: number }> = [
    { id: 'mastery', label: 'Mastery', badge: list.length },
    { id: 'gaps', label: 'Review & Gaps', badge: weakQueue.length + mistakes.length },
    {
      id: 'library',
      label: 'Library & Notes',
      badge: bridgeCards.length + generatedList.length + Object.keys(notes).length,
    },
    { id: 'settings', label: 'Study Profile' },
  ];

  return (
    <section className="view-fade space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-[11px] font-mono text-[var(--text-faint)]">
            {yearObj.label} ({yearObj.sems}) · {user ? 'Cloud synced' : 'Saved locally'}
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            {displayName}&apos;s Progress
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPreferencesOpen(true)}
            className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors"
          >
            Stage &amp; goal
          </button>
          <Link
            href="/map"
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg tactile-cta text-xs font-medium"
          >
            <span>Open Map</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Link>
        </div>
      </div>

      {/* Compact KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl glass-panel p-4 space-y-0.5">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">Mastered (All)</div>
          <div className="text-2xl font-semibold text-[var(--sage)] tabular-nums">
            {totalSolidAll}
            <span className="text-xs font-normal text-[var(--text-faint)] ml-1">
              / {CONCEPTS.length}
            </span>
          </div>
        </div>
        <div className="rounded-xl glass-panel p-4 space-y-0.5">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">Flagged Roots</div>
          <div className="text-2xl font-semibold text-[var(--amber)] tabular-nums">
            {weakQueue.length}
          </div>
        </div>
        <div className="rounded-xl glass-panel p-4 space-y-0.5">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">Active Misconceptions</div>
          <div className="text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {mistakes.length}
          </div>
        </div>
        <div className="rounded-xl glass-panel p-4 space-y-0.5">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">Notes &amp; Saved</div>
          <div className="text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {Object.keys(notes).length + bridgeCards.length + generatedList.length}
          </div>
        </div>
      </div>

      {/* Workspace Tabs (eliminates vertical wall-of-cards) */}
      <div
        role="tablist"
        aria-label="Progress sections"
        className="flex items-center gap-1 border-b border-[var(--border-hairline)] overflow-x-auto no-scrollbar"
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors flex items-center gap-1.5 shrink-0 ${
                active
                  ? 'border-[var(--accent)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{t.label}</span>
              {t.badge !== undefined && t.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] font-mono text-[10px] text-[var(--text-secondary)]">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MASTERY CHECKLIST */}
      {activeTab === 'mastery' && (
        <div className="view-fade rounded-xl glass-panel p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Concept Mastery Breakdown
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {showAll
                  ? `All ${CONCEPTS.length} Sem 1–7 concepts`
                  : `${yearObj.label} (${yearObj.sems}) · ${list.length} concepts`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-[var(--sage-soft)] text-[var(--sage)] border border-[var(--sage-border)]">
                {solid} Solid ({solidPct}%)
              </span>
              <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]">
                {clear} Clear ({clearPct}%)
              </span>
              <span className="px-2 py-0.5 rounded bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)]">
                {refresh} Refresh ({refreshPct}%)
              </span>
            </div>
          </div>

          <ReadinessRings
            semesterItems={semesterReadiness}
            domainItems={domainReadiness}
            streak={studyStreak}
            highestUnlockedSem={highestUnlockedSem}
          />

          <div
            className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden flex"
            role="img"
            aria-label={`Mastery progress: ${solid} solid, ${clear} getting clear, ${refresh} needs refresh out of ${list.length}`}
          >
            <div className="bg-[var(--sage)] h-full transition-all duration-300" style={{ width: `${solidPct}%` }} />
            <div className="bg-[var(--accent)] h-full transition-all duration-300" style={{ width: `${clearPct}%` }} />
            <div className="bg-[var(--amber)] h-full transition-all duration-300" style={{ width: `${refreshPct}%` }} />
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${list.length})` },
                  { id: 'solid', label: `Solid (${solid})` },
                  { id: 'getting_clear', label: `Clear (${clear})` },
                  { id: 'refresh', label: `Refresh (${refresh})` },
                  { id: 'untagged', label: `Untagged (${list.length - solid - clear - refresh})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                    filter === f.id
                      ? 'bg-[var(--text-primary)] text-[var(--surface)] border-transparent'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[var(--text-faint)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  value={checklistSearch}
                  onChange={(e) => setChecklistSearch(e.target.value)}
                  placeholder="Filter list…"
                  aria-label="Filter concepts in progress list"
                  className="h-8 w-44 pl-8 pr-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAll((s) => !s)}
                className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                {showAll ? `${yearObj.label} only` : `Show all ${CONCEPTS.length}`}
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
                No concepts match this filter.
              </p>
            ) : (
              filtered.map((c) => {
                const st = progress[c.id];
                const lockState = getConceptLockState(c, CONCEPTS, progress, { isAdmin });
                return (
                  <div
                    key={c.id}
                    className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      lockState.locked ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[var(--text-faint)] shrink-0">
                          Sem {c.sem}
                        </span>
                        {lockState.locked ? (
                          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] truncate">
                            <Lock className="w-3.5 h-3.5 text-[var(--text-faint)] shrink-0" strokeWidth={1.75} />
                            <span className="truncate">{c.title}</span>
                          </span>
                        ) : (
                          <Link
                            href={`/concept/${c.id}`}
                            className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                          >
                            {c.title}
                          </Link>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                        {lockState.locked ? lockState.reason : c.summary}
                      </p>
                    </div>
                    {lockState.locked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] font-mono text-[11px] text-[var(--text-faint)] shrink-0">
                        <Lock className="w-3 h-3" strokeWidth={1.75} />
                        <span>Locked</span>
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(
                          [
                            {
                              id: 'refresh',
                              label: 'Refresh',
                              active: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
                            },
                            {
                              id: 'getting_clear',
                              label: 'Clear',
                              active: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]',
                            },
                            {
                              id: 'solid',
                              label: 'Solid',
                              active: 'bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage-border)]',
                            },
                          ] as const
                        ).map((btn) => (
                          <button
                            key={btn.id}
                            type="button"
                            aria-pressed={st === btn.id}
                            onClick={() => void setConceptStatus(c.id, st === btn.id ? null : btn.id)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors duration-150 ${
                              st === btn.id
                                ? btn.active
                                : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REVIEW & GAPS (Weak Roots + Misconceptions + Calibration History) */}
      {activeTab === 'gaps' && (
        <div className="view-fade space-y-5">
          {/* Weak Roots Queue */}
          <div className="rounded-xl glass-panel p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Flagged math roots ({weakQueue.length})
            </h2>
            {weakQueue.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No weak math roots flagged right now. Take a Readiness Check or ask the Study Tutor to identify gaps automatically.
              </p>
            ) : (
              <div className="space-y-2">
                {weakQueue.map((item) => {
                  const root = CONCEPT_MAP[item.rootId];
                  const source = CONCEPT_MAP[item.conceptId];
                  if (!root) return null;
                  return (
                    <div
                      key={`${item.conceptId}-${item.rootId}`}
                      className="p-3.5 rounded-lg bg-[var(--amber-soft)] border border-[var(--amber-border)] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <Link
                          href={`/concept/${root.id}`}
                          className="font-semibold text-[var(--text-primary)] hover:underline"
                        >
                          Sem {root.sem} · {root.title}
                        </Link>
                        <div className="text-[var(--text-secondary)] mt-0.5">
                          Needed for {source?.title ?? item.conceptId} · via {item.sourceQuiz}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/concept/${root.id}`}
                          className="px-3 py-1.5 rounded-lg tactile-cta font-medium"
                        >
                          Revise →
                        </Link>
                        <button
                          type="button"
                          onClick={() => void resolveWeakPrerequisite(root.id)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] font-medium"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Previously Hidden Feature: Active Misconceptions Log */}
          <div className="rounded-xl glass-panel p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Active misconceptions ({mistakes.length})
            </h2>
            {mistakes.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No unresolved quiz misconceptions. Missed questions during calibration checks appear here for quick review.
              </p>
            ) : (
              <div className="space-y-2.5">
                {mistakes.map((m) => {
                  const concept = CONCEPT_MAP[m.conceptId];
                  return (
                    <div
                      key={m.id}
                      className="p-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <Link
                          href={`/concept/${m.conceptId}`}
                          className="font-mono text-[11px] text-[var(--accent)] hover:underline"
                        >
                          {concept?.title ?? m.conceptId}
                        </Link>
                        <div className="font-medium text-[var(--text-primary)]">
                          <MathRichText text={m.question} />
                        </div>
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          <MathRichText text={m.thinkingError} />
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void resolveMistake(m.id);
                          showToast('Misconception marked resolved');
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--sage-soft)] border border-[var(--sage-border)] text-[var(--sage)] font-medium shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Got it</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Previously Hidden Feature: Calibration Attempt History */}
          {caliberList.length > 0 && (
            <div className="rounded-xl glass-panel p-5 space-y-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Calibration history ({caliberList.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {caliberList.map((attempt) => {
                  const c = CONCEPT_MAP[attempt.conceptId];
                  return (
                    <Link
                      key={attempt.conceptId}
                      href={`/concept/${attempt.conceptId}`}
                      className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 hover:border-[var(--accent-border)] transition-colors flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {c?.title ?? attempt.conceptId}
                        </div>
                        <div className="text-[11px] text-[var(--text-faint)] truncate">
                          {attempt.tierLabel || attempt.selfLevel}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[var(--accent)] shrink-0">
                        {attempt.score}/{attempt.total}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIBRARY & NOTES */}
      {activeTab === 'library' && (
        <div className="view-fade space-y-5">
          {/* Previously Hidden Feature: Cached Dynamic Topics */}
          {generatedList.length > 0 && (
            <div className="rounded-xl glass-panel p-5 space-y-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Saved dynamic workspaces ({generatedList.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {generatedList.map((topic) => (
                  <Link
                    key={topic.id}
                    href={`/topic/${topic.id}`}
                    className="p-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 hover:border-[var(--accent-border)] transition-colors space-y-1"
                  >
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                      <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span className="truncate">{topic.title}</span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {topic.summary}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Saved Bridge Cards */}
          <div className="rounded-xl glass-panel p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Saved Bridge Cards ({bridgeCards.length})
              </h2>
              <span className="text-[11px] text-[var(--text-faint)]">
                Press Ctrl K to generate new cards anytime
              </span>
            </div>
            {bridgeCards.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No outside-syllabus Bridge Cards bookmarked yet. Search any math topic outside the 28 core concepts to create one.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {bridgeCards.map((card) => (
                  <div
                    key={card.id}
                    className="p-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveBridgeCard(card)}
                      className="text-left flex-1 min-w-0 space-y-1"
                    >
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                        <Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span className="truncate">{card.title}</span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        <MathRichText text={card.intuition} />
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete Bridge Card ${card.title}`}
                      onClick={() => deleteBridgeCard(card.id)}
                      className="p-1.5 rounded text-[var(--text-faint)] hover:text-[var(--crimson)] transition-colors duration-150"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Searchable Personal Notes */}
          <div className="rounded-xl glass-panel p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Personal study notes ({Object.keys(notes).length})
              </h2>
              {Object.keys(notes).length > 0 && (
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[var(--text-faint)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    type="search"
                    value={noteSearch}
                    onChange={(e) => setNoteSearch(e.target.value)}
                    placeholder="Search notes…"
                    aria-label="Search personal study notes"
                    className="h-8 w-44 pl-8 pr-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
                  />
                </div>
              )}
            </div>
            {noteEntries.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                {Object.keys(notes).length === 0
                  ? 'No personal notes saved yet. Add a note inside any concept workspace.'
                  : 'No notes match your search.'}
              </p>
            ) : (
              <div className="space-y-3">
                {noteEntries.map((note) => {
                  const concept = CONCEPT_MAP[note.conceptId];
                  const isEditing = editingNoteId === note.conceptId;
                  return (
                    <div
                      key={note.conceptId}
                      className="p-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/concept/${note.conceptId}`}
                          className="font-semibold text-[var(--accent)] hover:underline"
                        >
                          {concept?.title ?? note.conceptId}
                        </Link>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(isEditing ? null : note.conceptId);
                              setEditingBody(note.body);
                              setEditingNoteError(null);
                            }}
                            className="font-medium text-[var(--text-primary)] hover:underline"
                          >
                            {isEditing ? 'Cancel' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteConceptNote(note.conceptId)}
                            className="font-medium text-[var(--crimson)] hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={3}
                            value={editingBody}
                            onChange={(e) => setEditingBody(e.target.value)}
                            className="w-full p-3 text-xs border border-[var(--border-strong)] rounded-lg bg-[var(--surface)] text-[var(--text-primary)]"
                          />
                          {editingNoteError && (
                            <p role="alert" className="text-xs text-[var(--crimson)]">
                              {editingNoteError}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleSaveInlineNote(note.conceptId)}
                            className="h-8 px-3.5 rounded-lg tactile-cta font-medium"
                          >
                            Save changes
                          </button>
                        </div>
                      ) : (
                        <div className="text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                          <MathRichText text={note.body} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: STUDY PROFILE & TUTOR MEMORY (previously buried only inside Tutor drawer) */}
      {activeTab === 'settings' && (
        <div className="view-fade space-y-5">
          <div className="rounded-xl glass-panel p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  AI Tutor Style Memory
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Control how the AI Study Tutor and Advisor tailor explanations across every concept.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void resetLearnerMemory()}
                className="text-xs font-medium text-[var(--crimson)] hover:underline"
              >
                Reset memory
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="block font-medium text-[var(--text-secondary)]">Default depth</span>
                <select
                  value={learnerMemory.preferredDepth}
                  onChange={(e) =>
                    void updateLearnerMemory({
                      preferredDepth: e.target.value as LearnerMemoryProfile['preferredDepth'],
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
                >
                  <option value="intuition">Plain Intuition</option>
                  <option value="balanced">Balanced Math + ML</option>
                  <option value="exam">Formal Derivation</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block font-medium text-[var(--text-secondary)]">Analogy style</span>
                <select
                  value={learnerMemory.analogyDomain}
                  onChange={(e) =>
                    void updateLearnerMemory({
                      analogyDomain: e.target.value as LearnerMemoryProfile['analogyDomain'],
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
                >
                  <option value="visual_geometry">Visual Geometry</option>
                  <option value="code_first">Code &amp; Arrays First</option>
                  <option value="everyday_realworld">Real-World Analogies</option>
                  <option value="formal_proof">Rigorous Proof</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block font-medium text-[var(--text-secondary)]">Response length</span>
                <select
                  value={learnerMemory.verbosity}
                  onChange={(e) =>
                    void updateLearnerMemory({
                      verbosity: e.target.value as LearnerMemoryProfile['verbosity'],
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
                >
                  <option value="concise">Concise</option>
                  <option value="step_by_step">Step by Step</option>
                </select>
              </label>
            </div>

            {learnerMemory.recurringPatterns.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  Observed study patterns
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {learnerMemory.recurringPatterns.map((pat) => (
                    <span
                      key={pat}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                    >
                      <span>{pat}</span>
                      <button
                        type="button"
                        aria-label={`Remove pattern ${pat}`}
                        onClick={() =>
                          void updateLearnerMemory({
                            recurringPatterns: learnerMemory.recurringPatterns.filter(
                              (p) => p !== pat
                            ),
                          })
                        }
                        className="text-[var(--text-faint)] hover:text-[var(--crimson)]"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!user && (
            <div className="rounded-xl border border-[var(--crimson-border)] bg-[var(--crimson-soft)]/60 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Reset local workspace data
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Permanently clears mastery tags, notes, misconceptions, memory, and saved Bridge Cards from this browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="h-9 px-4 rounded-lg bg-[var(--crimson)] text-white text-xs font-medium shrink-0"
              >
                Reset local data
              </button>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Dialog for Destructive Local Reset */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm local workspace reset"
          className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmResetOpen(false);
          }}
        >
          <div className="popover-enter bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Clear all local browser data?
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              This removes your mastery tags, flagged weak roots, active misconceptions, personal study notes, tutor style memory, and saved Bridge Cards stored in this browser. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="h-9 px-3.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetLocalWorkspace();
                  setConfirmResetOpen(false);
                }}
                className="h-9 px-4 rounded-lg bg-[var(--crimson)] text-white text-xs font-medium"
              >
                Reset local data
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
