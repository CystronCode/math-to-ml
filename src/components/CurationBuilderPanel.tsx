'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getConceptLockState } from '@/lib/semesterLock';
import {
  buildCuratedTrack,
  CURATION_PRESETS,
  removeTrackStep,
  reorderTrackStep,
  restoreSkippedPrerequisite,
  setTrackStepFocus,
  toggleTrackStepComplete,
} from '@/lib/curationEngine';
import { getMasteryProbability } from '@/lib/masteryModel';
import { usePortal } from '@/components/PortalProvider';
import type { StepFocus } from '@/lib/types';

const FOCUS_LABELS: Record<StepFocus, string> = {
  intuition_analogy: 'Intuition',
  lab_mission: 'Lab Mission',
  code_xray: 'Code X-Ray',
  derivation_check: 'Derivation',
};

export function CurationBuilderPanel({ onClose }: { onClose?: () => void } = {}) {
  const {
    user,
    preferences,
    progress,
    weakQueue,
    masteryBeliefs,
    curatedTrack,
    setCuratedTrack,
    showToast,
  } = usePortal();
  const isAdmin = user?.role === 'admin';

  const [goalInput, setGoalInput] = useState('');
  const [curating, setCurating] = useState(false);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
  const [stepsExpanded, setStepsExpanded] = useState(Boolean(curatedTrack?.steps.length));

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
    <div className="rounded-xl glass-panel p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
          <span>Study Path</span>
        </div>
        <div className="flex items-center gap-3">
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
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-faint)] hover:text-[var(--crimson)] transition-colors"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
              <span>Clear</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-[11px] font-medium text-[var(--text-faint)] hover:text-[var(--text-primary)] transition-colors"
            >
              Hide
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleCurateFromPrompt(goalInput);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          type="text"
          value={goalInput}
          onChange={(e) => setGoalInput(e.target.value)}
          placeholder="What do you want to master? (e.g., Transformers, LoRA, Backprop, Kalman Filter)…"
          aria-label="Enter study goal to curate an adaptive track"
          className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs sm:text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
        />
        <button
          type="submit"
          disabled={curating || goalInput.trim().length < 2}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg tactile-cta disabled:opacity-45 text-xs font-medium shrink-0"
        >
          {curating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
              <span>Building…</span>
            </>
          ) : (
            <span>Build</span>
          )}
        </button>
      </form>

      {/* Wrapping Preset Chips — zero horizontal clipping */}
      <div className="flex flex-wrap items-center gap-1.5 py-0.5">
        {CURATION_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            title={preset.summary}
            onClick={() => handlePresetClick(preset.id)}
            className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap transition-colors duration-150 shrink-0"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {diagnostic && (
        <div
          role="status"
          className="px-3 py-2 rounded-lg bg-[var(--amber-soft)] border border-[var(--amber-border)] text-xs text-[var(--text-primary)]"
        >
          {diagnostic}
        </div>
      )}

      {/* Active Study Track */}
      {curatedTrack && curatedTrack.steps.length > 0 && (
        <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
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
              {nextIncompleteStep && (() => {
                const target = !nextIncompleteStep.isDynamic
                  ? CONCEPT_MAP[nextIncompleteStep.conceptId]
                  : null;
                const lockState = target
                  ? getConceptLockState(target, CONCEPTS, progress, {
                      isAdmin,
                      stageYear: preferences.year,
                    })
                  : null;
                if (lockState?.locked) {
                  return (
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-faint)] text-xs font-medium">
                      <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>Finish Sem {lockState.blockingSem}</span>
                    </span>
                  );
                }
                return (
                  <Link
                    href={
                      nextIncompleteStep.isDynamic
                        ? `/topic/${nextIncompleteStep.conceptId}?focus=${nextIncompleteStep.focus}`
                        : `/concept/${nextIncompleteStep.conceptId}?focus=${nextIncompleteStep.focus}`
                    }
                    title={`Continue: ${nextIncompleteStep.title}`}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg tactile-cta text-xs font-medium"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  </Link>
                );
              })()}
              <button
                type="button"
                aria-expanded={stepsExpanded}
                onClick={() => setStepsExpanded((v) => !v)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {curatedTrack.steps.map((step, idx) => {
                  const href = step.isDynamic
                    ? `/topic/${step.conceptId}?focus=${step.focus}`
                    : `/concept/${step.conceptId}?focus=${step.focus}`;
                  const target = !step.isDynamic ? CONCEPT_MAP[step.conceptId] : null;
                  const stepLock = target
                    ? getConceptLockState(target, CONCEPTS, progress, {
                        isAdmin,
                        stageYear: preferences.year,
                      })
                    : null;
                  const isStepLocked = Boolean(stepLock?.locked);

                  return (
                    <div
                      key={step.id}
                      className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 transition-colors ${
                        step.completed
                          ? 'bg-[var(--sage-soft)] border-[var(--sage-border)]'
                          : isStepLocked
                            ? 'bg-[var(--surface-subtle)]/50 border-dashed border-[var(--border-strong)] opacity-75'
                            : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          disabled={isStepLocked}
                          aria-pressed={step.completed}
                          aria-label={`Mark ${step.title} complete`}
                          onClick={() =>
                            void setCuratedTrack(
                              toggleTrackStepComplete(curatedTrack, step.conceptId)
                            )
                          }
                          className={`w-4 h-4 mt-0.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            step.completed
                              ? 'bg-[var(--sage)] border-[var(--sage)] text-white'
                              : 'bg-[var(--surface)] border-[var(--border-strong)] text-transparent disabled:opacity-50'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        </button>
                        {isStepLocked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] flex-1 leading-snug">
                            <Lock className="w-3 h-3 text-[var(--text-faint)] shrink-0" strokeWidth={1.75} />
                            <span>
                              <span className="font-mono text-[var(--text-faint)] mr-1">{idx + 1}.</span>
                              {step.title}
                            </span>
                          </span>
                        ) : (
                          <Link
                            href={href}
                            className="text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent)] flex-1 leading-snug"
                          >
                            <span className="font-mono text-[var(--text-faint)] mr-1">{idx + 1}.</span>
                            {step.title}
                          </Link>
                        )}
                        <button
                          type="button"
                          aria-label={`Remove ${step.title}`}
                          onClick={() =>
                            void setCuratedTrack(removeTrackStep(curatedTrack, step.id))
                          }
                          className="p-0.5 text-[var(--text-faint)] hover:text-[var(--crimson)] transition-colors"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                        </button>
                      </div>

                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {step.sem ? `Sem ${step.sem}` : 'Dynamic'}
                        {step.domain ? ` · ${step.domain}` : ''}
                      </p>

                      {/* Previously unexposed controls: reorder step & switch focus mode */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
                        <select
                          aria-label={`Focus mode for ${step.title}`}
                          value={step.focus}
                          onChange={(e) =>
                            void setCuratedTrack(
                              setTrackStepFocus(curatedTrack, step.id, e.target.value as StepFocus)
                            )
                          }
                          className="h-6 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--surface)] text-[10px] font-medium text-[var(--text-secondary)]"
                        >
                          {(Object.keys(FOCUS_LABELS) as StepFocus[]).map((k) => (
                            <option key={k} value={k}>
                              {FOCUS_LABELS[k]}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Move ${step.title} earlier`}
                            title="Move earlier"
                            onClick={() =>
                              void setCuratedTrack(reorderTrackStep(curatedTrack, step.id, 'up'))
                            }
                            className="p-1 rounded border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                          >
                            <ArrowLeft className="w-3 h-3" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === curatedTrack.steps.length - 1}
                            aria-label={`Move ${step.title} later`}
                            title="Move later"
                            onClick={() =>
                              void setCuratedTrack(reorderTrackStep(curatedTrack, step.id, 'down'))
                            }
                            className="p-1 rounded border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                          >
                            <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {curatedTrack.skippedMasteredIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-faint)]">
                  <span>Auto-skipped mastered roots:</span>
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
                        className="px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent-border)] transition-colors"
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
