'use client';

import React, { useEffect, useState } from 'react';
import { Moon, Sun, X } from 'lucide-react';
import { YEAR_OPTIONS } from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';
import type { AcademicYear, ExplanationMode, LearnerPersona, ThemePreference } from '@/lib/types';

function PreferencesDialog({ onClose }: { onClose: () => void }) {
  const { user, resolvedTheme, setTheme, preferences, updatePreferences, showToast } = usePortal();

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

  const themeOptions: Array<{ id: Extract<ThemePreference, 'light' | 'dark'>; label: string; Icon: typeof Sun }> = [
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Study space preferences"
      className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSavePreferences}
        className="popover-enter bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl rounded-xl max-w-xl w-full p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-[var(--text-faint)]">
              {user ? 'Synced to your account' : 'Saved locally in this browser'}
            </div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Study stage &amp; preferences
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Personalize your starting pathway without hiding any Sem 1–7 concepts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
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
              className="w-full h-9 px-3 text-sm border border-[var(--border-strong)] rounded-lg bg-[var(--surface)] text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-secondary)]">Appearance</div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] h-9 items-center">
              {themeOptions.map(({ id, label, Icon }) => {
                const active = resolvedTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id)}
                    aria-pressed={active}
                    className={`h-full inline-flex items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors duration-150 ${
                      active
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-2xs border border-[var(--border-hairline)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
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
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--accent-border)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-medium">{item.label}</div>
                <div className="text-[11px] font-mono text-[var(--text-faint)] mt-0.5">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                  title: 'Derivations & exam checks',
                  desc: 'Step-by-step derivations, invariants, and misconception checks.',
                },
                {
                  id: 'pre_class',
                  title: 'Core math revision',
                  desc: 'Refresh linear algebra, calculus, and probability roots.',
                },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setDraftPersona(g.id)}
                className={`p-3 rounded-lg border text-left transition-colors duration-150 ${
                  draftPersona === g.id
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-medium text-[var(--text-primary)]">{g.title}</div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-snug">{g.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={savingPrefs}
            className="h-9 px-4 rounded-lg tactile-cta text-xs font-medium"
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
        e.preventDefault();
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
          className="view-fade fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl text-[var(--text-primary)] flex items-center gap-3 text-xs font-medium whitespace-nowrap max-w-[calc(100vw-32px)]"
        >
          <span className="truncate">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={toast.action.onClick}
              className="px-2.5 py-1 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-medium shrink-0 transition-colors duration-150"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </>
  );
}
