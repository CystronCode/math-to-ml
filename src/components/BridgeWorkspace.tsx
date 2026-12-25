'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  ExternalLink,
  Eye,
  Sparkles,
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
      <div className="h-[285px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] animate-pulse flex items-center justify-center text-xs text-[var(--text-secondary)]">
        Loading interactive 3D scene…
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

  // Update last visited concept only when changed (avoid spurious DB writes on re-render)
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
    showToast(`Readiness calibrated: ${score}/${quiz.length} (${profile.label})`);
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
    <div className="space-y-4 pb-10">
      {/* Compact Workspace Header Bar (single clean strip for mobile & desktop) */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/map"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-blue-600 dark:hover:text-blue-400 transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Map</span>
            </Link>
            <span className="text-[var(--text-secondary)]">/</span>
            <span className="px-2 py-0.5 rounded-md bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-mono text-xs font-semibold text-[var(--text-secondary)]">
              {concept.track}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setQuizAnswers({});
                setQuizSubmitted(false);
                setReadinessOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-blue-500 text-xs font-semibold text-[var(--text-primary)] transition"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                tutorOpen
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tutorOpen ? 'Hide AI Tutor' : 'Open AI Tutor'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              {concept.title}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-3xl leading-relaxed">
              <MathRichText text={concept.summary} />
            </p>
          </div>

          {/* Click-to-Toggle Mastery Pills with Undo Toast */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0" role="group" aria-label="Concept mastery confidence">
            {(
              [
                { id: 'refresh', label: 'Needs Refresh', active: 'bg-amber-600 text-white border-amber-600' },
                { id: 'getting_clear', label: 'Getting Clear', active: 'bg-blue-600 text-white border-blue-600' },
                { id: 'solid', label: 'Feels Solid', active: 'bg-emerald-600 text-white border-emerald-600' },
              ] as const
            ).map((pill) => {
              const active = currentStatus === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void handleToggleMastery(pill.id)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition ${
                    active
                      ? pill.active
                      : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--surface)]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Accessible ARIA Tablist */}
        <div
          role="tablist"
          aria-label="Workspace sections"
          className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]"
        >
          {(
            [
              { n: 1 as const, title: '1. Explain & Simulate', icon: Eye },
              { n: 2 as const, title: '2. Behind the Code & Practice', icon: Code2 },
              { n: 3 as const, title: '3. Next in ML & Resources', icon: BookOpen },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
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
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  selected
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content + Side-by-Side Collapsible Agentic Tutor Drawer */}
      <div className={`grid grid-cols-1 gap-5 items-start ${tutorOpen ? 'lg:grid-cols-12' : ''}`}>
        <div className={tutorOpen ? 'lg:col-span-8 space-y-5' : 'space-y-5'}>
          {/* TAB 1: EXPLANATION (WHERE / WHY / SYMBOLS) + 2D/3D SIMULATION */}
          {activeTab === 1 && (
            <section
              id="workspace-panel-1"
              role="tabpanel"
              aria-labelledby="workspace-tab-1"
              className="space-y-5"
            >
              {/* Inline Mistake Recollection with Keyboard-Accessible Mark Understood */}
              {conceptMistakes.length > 0 && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Past Thinking Gaps to Clear ({conceptMistakes.length})
                  </div>
                  {conceptMistakes.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-[var(--text-primary)]">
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Understood</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Structured Where / Why / Explanation Card */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      Math → ML Breakdown
                    </span>
                    <div
                      className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-0.5 border border-[var(--border-hairline)] text-xs font-semibold"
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
                          className={`px-2.5 py-1 rounded-md transition ${
                            lessonMode === m.id
                              ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Where & Why Explicit Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 text-xs space-y-1">
                      <div className="font-bold text-blue-800 dark:text-blue-300">
                        Where ML Uses It
                      </div>
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        <MathRichText text={concept.whereUsed ?? concept.summary} />
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 text-xs space-y-1">
                      <div className="font-bold text-emerald-800 dark:text-emerald-300">
                        Why It Matters
                      </div>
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
                  <div className="grid grid-cols-1 gap-2.5">
                    <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                        Core Mathematics
                      </div>
                      <KaTeXFormula latex={concept.mathLatex} displayMode={true} />
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
                        Inside ML / Deep Learning
                      </div>
                      <KaTeXFormula latex={concept.mlLatex} displayMode={true} />
                    </div>
                  </div>

                  {/* Symbol Translator */}
                  <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Symbol-to-Plain-English Glossary
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {symbols.map((sym) => (
                        <div
                          key={sym.name}
                          className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs space-y-0.5"
                        >
                          <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                            <span className="text-blue-600 dark:text-blue-400">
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

                {/* Multi-Parameter 2D / Lazy-Loaded 3D Simulation Stage */}
                <div className="xl:col-span-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Interactive Simulation
                    </span>
                    {can3D && (
                      <div
                        className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-0.5 border border-[var(--border-hairline)] text-xs font-semibold"
                        role="group"
                        aria-label="Simulation dimension"
                      >
                        <button
                          type="button"
                          onClick={() => setVizDim('2d')}
                          className={`px-2.5 py-1 rounded-md transition ${
                            vizDim === '2d'
                              ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          2D Plot
                        </button>
                        <button
                          type="button"
                          onClick={() => setVizDim('3d')}
                          className={`px-2.5 py-1 rounded-md transition ${
                            vizDim === '3d'
                              ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs'
                              : 'text-[var(--text-secondary)]'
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
              className="space-y-5"
            >
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    What Happens Behind the Code
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Click any mathematical step to inspect the exact NumPy lines executing it.
                  </p>
                </div>
                <EquationCodeXRay
                  concept={concept}
                  hideFormalMathDefault={hideFormalDefault}
                />
              </div>

              {/* Concept-Specific Guided Practice */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      Guided Practice Drill
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Try answering in your own words, reveal step hints, or send to the AI Tutor
                      for feedback.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHintsRevealed((h) => Math.min(3, h + 1))}
                    disabled={hintsRevealed >= 3}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-blue-500 disabled:opacity-50 text-xs font-semibold text-[var(--text-primary)] transition"
                  >
                    {hintsRevealed >= 3 ? 'All 3 Hints Shown' : `Reveal Hint (${hintsRevealed}/3)`}
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] leading-relaxed">
                  <MathRichText text={practice.prompt} />
                </div>

                {hintsRevealed > 0 && (
                  <div className="space-y-2">
                    {practice.hints.slice(0, hintsRevealed).map((hint, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-[var(--text-primary)] leading-relaxed"
                      >
                        <MathRichText text={hint} />
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <label
                    htmlFor="practice-response"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Your Reasoning or Derivation
                  </label>
                  <textarea
                    id="practice-response"
                    rows={3}
                    value={practiceInput}
                    onChange={(e) => setPracticeInput(e.target.value)}
                    placeholder="Write how you would reason through this step…"
                    className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={practiceInput.trim().length < 4}
                      onClick={() => {
                        setTutorOpen(true);
                        setPendingTutorPrompt(
                          `Review my reasoning on this practice question ("${practice.prompt}"): ${practiceInput.trim()}`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Check My Answer with AI Tutor</span>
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
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    Personal Study Note (supports inline $LaTeX$)
                  </h3>
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={() => void handleSaveNote()}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90 transition"
                  >
                    {savingNote ? 'Saving…' : 'Save Note'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Write your takeaway or intuition cue (e.g., Remember $\eta < 2/a$ prevents overshoot)…"
                  className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                />
                {noteError && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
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
              className="space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Math Roots Required Before This ({concept.prereqs.length})
                  </h2>
                  {concept.prereqs.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      This is a foundational root concept — no earlier prerequisites needed.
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
                            className="block p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-amber-500 transition space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                              <span>{root.title}</span>
                              <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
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

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Where {concept.title} Powers Downstream ML ({downstreamIds.length})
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
                            className="block p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-emerald-500 transition space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                              <span>{child.title}</span>
                              <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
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
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Curated Textbooks &amp; Visual References
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {concept.resources.map((res) => (
                    <a
                      key={res.url + res.ref}
                      href={isSafeHttpsUrl(res.url) ? res.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-blue-500 transition flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400">
                            {res.type}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        </div>
                        <div className="text-xs font-bold text-[var(--text-primary)]">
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

          {/* Contextual Footer Progression CTA */}
          {nextConcept && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <span className="text-[var(--text-secondary)]">Up next in the progression:</span>{' '}
                <strong className="text-[var(--text-primary)]">
                  Sem {nextConcept.sem} · {nextConcept.title}
                </strong>
              </div>
              <Link
                href={`/concept/${nextConcept.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
              >
                <span>Continue to Next Concept</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Collapsible Workspace-Level Agentic Tutor Drawer */}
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
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadinessOpen(false);
          }}
        >
          <div className="bg-[var(--surface)] border border-[var(--border-hairline)] rounded-2xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Optional 2-Min Readiness Check
                </span>
                <h2 className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                  {concept.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Missed questions automatically flag the exact prerequisite math root for review
                  and tailor your default explanation depth.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Readiness Check"
                onClick={() => setReadinessOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Self-rating:
              </span>
              {(['beginner', 'intermediate', 'expert'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelfLevel(lvl)}
                  className={`px-3 py-1 rounded-lg border text-xs font-semibold capitalize transition ${
                    selfLevel === lvl
                      ? 'bg-blue-600 text-white border-blue-600'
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
                    className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] space-y-2"
                  >
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {qIdx + 1}. <MathRichText text={q.q} />
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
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
                            className={`text-left px-3 py-2 rounded-lg border text-xs transition ${
                              isRight
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-100'
                                : isWrong
                                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-100'
                                  : isPicked
                                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-600 text-blue-900 dark:text-blue-100'
                                    : 'bg-[var(--surface)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-blue-400'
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

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setReadinessOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
              >
                Close
              </button>
              {!quizSubmitted && (
                <button
                  type="button"
                  disabled={Object.keys(quizAnswers).length < quiz.length}
                  onClick={() => void handleSubmitReadiness()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition"
                >
                  Check &amp; Calibrate Workspace
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
