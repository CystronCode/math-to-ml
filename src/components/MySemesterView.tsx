'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Trash2 } from 'lucide-react';
import { CONCEPT_MAP, CONCEPTS, YEAR_OPTIONS } from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';
import { MathRichText } from '@/components/MathRichText';
import type { MasteryStatus } from '@/lib/types';

type FilterType = 'all' | MasteryStatus | 'untagged';

export function MySemesterView() {
  const {
    user,
    preferences,
    progress,
    weakQueue,
    notes,
    bridgeCards,
    setPreferencesOpen,
    setConceptStatus,
    resolveWeakPrerequisite,
    saveConceptNote,
    deleteConceptNote,
    setActiveBridgeCard,
    deleteBridgeCard,
    resetLocalWorkspace,
    showToast,
  } = usePortal();

  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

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

  const solidPct = list.length ? Math.round((solid / list.length) * 100) : 0;
  const clearPct = list.length ? Math.round((clear / list.length) * 100) : 0;
  const refreshPct = list.length ? Math.round((refresh / list.length) * 100) : 0;

  const filtered = useMemo(
    () =>
      list.filter((c) => {
        const cf = progress[c.id];
        if (filter === 'all') return true;
        if (filter === 'untagged') return !cf;
        return cf === filter;
      }),
    [list, progress, filter]
  );

  const noteEntries = useMemo(() => Object.values(notes), [notes]);
  const displayName = user?.displayName || preferences.displayName || 'ML Learner';

  async function handleSaveInlineNote(conceptId: string) {
    await saveConceptNote(conceptId, editingBody);
    setEditingNoteId(null);
    showToast('Note updated');
  }

  return (
    <section className="view-fade space-y-6 pb-10">
      {/* Header */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-mono text-xs font-semibold">
              {yearObj.label} ({yearObj.sems})
            </span>
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              {user ? 'Cloud Synced' : 'Guest Mode (Saved Locally)'}
            </span>
          </div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">{displayName}&apos;s Progress</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Track concept mastery across Sem 1–7, clear flagged math roots, revisit study notes, and
            open saved outside-syllabus Bridge Cards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPreferencesOpen(true)}
            className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
          >
            Change Stage / Goal
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-semibold text-rose-700 dark:text-rose-200 transition"
            >
              Reset Local Data
            </button>
          )}
        </div>
      </div>

      {/* Segmented Mastery Progress Card */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Concept Mastery Breakdown
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {showAll
                ? `All ${CONCEPTS.length} Sem 1–7 Concepts`
                : `Showing ${list.length} of ${CONCEPTS.length} concepts · ${yearObj.label} (${yearObj.focus})`}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="text-emerald-700 dark:text-emerald-300 font-mono">
              {solid} Solid ({solidPct}%)
            </span>
            <span className="text-blue-700 dark:text-blue-300 font-mono">
              {clear} Clear ({clearPct}%)
            </span>
            <span className="text-amber-700 dark:text-amber-300 font-mono">
              {refresh} Refresh ({refreshPct}%)
            </span>
          </div>
        </div>

        {/* Segmented Progress Bar */}
        <div
          className="h-3 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden flex"
          role="img"
          aria-label={`Mastery progress: ${solid} solid, ${clear} getting clear, ${refresh} needs refresh out of ${list.length}`}
        >
          <div className="bg-emerald-500 h-full transition-all" style={{ width: `${solidPct}%` }} />
          <div className="bg-blue-500 h-full transition-all" style={{ width: `${clearPct}%` }} />
          <div className="bg-amber-500 h-full transition-all" style={{ width: `${refreshPct}%` }} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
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
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
                  filter === f.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAll((s) => !s)}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            {showAll ? `Focus on ${yearObj.label} Only` : `View All ${CONCEPTS.length} Concepts →`}
          </button>
        </div>

        {/* Concept Checklist with Untoggleable Pills */}
        <div className="divide-y divide-[var(--border-hairline)]">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              No concepts match this filter yet.
            </p>
          ) : (
            filtered.map((c) => {
              const st = progress[c.id];
              return (
                <div
                  key={c.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                        Sem {c.sem}
                      </span>
                      <Link
                        href={`/concept/${c.id}`}
                        className="text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        {c.title}
                      </Link>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                      {c.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(
                      [
                        { id: 'refresh', label: 'Refresh', active: 'bg-amber-600 text-white border-amber-600' },
                        { id: 'getting_clear', label: 'Clear', active: 'bg-blue-600 text-white border-blue-600' },
                        { id: 'solid', label: 'Solid', active: 'bg-emerald-600 text-white border-emerald-600' },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        aria-pressed={st === btn.id}
                        onClick={() => void setConceptStatus(c.id, st === btn.id ? null : btn.id)}
                        className={`px-2.5 py-1 rounded-md border text-xs font-semibold transition ${
                          st === btn.id
                            ? btn.active
                            : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-primary)]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Weak Prerequisite Remediation Queue */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">
          Flagged Math Roots to Revise ({weakQueue.length})
        </h2>
        {weakQueue.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No weak math roots flagged right now. Take any Readiness Check or ask the AI Tutor to
            spot gaps automatically.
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
                  className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <Link
                      href={`/concept/${root.id}`}
                      className="font-bold text-[var(--text-primary)] hover:underline"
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
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                    >
                      Revise Root →
                    </Link>
                    <button
                      type="button"
                      onClick={() => void resolveWeakPrerequisite(root.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] font-semibold"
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

      {/* Saved Outside-Syllabus Bridge Cards */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            Saved Outside-Syllabus Bridge Cards ({bridgeCards.length})
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            Press Ctrl K to generate new cards anytime
          </span>
        </div>
        {bridgeCards.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No outside-syllabus Bridge Cards bookmarked yet. Search any math topic outside the 28
            core concepts to create one.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {bridgeCards.map((card) => (
              <div
                key={card.id}
                className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex items-start justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => setActiveBridgeCard(card)}
                  className="text-left flex-1 min-w-0 space-y-1"
                >
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                    <Bookmark className="w-3.5 h-3.5" />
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
                  className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Saved Study Notes with Inline LaTeX Preview */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">
          Personal Study Notes ({noteEntries.length})
        </h2>
        {noteEntries.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No personal notes saved yet. Add a note inside any concept workspace.
          </p>
        ) : (
          <div className="space-y-3">
            {noteEntries.map((note) => {
              const concept = CONCEPT_MAP[note.conceptId];
              const isEditing = editingNoteId === note.conceptId;
              return (
                <div
                  key={note.conceptId}
                  className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/concept/${note.conceptId}`}
                      className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {concept?.title ?? note.conceptId}
                    </Link>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(isEditing ? null : note.conceptId);
                          setEditingBody(note.body);
                        }}
                        className="font-semibold text-[var(--text-primary)] hover:underline"
                      >
                        {isEditing ? 'Cancel' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteConceptNote(note.conceptId)}
                        className="font-semibold text-rose-600 dark:text-rose-400 hover:underline"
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
                        className="w-full p-2.5 text-xs border border-[var(--border-hairline)] rounded-lg bg-[var(--surface)] text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveInlineNote(note.conceptId)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                      >
                        Save Changes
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

      {/* Confirmation Dialog for Destructive Local Reset */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm local workspace reset"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmResetOpen(false);
          }}
        >
          <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Clear all local browser data?
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              This removes your mastery tags, flagged weak roots, personal study notes, tutor style
              memory, and saved outside-syllabus Bridge Cards stored in this browser. This action
              cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetLocalWorkspace();
                  setConfirmResetOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Yes, Reset Local Data
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
