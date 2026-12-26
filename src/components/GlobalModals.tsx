'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { YEAR_OPTIONS } from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';
import type { AcademicYear, ExplanationMode, LearnerPersona } from '@/lib/types';

function PreferencesDialog({ onClose }: { onClose: () => void }) {
  const { user, preferences, updatePreferences, showToast } = usePortal();

  const [draftYear, setDraftYear] = useState<AcademicYear>(preferences.year || 3);
  const [draftPersona, setDraftPersona] = useState<LearnerPersona>(preferences.persona);
  const [draftName, setDraftName] = useState(preferences.displayName);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const personaToMode = (p: LearnerPersona): ExplanationMode =>
    p === 'intuition_first' ? 'intuition' : p === 'exam_sprint' ? 'exam' : 'balanced';

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    const yearObj = YEAR_OPTIONS.find((y) => y.year === draftYear) ?? YEAR_OPTIONS[2];
    await updatePreferences({
      year: draftYear,
      semester: yearObj.defaultSem,
      persona: draftPersona,
      mode: personaToMode(draftPersona),
      displayName: draftName.trim(),
      setupDone: true,
    });
    setSavingPrefs(false);
    onClose();
    showToast(`Pathway updated for ${yearObj.label}`);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Study space preferences"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSavePreferences}
        className="view-fade bg-[var(--surface)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full p-6 space-y-6 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              {user ? 'Synced to your account' : 'Saved locally in this browser'}
            </div>
            <h2 className="text-2xl font-medium text-[var(--text-primary)]">
              Study stage and goal
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Choose your semester focus to order your starting pathway without hiding any concepts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="pref-display-name"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Display name
          </label>
          <input
            id="pref-display-name"
            type="text"
            maxLength={60}
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="e.g. Alex Rivera"
            className="w-full sm:max-w-xs h-10 px-3 text-sm border border-[var(--border-strong)] rounded-lg bg-[var(--surface-subtle)] text-[var(--text-primary)]"
          />
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Study stage (Sem 1–7)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {YEAR_OPTIONS.map((item) => (
              <button
                key={item.year}
                type="button"
                onClick={() => setDraftYear(item.year)}
                className={`p-3 rounded-lg text-left border transition-colors duration-150 ${
                  draftYear === item.year
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--accent)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-medium">{item.label}</div>
                <div className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                  {item.sems}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Primary study goal
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  id: 'intuition_first',
                  title: 'Mathematical reasoning',
                  desc: 'See how each theorem governs training and inference in ML.',
                },
                {
                  id: 'builder',
                  title: 'Equations to NumPy code',
                  desc: 'Map every formula term directly to tensor shapes and array ops.',
                },
                {
                  id: 'exam_sprint',
                  title: 'Derivations and exam checks',
                  desc: 'Step-by-step derivations, invariants, and common misconception checks.',
                },
                {
                  id: 'pre_class',
                  title: 'Core math revision',
                  desc: 'Refresh linear algebra, multivariable calculus, and probability roots.',
                },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setDraftPersona(g.id)}
                className={`p-3 rounded-lg border text-left transition-colors duration-150 ${
                  draftPersona === g.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-medium text-[var(--text-primary)]">{g.title}</div>
                <p className="text-xs text-[var(--text-secondary)] mt-1">{g.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={savingPrefs}
            className="h-10 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
          >
            {savingPrefs ? 'Saving…' : 'Save preferences'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function GlobalModals() {
  const { preferencesOpen, setPreferencesOpen, toast } = usePortal();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && preferencesOpen) {
        setPreferencesOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preferencesOpen, setPreferencesOpen]);

  return (
    <>
      {preferencesOpen && <PreferencesDialog onClose={() => setPreferencesOpen(false)} />}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="view-fade fixed bottom-6 right-6 z-[60] px-4 py-3 rounded-lg bg-[var(--text-primary)] text-[var(--canvas)] border border-[var(--border-hairline)] flex items-center gap-3 text-xs font-medium"
        >
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={toast.action.onClick}
              className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </>
  );
}
