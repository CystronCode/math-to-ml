'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  MessageSquare,
  X,
} from 'lucide-react';
import {
  CONCEPT_MAP,
  CONCEPTS,
  getPracticeForConcept,
  getQuizForConcept,
  getSymbolsForConcept,
  isSafeHttpsUrl,
  POWERS_MAP,
  supports3DVisualizer,
} from '@/data/concepts';
import { clampSimParams, getDefaultSimParams, SIMULATION_SPECS } from '@/lib/simulations';
import { usePortal } from '@/components/PortalProvider';
import { EquationCodeXRay } from '@/components/EquationCodeXRay';
import { CanvasVisualizer } from '@/components/CanvasVisualizer';
import { AgenticTutorDrawer } from '@/components/AgenticTutorDrawer';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';
import { noteSchema } from '@/lib/validation';
import type { Concept, ExplanationMode, MasteryStatus, SelfLevel } from '@/lib/types';

// Lazy-load Three.js strictly when a student switches to a supported 3D scene
const ThreeMathVisualizer = dynamic(
  () => import('@/components/ThreeMathVisualizer').then((mod) => mod.ThreeMathVisualizer),
  {
    ssr: false,
    loading: () => (
      <div className="h-[285px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex items-center justify-center text-xs text-[var(--text-secondary)]">
        Loading 3D scene…
      </div>
    ),
  }
);

function getReadinessProfile(level: SelfLevel, score: number) {
  if (level === 'beginner') {
    return score <= 2
      ? { label: 'Foundations Focus', hideFormal: true, mode: 'intuition' as ExplanationMode }
      : { label: 'Bridge Ready', hideFormal: false, mode: 'balanced' as ExplanationMode };
  }
  if (level === 'intermediate') {
    return { label: 'Balanced Builder', hideFormal: false, mode: 'balanced' as ExplanationMode };
  }
  return { label: 'Formal & Exam Ready', hideFormal: false, mode: 'exam' as ExplanationMode };
}

