'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Brain,
  Check,
  Loader2,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { Concept, LearnerMemoryProfile, TutorMessage, TutorProposedAction } from '@/lib/types';
import { usePortal } from '@/components/PortalProvider';
import { MathRichText } from '@/components/MathRichText';
import { CONCEPT_MAP } from '@/data/concepts';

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
    preferences,
    weakQueue,
    learnerMemory,
    isOnline,
    updateLearnerMemory,
    resetLearnerMemory,
    flagWeakPrerequisite,
    resolveWeakPrerequisite,
    openOutsideTopicRequest,
    showToast,
  } = usePortal();

  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [undoMap, setUndoMap] = useState<Record<string, () => void>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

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
          simParams,
          weakRoots: weakQueue.slice(0, 6).map((w) => w.rootId),
        }),
      });

      const data = (await res.json()) as {
        answer?: string;
        actions?: TutorProposedAction[];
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
      router.push(`/concept/${action.conceptId}`);
      return;
    } else if (action.type === 'open_bridge_card') {
      openOutsideTopicRequest(action.topic);
      return;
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

  return (
    <aside
      aria-label="Agentic Math-to-ML Tutor"
      className="fixed inset-x-0 bottom-0 z-40 h-[78dvh] lg:static lg:h-auto lg:min-h-[600px] lg:max-h-[calc(100dvh-116px)] lg:sticky lg:top-[84px] flex flex-col rounded-t-2xl lg:rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] shadow-2xl lg:shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--text-primary)] truncate">
              AI Study Tutor
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate">
              {isOnline ? 'Remembers your style · Apply/Undo actions' : 'Offline local helper'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMemoryOpen((s) => !s)}
            aria-expanded={memoryOpen}
            title="View or edit Tutor Style Memory"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-semibold transition ${
              memoryOpen
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Memory</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Tutor drawer"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Editable Learner Style Memory Panel */}
      {memoryOpen && (
        <div className="p-3.5 border-b border-[var(--border-hairline)] bg-blue-50/60 dark:bg-blue-950/30 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
              <Brain className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              What the Tutor Remembers About Your Style
            </span>
            <button
              type="button"
              onClick={() => void resetLearnerMemory()}
              className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline font-semibold"
            >
              <Trash2 className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="block font-semibold text-[var(--text-secondary)]">Depth</span>
              <select
                value={learnerMemory.preferredDepth}
                onChange={(e) =>
                  void updateLearnerMemory({
                    preferredDepth: e.target.value as LearnerMemoryProfile['preferredDepth'],
                  })
                }
                className="w-full px-2 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
              >
                <option value="intuition">Plain Intuition</option>
                <option value="balanced">Balanced Math + ML</option>
                <option value="exam">Formal Derivation</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="block font-semibold text-[var(--text-secondary)]">Analogy Style</span>
              <select
                value={learnerMemory.analogyDomain}
                onChange={(e) =>
                  void updateLearnerMemory({
                    analogyDomain: e.target.value as LearnerMemoryProfile['analogyDomain'],
                  })
                }
                className="w-full px-2 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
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
              <div className="font-semibold text-[var(--text-secondary)]">Observed Patterns</div>
              <div className="flex flex-wrap gap-1.5">
                {learnerMemory.recurringPatterns.map((pat) => (
                  <span
                    key={pat}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-primary)]"
                  >
                    <span>{pat}</span>
                    <button
                      type="button"
                      aria-label={`Remove pattern ${pat}`}
                      onClick={() =>
                        void updateLearnerMemory({
                          recurringPatterns: learnerMemory.recurringPatterns.filter((p) => p !== pat),
                        })
                      }
                      className="text-[var(--text-secondary)] hover:text-rose-600"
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
              Ask any follow-up about <strong className="text-[var(--text-primary)]">{concept.title}</strong>,
              share your own derivation to verify, or ask for a live simulation experiment. Proposed
              actions always wait for your click.
            </p>
            <div className="space-y-1.5">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void sendQuestion(qp)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-blue-500 text-xs text-[var(--text-primary)] transition"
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
              className={`rounded-xl p-3 text-xs leading-relaxed space-y-2 ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white ml-6'
                  : 'bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] mr-2'
              }`}
            >
              <div className="whitespace-pre-wrap">
                {msg.role === 'user' ? msg.content : <MathRichText text={msg.content} />}
              </div>

              {msg.fallbackUsed && (
                <div className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                  Local study helper response
                </div>
              )}

              {/* Explicit Propose-Then-Confirm Action Cards */}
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
                          <div className="font-semibold text-[var(--text-primary)] truncate">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-primary)] shrink-0"
                          >
                            <Undo2 className="w-3 h-3" />
                            Undo
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void applyAction(msg.id, act)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 transition"
                          >
                            <Check className="w-3 h-3" />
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
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
            <span>Thinking with your study profile…</span>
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
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a doubt or share your approach…"
            aria-label="Ask AI Study Tutor"
            maxLength={600}
            className="flex-1 h-10 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus-visible:ring-2 focus-visible:ring-blue-500"
          />
          <button
            type="submit"
            disabled={busy || input.trim().length < 2}
            aria-label="Send question"
            className="h-10 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </div>
        {messages.length > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="w-3 h-3" />
              Clear thread
            </button>
          </div>
        )}
      </form>
    </aside>
  );
}
