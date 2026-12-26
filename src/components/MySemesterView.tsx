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
    <section className="view-fade space-y-8 pb-12">
      {/* Editorial Header (No Pill Badge Above Headline) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono text-[var(--text-secondary)]">
            {yearObj.label} ({yearObj.sems}) · {user ? 'Cloud synced' : 'Saved locally in browser'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-medium text-[var(--text-primary)] leading-tight">
            {displayName}&apos;s Progress
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Track concept mastery across Sem 1–7, clear flagged math roots, revisit study notes, and
            open saved outside-syllabus Bridge Cards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPreferencesOpen(true)}
            className="h-10 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
          >
            Change stage or goal
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="h-10 px-4 rounded-lg border border-[var(--crimson-border)] bg-[var(--crimson-soft)] hover:opacity-90 text-xs font-medium text-[var(--crimson)] transition-colors duration-150"
            >
              Reset local data
            </button>
          )}
        </div>
      </div>

      {/* Segmented Mastery Progress Card */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-medium text-[var(--text-primary)]">
              Concept Mastery Breakdown
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {showAll
                ? `All ${CONCEPTS.length} Sem 1–7 concepts`
                : `Showing ${list.length} of ${CONCEPTS.length} concepts · ${yearObj.label} (${yearObj.focus})`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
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

        {/* Segmented Progress Track */}
        <div
          className="h-2 w-full rounded bg-[var(--surface-subtle)] border border-[var(--border-hairline)] overflow-hidden flex"
          role="img"
          aria-label={`Mastery progress: ${solid} solid, ${clear} getting clear, ${refresh} needs refresh out of ${list.length}`}
        >
          <div className="bg-[var(--sage)] h-full transition-all duration-300" style={{ width: `${solidPct}%` }} />
          <div className="bg-[var(--accent)] h-full transition-all duration-300" style={{ width: `${clearPct}%` }} />
          <div className="bg-[var(--amber)] h-full transition-all duration-300" style={{ width: `${refreshPct}%` }} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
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
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                  filter === f.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAll((s) => !s)}
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            {showAll ? `Focus on ${yearObj.label} only` : `View all ${CONCEPTS.length} concepts →`}
          </button>
        </div>

        {/* Concept Checklist */}
        <div className="divide-y divide-[var(--border-hairline)]">
          {filtered.length === 0 ? (
            <p className="py-8 text-left text-xs text-[var(--text-secondary)]">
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
                        className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                      >
                        {c.title}
                      </Link>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                      {c.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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
                        className={`px-3 py-1 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                          st === btn.id
                            ? btn.active
                            : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-3">
        <h2 className="text-xl font-medium text-[var(--text-primary)]">
          Flagged math roots to revise ({weakQueue.length})
        </h2>
        {weakQueue.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No weak math roots flagged right now. Take any Readiness Check or ask the Study Tutor to
            identify gaps automatically.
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
                  className="p-3 rounded-lg bg-[var(--amber-soft)] border border-[var(--amber-border)] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <Link
                      href={`/concept/${root.id}`}
                      className="font-medium text-[var(--text-primary)] hover:underline"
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
                      className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] font-medium transition-colors duration-150"
                    >
                      Revise root →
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

      {/* Saved Outside-Syllabus Bridge Cards */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-medium text-[var(--text-primary)]">
            Saved outside-syllabus Bridge Cards ({bridgeCards.length})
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
                className="p-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex items-start justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => setActiveBridgeCard(card)}
                  className="text-left flex-1 min-w-0 space-y-1"
                >
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
                    <Bookmark className="w-4 h-4" strokeWidth={1.75} />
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
                  className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--crimson)] transition-colors duration-150"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Saved Study Notes */}
      <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-3">
        <h2 className="text-xl font-medium text-[var(--text-primary)]">
          Personal study notes ({noteEntries.length})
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
                  className="p-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/concept/${note.conceptId}`}
                      className="font-medium text-[var(--accent)] hover:underline"
                    >
                      {concept?.title ?? note.conceptId}
                    </Link>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(isEditing ? null : note.conceptId);
                          setEditingBody(note.body);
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
                      <button
                        type="button"
                        onClick={() => void handleSaveInlineNote(note.conceptId)}
                        className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] font-medium transition-colors duration-150"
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

      {/* Confirmation Dialog for Destructive Local Reset */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm local workspace reset"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmResetOpen(false);
          }}
        >
          <div className="view-fade bg-[var(--surface)] border border-[var(--border-strong)] rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-xl font-medium text-[var(--text-primary)]">
              Clear all local browser data?
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              This removes your mastery tags, flagged weak roots, personal study notes, tutor style
              memory, and saved outside-syllabus Bridge Cards stored in this browser. This action
              cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="h-10 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetLocalWorkspace();
                  setConfirmResetOpen(false);
                }}
                className="h-10 px-4 rounded-lg bg-[var(--crimson)] text-white text-xs font-medium"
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