export function BridgeWorkspace({ concept }: { concept: Concept }) {
  const {
    preferences,
    progress,
    mistakes,
    caliberAttempts,
    notes,
    updatePreferences,
    setConceptStatus,
    flagWeakPrerequisite,
    recordMistake,
    resolveMistake,
    saveCaliberAttempt,
    saveConceptNote,
    showToast,
  } = usePortal();

  const existingReadiness = caliberAttempts[concept.id];
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [selfLevel, setSelfLevel] = useState<SelfLevel>('intermediate');
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(1);
  const [lessonMode, setLessonMode] = useState<ExplanationMode>(preferences.mode);
  const [vizDim, setVizDim] = useState<'2d' | '3d'>('2d');
  const [simParams, setSimParams] = useState<Record<string, number>>(() =>
    getDefaultSimParams(concept.vizType)
  );
  const [tutorOpen, setTutorOpen] = useState(false);
  const [pendingTutorPrompt, setPendingTutorPrompt] = useState<string | null>(null);

  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [practiceInput, setPracticeInput] = useState('');
  const [noteDraft, setNoteDraft] = useState(notes[concept.id]?.body ?? '');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);

  const can3D = supports3DVisualizer(concept);
  const quiz = useMemo(() => getQuizForConcept(concept), [concept]);
  const symbols = useMemo(() => getSymbolsForConcept(concept), [concept]);
  const practice = useMemo(() => getPracticeForConcept(concept), [concept]);

  const conceptMistakes = useMemo(
    () => mistakes.filter((m) => m.conceptId === concept.id),
    [mistakes, concept.id]
  );

  const downstreamIds = useMemo(() => POWERS_MAP[concept.id] ?? [], [concept.id]);
  const nextConcept = useMemo(() => {
    if (downstreamIds[0] && CONCEPT_MAP[downstreamIds[0]]) {
      return CONCEPT_MAP[downstreamIds[0]];
    }
    const idx = CONCEPTS.findIndex((c) => c.id === concept.id);
    return CONCEPTS[(idx + 1) % CONCEPTS.length];
  }, [concept.id, downstreamIds]);

  // Update last visited concept only when changed
  useEffect(() => {
    if (preferences.lastConceptId !== concept.id) {
      void updatePreferences({ lastConceptId: concept.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [concept.id]);

  // Escape closes Readiness modal
  useEffect(() => {
    if (!readinessOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReadinessOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readinessOpen]);

  const handleApplySimParams = useCallback(
    (partial: Record<string, number>) => {
      let previous = simParams;
      setSimParams((cur) => {
        previous = cur;
        return clampSimParams(concept.vizType, partial, cur);
      });
      setActiveTab(1);
      return previous;
    },
    [concept.vizType, simParams]
  );

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      const spec = SIMULATION_SPECS[concept.vizType];
      const preset = spec.presets.find((p) => p.id === presetId);
      if (!preset) return simParams;
      return handleApplySimParams(preset.values);
    },
    [concept.vizType, handleApplySimParams, simParams]
  );

  async function handleSubmitReadiness() {
    let score = 0;
    for (let i = 0; i < quiz.length; i++) {
      const q = quiz[i];
      const chosen = quizAnswers[i];
      if (chosen === q.ans) {
        score++;
      } else if (chosen !== undefined) {
        await flagWeakPrerequisite(concept.id, q.rootId, 'Readiness Check');
        await recordMistake({
          conceptId: concept.id,
          rootId: q.rootId,
          question: q.q,
          chosenOption: q.opts[chosen] ?? 'Skipped',
          correctOption: q.opts[q.ans] ?? '',
          thinkingError: q.explain,
          probableAssumption:
            q.probableAssumption ??
            'A prerequisite assumption was applied without checking the boundary condition.',
        });
      }
    }
    const profile = getReadinessProfile(selfLevel, score);
    setLessonMode(profile.mode);
    await saveCaliberAttempt({
      conceptId: concept.id,
      selfLevel,
      score,
      total: quiz.length,
      tierLabel: profile.label,
      completedAt: new Date().toISOString(),
    });
    setQuizSubmitted(true);
    showToast(`Readiness recorded: ${score}/${quiz.length} (${profile.label})`);
  }

  async function handleToggleMastery(target: MasteryStatus) {
    const prev = progress[concept.id] ?? null;
    const next = prev === target ? null : target;
    await setConceptStatus(concept.id, next);
    showToast(
      next === null
        ? 'Cleared mastery status'
        : next === 'solid'
          ? 'Marked as Feels Solid'
          : next === 'getting_clear'
            ? 'Marked as Getting Clear'
            : 'Marked as Needs Refresh',
      {
        label: 'Undo',
        onClick: () => void setConceptStatus(concept.id, prev),
      }
    );
  }

  async function handleSaveNote() {
    const parsed = noteSchema.safeParse({ conceptId: concept.id, body: noteDraft });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message ?? 'Invalid note.');
      return;
    }
    setNoteError(null);
    setSavingNote(true);
    await saveConceptNote(concept.id, parsed.data.body);
    setSavingNote(false);
    showToast('Study note saved');
  }

  const currentStatus = progress[concept.id];
  const hideFormalDefault =
    existingReadiness?.selfLevel === 'beginner' && existingReadiness.score <= 2;

  return (
    <div className="view-fade space-y-6 pb-12">
      {/* Editorial Concept Studio Header */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              <span>Map</span>
            </Link>
            <span className="text-[var(--border-strong)]">/</span>
            <span className="px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-secondary)]">
              {concept.track}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQuizAnswers({});
                setQuizSubmitted(false);
                setReadinessOpen(true);
              }}
              className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
            >
              <ClipboardCheck className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>
                {existingReadiness
                  ? `Readiness: ${existingReadiness.score}/${existingReadiness.total}`
                  : 'Optional Readiness Check'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTutorOpen((s) => !s)}
              aria-expanded={tutorOpen}
              className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-xs font-medium transition-colors duration-150 ${
                tutorOpen
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)]'
              }`}
            >
              <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
              <span>{tutorOpen ? 'Hide AI Tutor' : 'Open AI Tutor'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <h1 className="text-3xl sm:text-4xl font-medium text-[var(--text-primary)] leading-tight">
              {concept.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              <MathRichText text={concept.summary} />
            </p>
          </div>

          {/* Quiet Segmented Mastery Control */}
          <div
            className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)] shrink-0"
            role="group"
            aria-label="Concept mastery confidence"
          >
            {(
              [
                {
                  id: 'refresh',
                  label: 'Needs Refresh',
                  active: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
                },
                {
                  id: 'getting_clear',
                  label: 'Getting Clear',
                  active: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]',
                },
                {
                  id: 'solid',
                  label: 'Feels Solid',
                  active: 'bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage-border)]',
                },
              ] as const
            ).map((pill) => {
              const active = currentStatus === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void handleToggleMastery(pill.id)}
                  className={`px-3 py-1.5 rounded-[6px] border text-xs font-medium transition-colors duration-150 ${
                    active
                      ? pill.active
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reference-HTML Style Underlined Studio Subtabs */}
        <div
          role="tablist"
          aria-label="Workspace sections"
          className="flex items-center gap-6 border-b border-[var(--border-hairline)] overflow-x-auto"
        >
          {(
            [
              { n: 1 as const, title: '1. Explain & Simulate' },
              { n: 2 as const, title: '2. Behind the Code & Practice' },
              { n: 3 as const, title: '3. Next in ML & Resources' },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.n;
            return (
              <button
                key={tab.n}
                id={`workspace-tab-${tab.n}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`workspace-panel-${tab.n}`}
                onClick={() => setActiveTab(tab.n)}
                className={`py-3 text-sm border-b-2 whitespace-nowrap transition-colors duration-150 ${
                  selected
                    ? 'border-[var(--accent)] text-[var(--text-primary)] font-medium'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content + Side-by-Side Collapsible Tutor Drawer */}
      <div className={`grid grid-cols-1 gap-6 items-start ${tutorOpen ? 'lg:grid-cols-12' : ''}`}>
        <div className={tutorOpen ? 'lg:col-span-8 space-y-6' : 'space-y-6'}>
          {/* TAB 1: EXPLANATION (WHERE / WHY / SYMBOLS) + 2D/3D SIMULATION */}
          {activeTab === 1 && (
            <section
              id="workspace-panel-1"
              role="tabpanel"
              aria-labelledby="workspace-tab-1"
              className="view-fade space-y-6"
            >
              {/* Inline Mistake Recollection */}
              {conceptMistakes.length > 0 && (
                <div className="rounded-xl border border-[var(--amber-border)] bg-[var(--amber-soft)] p-4 space-y-3">
                  <div className="text-xs font-medium text-[var(--amber)]">
                    Past thinking gaps to clear ({conceptMistakes.length})
                  </div>
                  {conceptMistakes.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-medium text-[var(--text-primary)]">
                          <MathRichText text={m.question} />
                        </div>
                        <p className="text-[var(--text-secondary)]">
                          <MathRichText text={m.thinkingError} />
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void resolveMistake(m.id);
                          showToast('Marked mistake as understood');
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--sage-soft)] hover:bg-[var(--surface-subtle)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-medium shrink-0 transition-colors duration-150"
                      >
                        <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                        <span>Mark Understood</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Two-Column Editorial Studio Split: Math Breakdown + Live Simulation */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-medium text-[var(--text-primary)]">
                      Math → ML breakdown
                    </h2>
                    <div
                      className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)] text-xs font-medium"
                      role="group"
                      aria-label="Lesson explanation depth"
                    >
                      {(
                        [
                          { id: 'intuition', label: 'Intuition' },
                          { id: 'balanced', label: 'Balanced' },
                          { id: 'exam', label: 'Derivation' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setLessonMode(m.id)}
                          className={`px-2.5 py-1 rounded-[6px] transition-colors duration-150 ${
                            lessonMode === m.id
                              ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Where & Why Cards — Restrained Hairlines */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] border-l-2 border-l-[var(--accent)] text-xs space-y-1">
                      <div className="font-medium text-[var(--accent)]">Where ML Uses It</div>
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        <MathRichText text={concept.whereUsed ?? concept.summary} />
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] border-l-2 border-l-[var(--sage)] text-xs space-y-1">
                      <div className="font-medium text-[var(--sage)]">Why It Matters</div>
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        <MathRichText text={concept.whyUsed ?? concept.codeNotes} />
                      </p>
                    </div>
                  </div>

                  {/* Active Mode Explanation */}
                  <div className="text-sm text-[var(--text-primary)] leading-relaxed">
                    <MathRichText text={concept.explanations[lessonMode]} />
                  </div>

                  {/* Dual Core Math & ML Equations */}
                  <div className="grid grid-cols-1 gap-3">
                    <div className="p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-1">
                      <div className="text-xs font-medium text-[var(--text-secondary)]">
                        Core mathematics
                      </div>
                      <KaTeXFormula latex={concept.mathLatex} displayMode={true} />
                    </div>
                    <div className="p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-1">
                      <div className="text-xs font-medium text-[var(--accent)]">
                        Inside ML and deep learning
                      </div>
                      <KaTeXFormula latex={concept.mlLatex} displayMode={true} />
                    </div>
                  </div>

                  {/* Symbol Translator */}
                  <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)]">
                    <div className="text-xs font-medium text-[var(--text-secondary)]">
                      Symbol-to-plain-English glossary
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {symbols.map((sym) => (
                        <div
                          key={sym.name}
                          className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs space-y-1"
                        >
                          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                            <span className="text-[var(--accent)]">
                              <KaTeXFormula latex={sym.symbol} displayMode={false} />
                            </span>
                            <span>{sym.name}</span>
                          </div>
                          <p className="text-[var(--text-secondary)] leading-snug">{sym.layman}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Focal Moment: Multi-Parameter 2D / 3D Simulation Stage */}
                <div className="xl:col-span-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xl font-medium text-[var(--text-primary)]">
                      Interactive simulation
                    </h2>
                    {can3D && (
                      <div
                        className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)] text-xs font-medium"
                        role="group"
                        aria-label="Simulation dimension"
                      >
                        <button
                          type="button"
                          onClick={() => setVizDim('2d')}
                          className={`px-2.5 py-1 rounded-[6px] transition-colors duration-150 ${
                            vizDim === '2d'
                              ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                              : 'text-[var(--text-secondary)] border border-transparent'
                          }`}
                        >
                          2D Plot
                        </button>
                        <button
                          type="button"
                          onClick={() => setVizDim('3d')}
                          className={`px-2.5 py-1 rounded-[6px] transition-colors duration-150 ${
                            vizDim === '3d'
                              ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                              : 'text-[var(--text-secondary)] border border-transparent'
                          }`}
                        >
                          3D Scene
                        </button>
                      </div>
                    )}
                  </div>

                  {vizDim === '3d' && can3D ? (
                    <ThreeMathVisualizer
                      vizType={concept.vizType}
                      conceptTitle={concept.title}
                      params={simParams}
                      onParamsChange={(next) =>
                        setSimParams(clampSimParams(concept.vizType, next, simParams))
                      }
                      onApplyPreset={(pid) => {
                        handleApplyPreset(pid);
                      }}
                      onReset={() => setSimParams(getDefaultSimParams(concept.vizType))}
                    />
                  ) : (
                    <CanvasVisualizer
                      vizType={concept.vizType}
                      params={simParams}
                      onParamsChange={(next) =>
                        setSimParams(clampSimParams(concept.vizType, next, simParams))
                      }
                      onApplyPreset={(pid) => {
                        handleApplyPreset(pid);
                      }}
                      onReset={() => setSimParams(getDefaultSimParams(concept.vizType))}
                    />
                  )}
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: BEHIND THE CODE (X-RAY) + CONCEPT-SPECIFIC PRACTICE + NOTES */}
          {activeTab === 2 && (
            <section
              id="workspace-panel-2"
              role="tabpanel"
              aria-labelledby="workspace-tab-2"
              className="view-fade space-y-6"
            >
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-medium text-[var(--text-primary)]">
                    What happens behind the code
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Select any mathematical step to highlight the exact NumPy lines executing it.
                  </p>
                </div>
                <EquationCodeXRay
                  concept={concept}
                  hideFormalMathDefault={hideFormalDefault}
                />
              </div>

              {/* Concept-Specific Guided Practice */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-xl font-medium text-[var(--text-primary)]">
                      Guided practice drill
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Write your reasoning, reveal step hints, or send to the tutor for feedback.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHintsRevealed((h) => Math.min(3, h + 1))}
                    disabled={hintsRevealed >= 3}
                    className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
                  >
                    {hintsRevealed >= 3 ? 'All 3 hints shown' : `Reveal hint (${hintsRevealed}/3)`}
                  </button>
                </div>

                <div className="p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] leading-relaxed">
                  <MathRichText text={practice.prompt} />
                </div>

                {hintsRevealed > 0 && (
                  <div className="space-y-2">
                    {practice.hints.slice(0, hintsRevealed).map((hint, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs text-[var(--text-primary)] leading-relaxed"
                      >
                        <MathRichText text={hint} />
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <label
                    htmlFor="practice-response"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Your reasoning or derivation
                  </label>
                  <textarea
                    id="practice-response"
                    rows={3}
                    value={practiceInput}
                    onChange={(e) => setPracticeInput(e.target.value)}
                    placeholder="Write how you would reason through this step…"
                    className="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs text-[var(--text-primary)]"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={practiceInput.trim().length < 4}
                      onClick={() => {
                        setTutorOpen(true);
                        setPendingTutorPrompt(
                          `Review my reasoning on this practice question ("${practice.prompt}"): ${practiceInput.trim()}`
                        );
                      }}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
                    >
                      <span>Check my answer with tutor</span>
                    </button>
                    {hintsRevealed >= 3 && (
                      <span className="text-xs text-[var(--text-secondary)]">
                        Reference takeaway: <MathRichText text={practice.answer} />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Personal Study Note with Live KaTeX Preview */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-medium text-[var(--text-primary)]">
                    Personal study note (supports inline $LaTeX$)
                  </h3>
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={() => void handleSaveNote()}
                    className="h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] text-[var(--text-primary)] text-xs font-medium transition-colors duration-150"
                  >
                    {savingNote ? 'Saving…' : 'Save note'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Write your takeaway or intuition cue (e.g., Remember $\eta < 2/a$ prevents overshoot)…"
                  className="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs text-[var(--text-primary)]"
                />
                {noteError && (
                  <p role="alert" className="text-xs text-[var(--crimson)]">
                    {noteError}
                  </p>
                )}
                {noteDraft.trim().includes('$') && (
                  <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]">
                    <span className="font-mono text-[11px] text-[var(--text-secondary)] block mb-1">
                      Preview
                    </span>
                    <MathRichText text={noteDraft} />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TAB 3: CLICKABLE UPSTREAM ROOTS, DOWNSTREAM ML USES & RESOURCES */}
          {activeTab === 3 && (
            <section
              id="workspace-panel-3"
              role="tabpanel"
              aria-labelledby="workspace-tab-3"
              className="view-fade space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-3">
                  <h2 className="text-lg font-medium text-[var(--terra)]">
                    Math roots required before this ({concept.prereqs.length})
                  </h2>
                  {concept.prereqs.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Foundational root concept — no earlier prerequisites needed.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {concept.prereqs.map((pid) => {
                        const root = CONCEPT_MAP[pid];
                        if (!root) return null;
                        return (
                          <Link
                            key={pid}
                            href={`/concept/${pid}`}
                            className="block p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--terra)] transition-colors duration-150 space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                              <span>{root.title}</span>
                              <span className="font-mono text-[11px] text-[var(--terra)]">
                                Sem {root.sem} →
                              </span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)]">{root.summary}</p>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-3">
                  <h2 className="text-lg font-medium text-[var(--sage)]">
                    Where {concept.title} powers downstream ML ({downstreamIds.length})
                  </h2>
                  {downstreamIds.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Capstone concept at the frontier of the Sem 1–7 curriculum map.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {downstreamIds.map((cid) => {
                        const child = CONCEPT_MAP[cid];
                        if (!child) return null;
                        return (
                          <Link
                            key={cid}
                            href={`/concept/${cid}`}
                            className="block p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--sage)] transition-colors duration-150 space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                              <span>{child.title}</span>
                              <span className="font-mono text-[11px] text-[var(--sage)]">
                                Sem {child.sem} →
                              </span>
                            </div>
                            <div className="text-xs text-[var(--text-secondary)]">
                              <KaTeXFormula latex={child.mlLatex} displayMode={false} />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Verified Study Resources */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-4">
                <h2 className="text-xl font-medium text-[var(--text-primary)]">
                  Curated textbooks and visual references
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {concept.resources.map((res) => (
                    <a
                      key={res.url + res.ref}
                      href={isSafeHttpsUrl(res.url) ? res.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] transition-colors duration-150 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-[var(--accent)]">
                            {res.type}
                          </span>
                          <ExternalLink className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                        </div>
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          {res.source}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">{res.ref}</div>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{res.focus}</p>
                    </a>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Quiet Footer Progression Link */}
          {nextConcept && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <span className="text-[var(--text-secondary)]">Up next in the progression:</span>{' '}
                <strong className="font-medium text-[var(--text-primary)]">
                  Sem {nextConcept.sem} · {nextConcept.title}
                </strong>
              </div>
              <Link
                href={`/concept/${nextConcept.id}`}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] text-[var(--text-primary)] text-xs font-medium transition-colors duration-150"
              >
                <span>Continue to next concept</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </Link>
            </div>
          )}
        </div>

        {/* Collapsible Workspace-Level Tutor Drawer */}
        {tutorOpen && (
          <div className="lg:col-span-4">
            <AgenticTutorDrawer
              concept={concept}
              open={tutorOpen}
              onClose={() => setTutorOpen(false)}
              simParams={simParams}
              onApplySimParams={handleApplySimParams}
              onApplyPreset={handleApplyPreset}
              pendingPrompt={pendingTutorPrompt}
              onConsumePendingPrompt={() => setPendingTutorPrompt(null)}
            />
          </div>
        )}
      </div>

      {/* Opt-In Readiness Check Modal */}
      {readinessOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Readiness Check for ${concept.title}`}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadinessOpen(false);
          }}
        >
          <div className="view-fade bg-[var(--surface)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--accent)]">
                  Optional 2-minute readiness check
                </span>
                <h2 className="text-2xl font-medium text-[var(--text-primary)]">
                  {concept.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Missed questions flag the exact prerequisite math root for review and set your
                  default explanation depth.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Readiness Check"
                onClick={() => setReadinessOpen(false)}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Self-rating:
              </span>
              {(['beginner', 'intermediate', 'expert'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelfLevel(lvl)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium capitalize transition-colors duration-150 ${
                    selfLevel === lvl
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {quiz.map((q, qIdx) => {
                const chosen = quizAnswers[qIdx];
                return (
                  <div
                    key={q.q}
                    className="p-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] space-y-3"
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)]">
                      {qIdx + 1}. <MathRichText text={q.q} />
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {q.opts.map((opt, optIdx) => {
                        const isPicked = chosen === optIdx;
                        const isRight = quizSubmitted && optIdx === q.ans;
                        const isWrong = quizSubmitted && isPicked && optIdx !== q.ans;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                            }
                            className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors duration-150 ${
                              isRight
                                ? 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--text-primary)]'
                                : isWrong
                                  ? 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--text-primary)]'
                                  : isPicked
                                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)]'
                                    : 'bg-[var(--surface)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <MathRichText text={opt} />
                          </button>
                        );
                      })}
                    </div>
                    {quizSubmitted && (
                      <p className="text-xs text-[var(--text-secondary)] pt-1">
                        <MathRichText text={q.explain} />
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setReadinessOpen(false)}
                className="h-10 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
              >
                Close
              </button>
              {!quizSubmitted && (
                <button
                  type="button"
                  disabled={Object.keys(quizAnswers).length < quiz.length}
                  onClick={() => void handleSubmitReadiness()}
                  className="h-10 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
                >
                  Check answers
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
