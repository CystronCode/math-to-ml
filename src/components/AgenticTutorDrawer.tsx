'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Settings2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { Concept, LearnerMemoryProfile, TutorMessage, TutorProposedAction } from '@/lib/types';
import { usePortal } from '@/components/PortalProvider';
import { MathRichText } from '@/components/MathRichText';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getConceptLockState } from '@/lib/semesterLock';
import { buildCuratedTrack } from '@/lib/curationEngine';
import { clearTutorThread, loadTutorThread, saveTutorThread } from '@/lib/tutorStorage';

interface AgenticTutorDrawerProps {
  concept: Concept;
  open: boolean;
  onClose: () => void;
  simParams: Record<string, number>;
  onApplySimParams: (params: Record<string, number>) => Record<string, number>;
  onApplyPreset: (presetId: string) => Record<string, number>;
  pendingPrompt?: string | null;
  onConsumePendingPrompt?: () => void;
}

export function AgenticTutorDrawer({
  concept,
  open,
  onClose,
  simParams,
  onApplySimParams,
  onApplyPreset,
  pendingPrompt,
  onConsumePendingPrompt,
}: AgenticTutorDrawerProps) {
  const router = useRouter();
  const {
    user,
    preferences,
    progress,
    mistakes,
    weakQueue,
    learnerMemory,
    masteryBeliefs,
    curatedTrack,
    setCuratedTrack,
    isOnline,
    updateLearnerMemory,
    resetLearnerMemory,
    flagWeakPrerequisite,
    resolveWeakPrerequisite,
    openOutsideTopicRequest,
    showToast,
  } = usePortal();

  const [messages, setMessages] = useState<TutorMessage[]>(() => loadTutorThread(concept.id));
  const [input, setInput] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [undoMap, setUndoMap] = useState<Record<string, () => void>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (expanded) setExpanded(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, expanded, onClose]);

  useEffect(() => {
    saveTutorThread(concept.id, messages);
  }, [concept.id, messages]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  async function sendQuestion(rawText: string) {
    const q = rawText.trim();
    if (q.length < 2 || busy) return;

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const history = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 750),
      }));

      const res = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'tutor',
          conceptId: concept.id,
          mode: learnerMemory.preferredDepth || preferences.mode,
          question: q,
          history,
          learnerMemory,
          userContext: {
            displayName: preferences.displayName,
            year: preferences.year,
            goal: preferences.persona,
            solidConcepts: Object.entries(progress)
              .filter(([, s]) => s === 'solid')
              .map(([id]) => id),
            refreshConcepts: Object.entries(progress)
              .filter(([, s]) => s === 'refresh')
              .map(([id]) => id),
            weakRoots: weakQueue.map((w) => w.rootId),
            recentMistakes: mistakes.slice(0, 4).map((m) => m.thinkingError.slice(0, 140)),
            lastConceptId: concept.id,
          },
          simParams,
          weakRoots: weakQueue.slice(0, 6).map((w) => w.rootId),
        }),
      });

      const data = (await res.json()) as {
        answer?: string;
        actions?: TutorProposedAction[];
        toolTrace?: string[];
        diagnostic?: string | null;
        memoryHint?: string | null;
        fallbackUsed?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content: data.error ?? 'Could not reach the tutor right now. Try again shortly.',
            createdAt: new Date().toISOString(),
          },
        ]);
        return;
      }

      const assistantMsg: TutorMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer ?? 'No response returned.',
        actions: Array.isArray(data.actions) ? data.actions : [],
        toolTrace: Array.isArray(data.toolTrace) ? data.toolTrace : undefined,
        diagnostic: data.diagnostic ?? null,
        appliedActionIds: [],
        fallbackUsed: Boolean(data.fallbackUsed),
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (
        data.memoryHint &&
        !learnerMemory.recurringPatterns.includes(data.memoryHint)
      ) {
        await updateLearnerMemory({
          recurringPatterns: [data.memoryHint, ...learnerMemory.recurringPatterns].slice(0, 6),
        });
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            'Network request failed. Your 2D/3D simulations, hints, and concept guides still work offline.',
          fallbackUsed: true,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!open || !pendingPrompt || busy) return;
    const promptToSend = pendingPrompt;
    const timer = setTimeout(() => {
      void sendQuestion(promptToSend);
      onConsumePendingPrompt?.();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingPrompt]);

  async function applyAction(msgId: string, action: TutorProposedAction) {
    let undoFn: (() => void) | null = null;

    if (action.type === 'set_sim_params') {
      const prevParams = onApplySimParams(action.params);
      undoFn = () => {
        onApplySimParams(prevParams);
        showToast('Reverted simulation parameters');
      };
      showToast(`Applied: ${action.label}`);
    } else if (action.type === 'apply_preset') {
      const prevParams = onApplyPreset(action.presetId);
      undoFn = () => {
        onApplySimParams(prevParams);
        showToast('Reverted simulation preset');
      };
      showToast(`Applied: ${action.label}`);
    } else if (action.type === 'flag_weak_root') {
      await flagWeakPrerequisite(concept.id, action.rootId, 'AI Tutor Diagnosis');
      undoFn = () => {
        void resolveWeakPrerequisite(action.rootId);
        showToast('Removed flagged math root');
      };
      showToast(`Flagged ${CONCEPT_MAP[action.rootId]?.title ?? action.rootId} for review`);
    } else if (action.type === 'jump_to_prereq') {
      const target = CONCEPT_MAP[action.conceptId];
      if (target) {
        const lockState = getConceptLockState(target, CONCEPTS, progress, {
          isAdmin: user?.role === 'admin',
          stageYear: preferences.year,
        });
        if (lockState.locked) {
          showToast(lockState.reason);
          return;
        }
      }
      router.push(`/concept/${action.conceptId}`);
      return;
    } else if (action.type === 'open_bridge_card') {
      openOutsideTopicRequest(action.topic);
      return;
    } else if (action.type === 'open_dynamic_topic') {
      router.push(`/topic/${action.slug}`);
      return;
    } else if (action.type === 'curate_study_track') {
      const prevTrack = curatedTrack;
      const newTrack = buildCuratedTrack({
        goalTitle: action.goalTitle,
        targetIds: action.conceptIds,
        customTopics: action.customTopics,
        beliefs: masteryBeliefs,
        progress,
        persona: preferences.persona,
      });
      await setCuratedTrack(newTrack);
      undoFn = () => {
        void setCuratedTrack(prevTrack);
        showToast('Reverted study track');
      };
      showToast(`Activated "${newTrack.goalTitle}" on Map`);
    }

    if (undoFn) {
      setUndoMap((prev) => ({ ...prev, [action.id]: undoFn! }));
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, appliedActionIds: [...(m.appliedActionIds ?? []), action.id] }
          : m
      )
    );
  }

  function undoAction(msgId: string, actionId: string) {
    const fn = undoMap[actionId];
    if (fn) fn();
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              appliedActionIds: (m.appliedActionIds ?? []).filter((id) => id !== actionId),
            }
          : m
      )
    );
  }

  if (!open) return null;

  const quickPrompts = [
    `Where is ${concept.title} used in real ML models and what breaks without it?`,
    `Walk me through what happens behind the library code line by line.`,
    `Give me a simulation parameter experiment to see a failure mode.`,
  ];

  const agenticChips = [
    { label: 'Quiz me', prompt: `Give me 1 quick conceptual question on ${concept.title} to test my intuition, wait for my answer.` },
    { label: 'Break the visual', prompt: `Suggest a simulation preset or parameter change to show a failure mode of ${concept.title}.` },
    { label: 'Line-by-line code', prompt: `Trace the NumPy code for ${concept.title} line by line.` },
    { label: 'Simpler analogy', prompt: `Explain ${concept.title} with a simpler everyday analogy.` },
  ];

  return (
    <>
      {expanded && (
        <div
          aria-hidden="true"
          onClick={() => setExpanded(false)}
          className="fixed inset-0 z-40 bg-slate-950/20"
        />
      )}
      <aside
        aria-label="Math-to-ML Study Tutor"
        className={
          expanded
            ? 'popover-enter fixed inset-4 sm:inset-6 lg:inset-y-8 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 lg:w-[min(820px,92vw)] z-50 flex flex-col rounded-xl bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl overflow-hidden'
            : 'popover-enter fixed top-14 md:top-0 right-0 bottom-0 z-50 w-[400px] max-w-[100vw] flex flex-col bg-[var(--surface-elevated)] backdrop-blur-xl border-l border-[var(--border-strong)] shadow-2xl overflow-hidden'
        }
      >
        {/* Unified Drawer Header */}
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
              AI Study Tutor
            </div>
            <div className="text-[11px] text-[var(--text-faint)] truncate">
              {isOnline ? 'LaTeX · Reversible simulation actions' : 'Offline local helper'}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMemoryOpen((s) => !s)}
              aria-expanded={memoryOpen}
              title="Tutor Style Memory"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors duration-150 ${
                memoryOpen
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Memory</span>
            </button>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-label={expanded ? 'Collapse AI Tutor' : 'Expand AI Tutor'}
              title={expanded ? 'Collapse sidebar (Esc)' : 'Expand view'}
              className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
            >
              {expanded ? (
                <Minimize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                onClose();
              }}
              aria-label="Close AI Tutor drawer"
              className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Editable Style Memory Panel */}
        {memoryOpen && (
          <div className="p-4 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--text-primary)]">
                What the Tutor Remembers About Your Style
              </span>
              <button
                type="button"
                onClick={() => void resetLearnerMemory()}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--crimson)] hover:underline font-medium"
              >
                <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="block text-[11px] font-medium text-[var(--text-secondary)]">Depth</span>
                <select
                  value={learnerMemory.preferredDepth}
                  onChange={(e) =>
                    void updateLearnerMemory({
                      preferredDepth: e.target.value as LearnerMemoryProfile['preferredDepth'],
                    })
                  }
                  className="w-full h-8 px-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
                >
                  <option value="intuition">Plain Intuition</option>
                  <option value="balanced">Balanced Math + ML</option>
                  <option value="exam">Formal Derivation</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-medium text-[var(--text-secondary)]">Analogy style</span>
                <select
                  value={learnerMemory.analogyDomain}
                  onChange={(e) =>
                    void updateLearnerMemory({
                      analogyDomain: e.target.value as LearnerMemoryProfile['analogyDomain'],
                    })
                  }
                  className="w-full h-8 px-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
                >
                  <option value="visual_geometry">Visual Geometry</option>
                  <option value="code_first">Code &amp; Arrays First</option>
                  <option value="everyday_realworld">Real-World Analogies</option>
                  <option value="formal_proof">Rigorous Proof</option>
                </select>
              </label>
            </div>

            {learnerMemory.recurringPatterns.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-[var(--text-secondary)]">Observed patterns</div>
                <div className="flex flex-wrap gap-1.5">
                  {learnerMemory.recurringPatterns.map((pat) => (
                    <span
                      key={pat}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-primary)]"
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
        )}

        {/* Messages Feed */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Ask about{' '}
                <strong className="font-medium text-[var(--text-primary)]">{concept.title}</strong>,
                verify a derivation, or request a simulation experiment. Suggested parameter changes
                always wait for your click.
              </p>
              <div className="space-y-2">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => void sendQuestion(qp)}
                    className="w-full text-left px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 hover:border-[var(--accent-border)] text-xs text-[var(--text-primary)] transition-colors duration-150"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg p-3 text-xs leading-relaxed space-y-2 ${
                  msg.role === 'user'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] ml-8'
                    : 'bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] mr-2'
                }`}
              >
                <div className="whitespace-pre-wrap">
                  {msg.role === 'user' ? msg.content : <MathRichText text={msg.content} />}
                </div>
                {msg.toolTrace && msg.toolTrace.length > 0 && (
                  <details className="text-[11px] text-[var(--text-secondary)] border-t border-[var(--border-hairline)] pt-2">
                    <summary className="cursor-pointer font-mono hover:text-[var(--text-primary)]">
                      Trace ({msg.toolTrace.length} {msg.toolTrace.length === 1 ? 'step' : 'steps'})
                    </summary>
                    <ul className="mt-1.5 space-y-1 pl-3 list-disc font-mono">
                      {msg.toolTrace.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </details>
                )}

                {msg.diagnostic && (
                  <div className="p-2 rounded bg-[var(--amber-soft)] border border-[var(--amber-border)] text-[11px] text-[var(--text-primary)]">
                    <strong className="font-medium text-[var(--amber)]">Provider note:</strong>{' '}
                    {msg.diagnostic}
                  </div>
                )}
                {msg.fallbackUsed && !msg.diagnostic && (
                  <div className="text-[10px] font-mono text-[var(--amber)]">
                    Local study helper response
                  </div>
                )}

                {msg.actions && msg.actions.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                    {msg.actions.map((act) => {
                      const isApplied = msg.appliedActionIds?.includes(act.id);
                      return (
                        <div
                          key={act.id}
                          className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--text-primary)] truncate">
                              {act.label}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {act.reason}
                            </div>
                          </div>
                          {isApplied ? (
                            <button
                              type="button"
                              onClick={() => undoAction(msg.id, act.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] shrink-0"
                            >
                              <Undo2 className="w-3 h-3" strokeWidth={1.75} />
                              Undo
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void applyAction(msg.id, act)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md tactile-cta text-xs font-medium shrink-0"
                            >
                              <Check className="w-3 h-3" strokeWidth={1.75} />
                              Apply
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}

          {busy && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" strokeWidth={1.75} />
              <span>Drafting response…</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="p-3 border-t border-[var(--border-hairline)] bg-[var(--surface)] space-y-2"
        >
          {messages.length > 0 && !busy && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {agenticChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => void sendQuestion(chip.prompt)}
                  className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0 transition-colors duration-150"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a doubt or share your approach…"
              aria-label="Ask AI Study Tutor"
              maxLength={600}
              className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
            />
            <button
              type="submit"
              disabled={busy || input.trim().length < 2}
              aria-label="Send question"
              className="h-9 px-3 rounded-lg tactile-cta disabled:opacity-45 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Ask</span>
            </button>
          </div>
          {messages.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  clearTutorThread(concept.id);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-faint)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                Clear thread
              </button>
            </div>
          )}
        </form>
      </aside>
    </>
  );
}
