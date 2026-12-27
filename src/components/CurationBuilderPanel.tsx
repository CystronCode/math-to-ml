'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CONCEPT_MAP } from '@/data/concepts';
import {
  buildCuratedTrack,
  CURATION_PRESETS,
  removeTrackStep,
  restoreSkippedPrerequisite,
  toggleTrackStepComplete,
} from '@/lib/curationEngine';
import { getMasteryProbability } from '@/lib/masteryModel';
import { usePortal } from '@/components/PortalProvider';

export function CurationBuilderPanel() {
  const {
    preferences,
    progress,
    weakQueue,
    masteryBeliefs,
    curatedTrack,
    setCuratedTrack,
    showToast,
  } = usePortal();

  const [goalInput, setGoalInput] = useState('');
  const [curating, setCurating] = useState(false);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
  const [stepsExpanded, setStepsExpanded] = useState(false);

  async function handleCurateFromPrompt(rawGoal: string) {
    const text = rawGoal.trim();
    if (text.length < 2 || curating) return;
    setCurating(true);
    setDiagnostic(null);

    try {
      const probs: Record<string, number> = {};
      for (const [cid, b] of Object.entries(masteryBeliefs)) {
        probs[cid] = getMasteryProbability(b);
      }
      const solidConceptIds = Object.entries(progress)
        .filter(([, st]) => st === 'solid')
        .map(([id]) => id);
      const weakRootIds = weakQueue.map((w) => w.rootId);

      const res = await fetch('/api/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goalText: text,
          persona: preferences.persona,
          year: preferences.year,
          masteryProbabilities: probs,
          solidConceptIds,
          weakRootIds,
        }),
      });

      const data = (await res.json()) as {
        track?: ReturnType<typeof buildCuratedTrack>;
        diagnostic?: string | null;
        error?: string;
      };

      if (!res.ok || !data.track) {
        showToast(data.error ?? 'Could not curate track.');
        return;
      }

      await setCuratedTrack(data.track);
      setStepsExpanded(true);
      if (data.diagnostic) setDiagnostic(data.diagnostic);
      setGoalInput('');
      showToast(`Adaptive track ready (${data.track.steps.length} steps)`);
    } catch {
      const offlineTrack = buildCuratedTrack({
        goalTitle: text,
        targetIds: ['grad-descent'],
        beliefs: masteryBeliefs,
        progress,
        persona: preferences.persona,
      });
      await setCuratedTrack(offlineTrack);
      setStepsExpanded(true);
      showToast(`Offline track ready (${offlineTrack.steps.length} steps)`);
    } finally {
      setCurating(false);
    }
  }

  function handlePresetClick(presetId: string) {
    const preset = CURATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const track = buildCuratedTrack({
      goalTitle: preset.goalTitle,
      targetIds: preset.targetIds,
      customTopics: preset.customTopics,
      beliefs: masteryBeliefs,
      progress,
      persona: preferences.persona,
    });
    void setCuratedTrack(track);
    setStepsExpanded(true);
  }

  const completedCount = curatedTrack?.steps.filter((s) => s.completed).length ?? 0;
  const totalSteps = curatedTrack?.steps.length ?? 0;
  const pct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
  const nextIncompleteStep = curatedTrack?.steps.find((s) => !s.completed) ?? curatedTrack?.steps[0];

  return (
    <div className="rounded-2xl glass-panel p-4 space-y-3">
      {/* Single Clean Goal Input + Scrollable Preset Strip */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleCurateFromPrompt(goalInput);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <div className="relative flex-1">
          <Sparkles
            className="w-4 h-4 text-[var(--accent)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="What do you want to master? (e.g., Transformers, LoRA, Backprop, Kalman Filter)…"
            aria-label="Enter study goal to curate an adaptive track"
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
          />
        </div>
        <button
          type="submit"
          disabled={curating || goalInput.trim().length < 2}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl tactile-cta disabled:opacity-45 text-xs font-medium shrink-0"
        >
          {curating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
              <span>Building…</span>
            </>
          ) : (
            <span>Build Path</span>
          )}
        </button>
      </form>

      {/* Horizontal Scroll Strip for Goal Tracks */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {CURATION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePresetClick(preset.id)}
              className="px-3 py-1 rounded-lg glass-pill hover:border-[var(--accent-border)] hover:text-[var(--accent)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap transition-colors duration-150 shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {curatedTrack && (
          <button
            type="button"
            onClick={() => {
              const prev = curatedTrack;
              void setCuratedTrack(null);
              showToast('Cleared active track', {
                label: 'Undo',
                onClick: () => void setCuratedTrack(prev),
              });
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-faint)] hover:text-[var(--crimson)] shrink-0"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
            <span>Clear</span>
          </button>
        )}
      </div>

      {diagnostic && (
        <div
          role="status"
          className="px-3 py-2 rounded-xl bg-[var(--amber-soft)] border border-[var(--amber-border)] text-xs text-[var(--text-primary)]"
        >
          {diagnostic}
        </div>
      )}

      {/* Horizontal Scrollable Active Track Strip (Never dumps a huge vertical table) */}
      {curatedTrack && curatedTrack.steps.length > 0 && (
        <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {curatedTrack.goalTitle}
              </span>
              <span className="font-mono text-[11px] text-[var(--sage)] shrink-0">
                {completedCount}/{totalSteps} ({pct}%)
              </span>
            </div>

            <div className="flex items-center gap-2">
              {nextIncompleteStep && (
                <Link
                  href={
                    nextIncompleteStep.isDynamic
                      ? `/topic/${nextIncompleteStep.conceptId}?focus=${nextIncompleteStep.focus}`
                      : `/concept/${nextIncompleteStep.conceptId}?focus=${nextIncompleteStep.focus}`
                  }
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl tactile-cta text-xs font-medium"
                >
                  <span>Continue: {nextIncompleteStep.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Link>
              )}
              <button
                type="button"
                onClick={() => setStepsExpanded((v) => !v)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl glass-pill text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <span>{stepsExpanded ? 'Hide' : 'Steps'}</span>
                {stepsExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          {stepsExpanded && (
            <div className="space-y-2">
              <div className="flex items-stretch gap-2.5 overflow-x-auto scroll-strip pb-1.5">
                {curatedTrack.steps.map((step, idx) => {
                  const href = step.isDynamic
                    ? `/topic/${step.conceptId}?focus=${step.focus}`
                    : `/concept/${step.conceptId}?focus=${step.focus}`;

                  return (
                    <div
                      key={step.id}
                      className={`min-w-[230px] max-w-[250px] p-3 rounded-xl border flex flex-col justify-between gap-2 shrink-0 ${
                        step.completed
                          ? 'bg-[var(--sage-soft)] border-[var(--sage-border)]'
                          : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          aria-pressed={step.completed}
                          aria-label={`Toggle ${step.title}`}
                          onClick={() =>
                            void setCuratedTrack(
                              toggleTrackStepComplete(curatedTrack, step.conceptId)
                            )
                          }
                          className={`w-4 h-4 mt-0.5 rounded border flex items-center justify-center shrink-0 ${
                            step.completed
                              ? 'bg-[var(--sage)] border-[var(--sage)] text-white'
                              : 'bg-[var(--surface-elevated)] border-[var(--border-strong)] text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={2} />
                        </button>
                        <Link
                          href={href}
                          className="text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] flex-1 leading-snug"
                        >
                          {idx + 1}. {step.title}
                        </Link>
                        <button
                          type="button"
                          aria-label={`Remove ${step.title}`}
                          onClick={() =>
                            void setCuratedTrack(removeTrackStep(curatedTrack, step.id))
                          }
                          className="text-[var(--text-faint)] hover:text-[var(--crimson)]"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                        <span className="truncate">{step.reason}</span>
                        <Link href={href} className="font-medium text-[var(--accent)] shrink-0 ml-2">
                          Open →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {curatedTrack.skippedMasteredIds.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] text-[var(--text-faint)]">
                  <span className="shrink-0">Auto-skipped mastered roots:</span>
                  {curatedTrack.skippedMasteredIds.map((sid) => {
                    const c = CONCEPT_MAP[sid];
                    if (!c) return null;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() =>
                          void setCuratedTrack(restoreSkippedPrerequisite(curatedTrack, sid))
                        }
                        className="px-2 py-0.5 rounded-md glass-pill text-[var(--text-secondary)] hover:text-[var(--accent)] shrink-0"
                      >
                        + {c.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
