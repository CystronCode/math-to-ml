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
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSavePreferences}
        className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold mb-2">
              {user ? 'Synced to Your Account' : 'Saved Locally in Browser'}
            </span>
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              Personalize Your Pathway
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Update your study stage or learning goal anytime to focus your starting pathway.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label
            htmlFor="pref-display-name"
            className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5"
          >
            Display Name
          </label>
          <input
            id="pref-display-name"
            type="text"
            maxLength={60}
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="e.g. Alex Rivera"
            className="w-full sm:max-w-xs h-10 px-3 text-xs border border-[var(--border-hairline)] rounded-lg bg-[var(--surface-subtle)] text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
          />
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Study Stage (Sem 1–7)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {YEAR_OPTIONS.map((item) => (
              <button
                key={item.year}
                type="button"
                onClick={() => setDraftYear(item.year)}
                className={`p-2.5 rounded-lg text-left border transition ${
                  draftYear === item.year
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-blue-400'
                }`}
              >
                <div className="text-xs font-bold">{item.label}</div>
                <div className="text-[11px] font-mono opacity-85">{item.sems}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Primary Study Goal
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                {
                  id: 'intuition_first',
                  title: 'Understanding Mathematical Logic',
                  desc: 'Unpack the black box: see why the math proves and drives ML behavior.',
                },
                {
                  id: 'builder',
                  title: 'Translating Math into ML Code',
                  desc: 'Map equations directly to NumPy implementations line by line.',
                },
                {
                  id: 'exam_sprint',
                  title: 'Exam & Derivation Preparation',
                  desc: 'Step-by-step derivations, key formulas, and conceptual traps.',
                },
                {
                  id: 'pre_class',
                  title: 'Revising Core Math Foundations',
                  desc: 'Strengthen calculus, linear algebra, and probability roots.',
                },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setDraftPersona(g.id)}
                className={`p-3 rounded-lg border text-left transition ${
                  draftPersona === g.id
                    ? 'border-2 border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-blue-400'
                }`}
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">{g.title}</div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{g.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={savingPrefs}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            {savingPrefs ? 'Saving…' : 'Save Preferences'}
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
          className="fixed bottom-5 right-5 z-[60] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-white/10 shadow-xl flex items-center gap-3 text-xs font-medium"
        >
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={toast.action.onClick}
              className="px-2 py-0.5 rounded bg-blue-500 hover:bg-blue-400 text-white font-semibold transition"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </>
  );
}
