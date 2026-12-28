'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { usePortal } from '@/components/PortalProvider';
import { MathRichText } from '@/components/MathRichText';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getConceptLockState } from '@/lib/semesterLock';
import { buildCuratedTrack } from '@/lib/curationEngine';
import { clearTutorThread, loadTutorThread, saveTutorThread } from '@/lib/tutorStorage';
import type { TutorMessage, TutorProposedAction, TutorQuickReply } from '@/lib/types';

const THREAD_KEY = 'global-advisor';

export function GlobalAdvisorDrawer() {
  const router = useRouter();
  const {
    user,
    preferences,
    progress,
    weakQueue,
    mistakes,
    learnerMemory,
    masteryBeliefs,
    curatedTrack,
    setCuratedTrack,
    isOnline,
    openOutsideTopicRequest,
    showToast,
  } = usePortal();

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<TutorMessage[]>(() => loadTutorThread(THREAD_KEY));
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const seqRef = useRef(1);

  useEffect(() => {
    saveTutorThread(THREAD_KEY, messages);
  }, [messages]);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, busy, open]);

  useEffect(() => {
    const onToggle = () => setOpen((prev) => !prev);
    window.addEventListener('mathtoml:toggle-advisor', onToggle);
    return () => window.removeEventListener('mathtoml:toggle-advisor', onToggle);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (expanded) setExpanded(false);
      else setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, expanded]);

  const userContext = useMemo(() => {
    const solidConcepts = Object.entries(progress)
      .filter(([, s]) => s === 'solid')
      .map(([id]) => id);
    const refreshConcepts = Object.entries(progress)
      .filter(([, s]) => s === 'refresh')
      .map(([id]) => id);
    return {
      displayName: preferences.displayName,
      year: preferences.year,
      goal: preferences.persona,
      solidConcepts,
      refreshConcepts,
      weakRoots: weakQueue.map((w) => w.rootId),
      recentMistakes: mistakes.slice(0, 4).map((m) => m.thinkingError.slice(0, 140)),
      lastConceptId: preferences.lastConceptId ?? null,
    };
  }, [preferences, progress, weakQueue, mistakes]);

  const sendQuestion = React.useCallback(
    async (rawText: string) => {
      const q = rawText.trim();
      if (q.length < 2 || busy) return;

      const stamp = new Date().toISOString();
      const seq = seqRef.current++;
      const userMsg: TutorMessage = {
        id: `u-${seq}-${stamp}`,
        role: 'user',
        content: q,
        createdAt: stamp,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setBusy(true);

      try {
        const history = messages.slice(-10).map((m) => ({
          role: m.role,
          content: m.content.slice(0, 750),
        }));

        const res = await fetch('/api/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            intent: 'advisor',
            mode: learnerMemory.preferredDepth || preferences.mode,
            question: q,
            history,
            learnerMemory,
            userContext,
            weakRoots: userContext.weakRoots,
          }),
        });

        const data = (await res.json()) as {
          answer?: string;
          actions?: TutorProposedAction[];
          quickReplies?: TutorQuickReply[];
          toolTrace?: string[];
          diagnostic?: string | null;
          fallbackUsed?: boolean;
          blockedByGuardrail?: boolean;
          error?: string;
        };

        const replyStamp = new Date().toISOString();
        const replySeq = seqRef.current++;

        if (!res.ok) {
          setMessages((prev) => [
            ...prev,
            {
              id: `e-${replySeq}`,
              role: 'assistant',
              content: data.error ?? 'Could not reach the Study Advisor right now.',
              createdAt: replyStamp,
            },
          ]);
          return;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${replySeq}`,
            role: 'assistant',
            content: data.answer ?? 'No response returned.',
            actions: Array.isArray(data.actions) ? data.actions : [],
            quickReplies: Array.isArray(data.quickReplies) ? data.quickReplies : [],
            toolTrace: Array.isArray(data.toolTrace) ? data.toolTrace : undefined,
            diagnostic: data.diagnostic ?? null,
            fallbackUsed: Boolean(data.fallbackUsed),
            blockedByGuardrail: Boolean(data.blockedByGuardrail),
            createdAt: replyStamp,
          },
        ]);
      } catch {
        const errSeq = seqRef.current++;
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${errSeq}`,
            role: 'assistant',
            content:
              'Network request failed. Your saved conversation history remains stored locally in this browser.',
            fallbackUsed: true,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [busy, messages, learnerMemory, preferences.mode, userContext]
  );

  function handleAction(action: TutorProposedAction) {
    if (action.type === 'jump_to_prereq') {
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
      setOpen(false);
      router.push(`/concept/${action.conceptId}`);
    } else if (action.type === 'open_bridge_card') {
      setOpen(false);
      openOutsideTopicRequest(action.topic);
    } else if (action.type === 'open_dynamic_topic') {
      setOpen(false);
      router.push(`/topic/${action.slug}`);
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
      void setCuratedTrack(newTrack);
      setOpen(false);
      router.push('/map');
      showToast(`Activated "${newTrack.goalTitle}" (${newTrack.steps.length} steps)`, {
        label: 'Undo',
        onClick: () => void setCuratedTrack(prevTrack),
      });
    }
  }

  if (!open) return null;

  return (
    <>
      {expanded && (
        <div
          aria-hidden="true"
          onClick={() => setExpanded(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px]"
        />
      )}
      <aside
        aria-label="Global Math-to-AI Study Advisor"
        className={
          expanded
            ? 'popover-enter fixed inset-4 sm:inset-6 lg:inset-y-8 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 lg:w-[min(820px,92vw)] z-50 flex flex-col rounded-xl bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl overflow-hidden print:hidden'
            : 'popover-enter fixed top-14 md:top-0 right-0 bottom-0 z-50 w-[400px] max-w-[100vw] flex flex-col glass-panel border-y-0 border-r-0 shadow-2xl overflow-hidden print:hidden'
        }
      >
        {/* Unified Drawer Header */}
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Study Advisor
            </div>
            <div className="text-[11px] text-[var(--text-faint)] truncate">
              {isOnline
                ? 'Progress-aware · Saved locally'
                : 'Offline mode · Local advisor'}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  clearTutorThread(THREAD_KEY);
                }}
                title="Clear conversation"
                aria-label="Clear saved conversation"
                className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-label={expanded ? 'Dock Study Advisor' : 'Expand Study Advisor'}
              title={expanded ? 'Dock sidebar' : 'Expand view'}
              className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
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
                setOpen(false);
              }}
              aria-label="Close Study Advisor"
              className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Clean Messages Area — zero starter prompt stack or status header noise */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="rounded-lg bg-[var(--surface-subtle)]/60 border border-[var(--border-hairline)] p-4 space-y-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
              <p>
                Ask where to start, what to strengthen first, or how Sem 1–7 math builds toward an AI goal.
              </p>
              <p className="text-[11px] text-[var(--text-faint)]">
                Broad questions automatically include guided option buttons inside my reply.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isLatestAssistant =
                idx === messages.length - 1 && msg.role === 'assistant' && !busy;
              return (
                <div
                  key={msg.id}
                  className={`rounded-lg p-3 text-xs leading-relaxed space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] ml-8'
                      : msg.blockedByGuardrail
                        ? 'bg-[var(--amber-soft)] border border-[var(--amber-border)] text-[var(--text-primary)] mr-2'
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
                      Graph-curated local response
                    </div>
                  )}

                  {isLatestAssistant && msg.quickReplies && msg.quickReplies.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap gap-1.5">
                      {msg.quickReplies.map((qr) => (
                        <button
                          key={qr.id}
                          type="button"
                          onClick={() => void sendQuestion(qr.prompt)}
                          className="px-2.5 py-1 rounded-md border border-[var(--accent-border)] bg-[var(--surface)] hover:bg-[var(--accent-soft)] text-[11px] font-medium text-[var(--accent)] transition-colors duration-150"
                        >
                          {qr.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                      {msg.actions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => handleAction(act)}
                          className="w-full p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] hover:border-[var(--accent-border)] flex items-center justify-between gap-2 text-left transition-colors duration-150"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--text-primary)] truncate">
                              {act.label}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate">
                              {act.reason}
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.75} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
          {busy && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" strokeWidth={1.75} />
              <span>Checking your progress…</span>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="p-3 border-t border-[var(--border-hairline)] bg-[var(--surface)] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask where to start or any math/AI doubt…"
            aria-label="Ask Math-to-AI Study Advisor"
            maxLength={800}
            className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
          />
          <button
            type="submit"
            disabled={busy || input.trim().length < 2}
            aria-label="Send question"
            className="h-9 px-3 rounded-lg tactile-cta disabled:opacity-45 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </form>
      </aside>
    </>
  );
}
