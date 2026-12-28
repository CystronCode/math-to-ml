'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  RefreshCw,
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
import { getDeepDiveForConcept } from '@/data/conceptDeepGuides';
import { inferConceptUnderstanding } from '@/lib/adaptiveUnderstanding';
import { clampSimParams, getDefaultSimParams, getSimLabMission, SIMULATION_SPECS } from '@/lib/simulations';
import { usePortal } from '@/components/PortalProvider';
import { EquationCodeXRay } from '@/components/EquationCodeXRay';
import { CanvasVisualizer } from '@/components/CanvasVisualizer';
import { DynamicSimulationRenderer } from '@/components/DynamicSimulationRenderer';
import { AgenticTutorDrawer } from '@/components/AgenticTutorDrawer';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';
import { noteSchema } from '@/lib/validation';
import { getDailyLifeExample } from '@/lib/masteryModel';
import type { Concept, ExplanationMode, QuizQuestion, SelfLevel, StepFocus } from '@/lib/types';

// Lazy-load Three.js strictly when a student switches to a supported 3D scene
const ThreeMathVisualizer = dynamic(
  () => import('@/components/ThreeMathVisualizer').then((mod) => mod.ThreeMathVisualizer),
  {
    ssr: false,
    loading: () => (
      <div className="h-[285px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex items-center justify-center text-xs text-[var(--text-secondary)]">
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

type StudyScrollSection = 'bridge' | 'walkthrough' | 'visual_guide' | 'symbols';

export function BridgeWorkspace({ concept }: { concept: Concept }) {
  const searchParams = useSearchParams();
  const focusParam = searchParams.get('focus') as StepFocus | null;

  const {
    preferences,
    progress,
    weakQueue,
    mistakes,
    caliberAttempts,
    notes,
    masteryBeliefs,
    curatedTrack,
    completedMissions,
    markMissionCompleted,
    recordAttemptDomino,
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
  const [adaptiveQuiz, setAdaptiveQuiz] = useState<QuizQuestion[] | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizSeed, setQuizSeed] = useState(1);

  const trackStep = useMemo(
    () => curatedTrack?.steps.find((s) => s.conceptId === concept.id) ?? null,
    [curatedTrack, concept.id]
  );
  const activeFocus: StepFocus | null = focusParam ?? trackStep?.focus ?? null;

  // Automatic Understanding Profile — adapts depth & prerequisite bridges dynamically without manual mode buttons!
  const adaptiveProfile = useMemo(
    () =>
      inferConceptUnderstanding({
        concept,
        beliefs: masteryBeliefs,
        progress,
        weakQueue,
        mistakes,
        caliberAttempts,
        completedMissions,
      }),
    [
      concept,
      masteryBeliefs,
      progress,
      weakQueue,
      mistakes,
      caliberAttempts,
      completedMissions,
    ]
  );

  const deepDive = useMemo(() => getDeepDiveForConcept(concept), [concept]);

  const initialTab: 1 | 2 | 3 = activeFocus === 'code_xray' ? 2 : 1;
  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(initialTab);
  const [studySection, setStudySection] = useState<StudyScrollSection>('bridge');
  const [vizDim, setVizDim] = useState<'2d' | '3d'>('2d');
  const [showVisualDecoder, setShowVisualDecoder] = useState(true);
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

  // Dynamically resolved explanation depth from observed user understanding
  const resolvedMode: ExplanationMode =
    activeFocus === 'intuition_analogy'
      ? 'intuition'
      : activeFocus === 'derivation_check'
        ? 'exam'
        : adaptiveProfile.mode;

  const can3D = !concept.dynamicSim && supports3DVisualizer(concept);
  const quiz = useMemo(
    () => adaptiveQuiz ?? getQuizForConcept(concept),
    [adaptiveQuiz, concept]
  );
  const activeMission = useMemo(
    () => concept.labMission ?? concept.dynamicSim?.labMission ?? getSimLabMission(concept.vizType),
    [concept]
  );
  const missionKey = `${concept.id}:${activeMission.id}`;
  const isMissionDone = Boolean(completedMissions[missionKey]);

  async function fetchFreshAdaptiveQuiz(nextSeed: number) {
    setQuizLoading(true);
    setQuizAnswers({});
    setQuizSubmitted(false);
    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conceptId: concept.id,
          weakRoots: weakQueue.map((w) => w.rootId),
          refreshConcepts: Object.entries(progress)
            .filter(([, s]) => s === 'refresh')
            .map(([id]) => id),
          recentMistakes: mistakes.slice(0, 4).map((m) => m.thinkingError.slice(0, 140)),
          attemptSeed: nextSeed,
        }),
      });
      const data = (await res.json()) as { questions?: QuizQuestion[] };
      if (Array.isArray(data.questions) && data.questions.length > 0) {
        setAdaptiveQuiz(data.questions);
        setQuizSeed(nextSeed);
      }
    } finally {
      setQuizLoading(false);
    }
  }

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

  // Update last visited concept automatically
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

  // Completing the simulation lab mission implicitly upgrades mastery status automatically!
  const handleLabMissionVerified = useCallback(() => {
    markMissionCompleted(missionKey, concept.id, concept.prereqs);
    if (!progress[concept.id] || progress[concept.id] === 'refresh') {
      void setConceptStatus(concept.id, 'getting_clear');
    }
  }, [missionKey, concept.id, concept.prereqs, markMissionCompleted, progress, setConceptStatus]);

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
    const ratio = score / Math.max(1, quiz.length);

    // Automatically calibrate concept mastery from observed performance (no manual buttons needed)
    if (ratio >= 0.8) {
      await setConceptStatus(concept.id, 'solid');
    } else if (ratio >= 0.5) {
      await setConceptStatus(concept.id, 'getting_clear');
    } else {
      await setConceptStatus(concept.id, 'refresh');
    }

    recordAttemptDomino(concept.id, concept.prereqs, ratio >= 0.6, 1.25);
    await saveCaliberAttempt({
      conceptId: concept.id,
      selfLevel,
      score,
      total: quiz.length,
      tierLabel: profile.label,
      completedAt: new Date().toISOString(),
    });
    setQuizSubmitted(true);
    showToast(`Understanding updated (${score}/${quiz.length}) · Adapted to ${profile.label}`);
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

  const hideFormalDefault = adaptiveProfile.understandingScore < 0.42;

  return (
    <div className="view-fade space-y-5 pb-12">
      {/* Minimalist Studio Header — Zero Button Clutter, Automatic Adaptive Understanding Signal */}
      <div className="rounded-2xl glass-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg glass-pill font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors duration-150 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Map</span>
            </Link>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--text-secondary)] truncate">
              {concept.track}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQuizAnswers({});
                setQuizSubmitted(false);
                setReadinessOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl glass-pill hover:border-[var(--accent-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
              <span>
                {existingReadiness
                  ? `Calibrated (${existingReadiness.score}/${existingReadiness.total})`
                  : 'Verify Understanding'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTutorOpen((s) => !s)}
              aria-expanded={tutorOpen}
              aria-label={tutorOpen ? 'Hide AI Tutor' : 'Open AI Tutor'}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl tactile-cta text-xs font-medium"
            >
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{tutorOpen ? 'Hide AI Tutor' : 'Open AI Tutor'}</span>
            </button>
          </div>
        </div>

        {/* Title + Visceral Math → ML "Aha" Connection */}
        <div className="space-y-1.5 max-w-4xl">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-tight">
            {concept.title}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {deepDive.ahaBridge}
          </p>
        </div>

        {/* Scrollable Primary Studio Tabs + Quiet Automatic Adaptation Indicator */}
        <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Workspace sections"
            className="flex items-center gap-1 p-1 rounded-xl glass-pill overflow-x-auto no-scrollbar masked-edges-x max-w-full"
          >
            {(
              [
                { n: 1 as const, title: 'Connect & Simulate' },
                { n: 2 as const, title: 'Behind the Code & Practice' },
                { n: 3 as const, title: 'Lineage & Sources' },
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
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all duration-150 shrink-0 ${
                    selected
                      ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {tab.title}
                </button>
              );
            })}
          </div>

          <div
            title={adaptiveProfile.adaptationNote}
            className="inline-flex items-center gap-2 text-[11px] font-mono text-[var(--accent)]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span>{adaptiveProfile.lensLabel}</span>
            <span className="text-[var(--text-faint)]">
              · {Math.round(adaptiveProfile.understandingScore * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Main Content + Side-by-Side Collapsible Tutor Drawer */}
      <div className={`grid grid-cols-1 gap-5 items-start ${tutorOpen ? 'lg:grid-cols-12' : ''}`}>
        <div className={tutorOpen ? 'lg:col-span-8 space-y-5' : 'space-y-5'}>
          {/* TAB 1: DEEP SCROLLABLE EXPLANATION TABS + REPRESENTATION-GUIDED SIMULATION */}
          {activeTab === 1 && (
            <section
              id="workspace-panel-1"
              role="tabpanel"
              aria-labelledby="workspace-tab-1"
              className="view-fade space-y-5"
            >
              {/* Automatic Prerequisite Bridge (Appears automatically if upstream root is weak) */}
              {adaptiveProfile.bridgeRoot && (
                <div className="rounded-2xl bg-[var(--terra-soft)] border border-[var(--terra-border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] text-[var(--terra)]">
                      Adapted to your foundation · Prerequisite bridge
                    </span>
                    <p className="text-[var(--text-primary)]">
                      {concept.title} builds directly on{' '}
                      <strong>{adaptiveProfile.bridgeRoot.title}</strong>:{' '}
                      {adaptiveProfile.bridgeRoot.summary}
                    </p>
                  </div>
                  <Link
                    href={`/concept/${adaptiveProfile.bridgeRoot.id}`}
                    className="px-3 py-1.5 rounded-xl glass-pill text-[var(--terra)] font-medium shrink-0"
                  >
                    Quick review →
                  </Link>
                </div>
              )}

              {/* Inline Mistake Recollection */}
              {conceptMistakes.length > 0 && (
                <div className="rounded-2xl bg-[var(--amber-soft)] border border-[var(--amber-border)] p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--amber)]">
                    Active misconception to resolve ({conceptMistakes.length})
                  </div>
                  {conceptMistakes.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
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
                          recordAttemptDomino(concept.id, concept.prereqs, true, 0.5);
                          showToast('Cleared misconception · Understanding updated');
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--sage-soft)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-medium shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Got it</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Two-Column Spatial Glass Split: Scroll-Tabbed Deep Understanding + Representation Lab */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* LEFT PANE: Rich Multi-Layer Explanation Inside Clean Horizontal Scroll Tabs */}
                <div className="xl:col-span-6 rounded-2xl glass-panel p-6 space-y-5">
                  {/* Dual Core Math ↔ ML Equation Bridge */}
                  <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                    <div className="p-4 space-y-1">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--terra)]">
                        Pure Mathematics
                      </div>
                      <KaTeXFormula latex={concept.mathLatex} displayMode={true} />
                    </div>
                    <div className="p-4 space-y-1 bg-[var(--accent-soft)]/35">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent)]">
                        How Machine Learning Executes It
                      </div>
                      <KaTeXFormula latex={concept.mlLatex} displayMode={true} />
                    </div>
                  </div>

                  {/* Horizontal Scrollable Deep-Understanding Tabs (Zero Overwhelm, Rich Depth!) */}
                  <div
                    role="tablist"
                    aria-label="Concept explanation layers"
                    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 border-b border-[var(--border-hairline)]"
                  >
                    {(
                      [
                        { id: 'bridge', label: 'Math → ML Story' },
                        { id: 'walkthrough', label: 'Step-by-Step Math' },
                        { id: 'visual_guide', label: 'How to Read the Plot' },
                        { id: 'symbols', label: `Notation (${symbols.length})` },
                      ] as const
                    ).map((sec) => {
                      const active = studySection === sec.id;
                      return (
                        <button
                          key={sec.id}
                          role="tab"
                          type="button"
                          aria-selected={active}
                          onClick={() => setStudySection(sec.id)}
                          className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors shrink-0 ${
                            active
                              ? 'border-[var(--accent)] text-[var(--text-primary)]'
                              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {sec.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Contained Scrollable Reading Viewport — Rich Content Without Page Bloat */}
                  <div className="max-h-[400px] overflow-y-auto pr-1 space-y-4">
                    {studySection === 'bridge' && (
                      <div className="space-y-4 text-xs sm:text-sm leading-relaxed">
                        {/* Adapted primary explanation */}
                        <div className="text-[var(--text-primary)]">
                          <MathRichText text={concept.explanations[resolvedMode]} />
                        </div>

                        {/* Progressive deeper layer automatically woven in without mode buttons */}
                        {resolvedMode === 'intuition' ? (
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-l-2 border-[var(--terra)] pl-3">
                            <strong className="text-[var(--text-primary)]">Everyday mental model:</strong>{' '}
                            {getDailyLifeExample(concept)}
                          </p>
                        ) : (
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-l-2 border-[var(--accent)] pl-3">
                            <strong className="text-[var(--text-primary)]">Intuitive anchor:</strong>{' '}
                            <MathRichText
                              text={
                                resolvedMode === 'exam'
                                  ? concept.explanations.balanced
                                  : concept.explanations.intuition
                              }
                            />
                          </p>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-hairline)] text-xs">
                          <div className="space-y-1">
                            <div className="font-semibold text-[var(--accent)]">Where ML Uses It</div>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                              <MathRichText text={concept.whereUsed ?? concept.summary} />
                            </p>
                          </div>
                          <div className="space-y-1">
                            <div className="font-semibold text-[var(--sage)]">Why It Matters</div>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                              <MathRichText text={concept.whyUsed ?? concept.codeNotes} />
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {studySection === 'walkthrough' && (
                      <div className="space-y-3.5 text-xs">
                        {deepDive.stepByStep.map((item) => (
                          <div
                            key={item.step}
                            className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-1"
                          >
                            <div className="font-semibold text-[var(--text-primary)]">
                              {item.step}
                            </div>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                              <MathRichText text={item.detail} />
                            </p>
                          </div>
                        ))}

                        <div className="p-3.5 rounded-xl bg-[var(--amber-soft)] border border-[var(--amber-border)] space-y-1">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-[var(--amber)]">
                            <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Classic Pitfall &amp; Why the Math Catches It</span>
                          </div>
                          <p className="text-[var(--text-primary)] leading-relaxed">
                            <MathRichText text={deepDive.pitfall} />
                          </p>
                        </div>
                      </div>
                    )}

                    {studySection === 'visual_guide' && (
                      <div className="space-y-3.5 text-xs">
                        <div className="space-y-1">
                          <div className="font-semibold text-[var(--accent)]">
                            What This Representation Physically Shows
                          </div>
                          <p className="text-[var(--text-primary)] leading-relaxed">
                            {deepDive.representation.whatItShows}
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="font-semibold text-[var(--text-primary)]">
                            How to Read &amp; Experiment Properly
                          </div>
                          <ol className="space-y-2">
                            {deepDive.representation.howToRead.map((cue, idx) => (
                              <li
                                key={idx}
                                className="flex items-start gap-2.5 text-[var(--text-secondary)] leading-relaxed"
                              >
                                <span className="w-5 h-5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] font-mono text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                                  {idx + 1}
                                </span>
                                <span>{cue}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--sage-soft)] border border-[var(--sage-border)] text-[var(--text-primary)] leading-relaxed">
                          <strong className="text-[var(--sage)]">ML Connection:</strong>{' '}
                          {deepDive.representation.mlConnection}
                        </div>
                      </div>
                    )}

                    {studySection === 'symbols' && (
                      <div className="divide-y divide-[var(--border-hairline)] text-xs">
                        {symbols.map((sym) => (
                          <div
                            key={sym.name}
                            className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)] shrink-0">
                              <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
                                <KaTeXFormula latex={sym.symbol} displayMode={false} />
                              </span>
                              <span>{sym.name}</span>
                            </div>
                            <p className="text-[var(--text-secondary)] sm:text-right leading-snug">
                              {sym.layman}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT PANE: Interactive 2D / 3D Representation Stage + Compact Visual Decoder */}
                <div className="xl:col-span-6 rounded-2xl glass-panel p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowVisualDecoder((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <Compass className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>
                        {showVisualDecoder ? 'Hide visual decoder' : 'What does this plot represent?'}
                      </span>
                    </button>

                    {can3D && (
                      <div
                        className="inline-flex rounded-xl glass-pill p-1 text-xs font-medium"
                        role="group"
                        aria-label="Simulation dimension"
                      >
                        <button
                          type="button"
                          onClick={() => setVizDim('2d')}
                          className={`px-2.5 py-1 rounded-lg transition-all duration-150 ${
                            vizDim === '2d'
                              ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                          }`}
                        >
                          2D View
                        </button>
                        <button
                          type="button"
                          onClick={() => setVizDim('3d')}
                          className={`px-2.5 py-1 rounded-lg transition-all duration-150 ${
                            vizDim === '3d'
                              ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                          }`}
                        >
                          3D Space
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Minimalist Representation Decoder Pill */}
                  {showVisualDecoder && (
                    <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs space-y-1.5">
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        <strong className="text-[var(--accent)]">What you are seeing:</strong>{' '}
                        {deepDive.representation.whatItShows}
                      </p>
                      <p className="text-[var(--text-secondary)] leading-relaxed">
                        <strong className="text-[var(--sage)]">How to connect to ML:</strong>{' '}
                        {deepDive.representation.mlConnection}
                      </p>
                    </div>
                  )}

                  {concept.dynamicSim ? (
                    <DynamicSimulationRenderer
                      spec={concept.dynamicSim}
                      mission={activeMission}
                      missionCompleted={isMissionDone}
                      onMissionComplete={handleLabMissionVerified}
                    />
                  ) : vizDim === '3d' && can3D ? (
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
                      mission={activeMission}
                      missionCompleted={isMissionDone}
                      onMissionComplete={handleLabMissionVerified}
                    />
                  )}
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: BEHIND THE CODE (X-RAY) + PRACTICE + NOTES */}
          {activeTab === 2 && (
            <section
              id="workspace-panel-2"
              role="tabpanel"
              aria-labelledby="workspace-tab-2"
              className="view-fade space-y-5"
            >
              <div className="rounded-2xl glass-panel p-6 space-y-4">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Equation → NumPy Code X-Ray
                </h2>
                <EquationCodeXRay
                  concept={concept}
                  hideFormalMathDefault={hideFormalDefault}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 rounded-2xl glass-panel p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      Guided Reasoning Check
                    </h2>
                    <button
                      type="button"
                      onClick={() => setHintsRevealed((h) => Math.min(3, h + 1))}
                      disabled={hintsRevealed >= 3}
                      className="h-8 px-3 rounded-xl glass-pill hover:border-[var(--accent-border)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)]"
                    >
                      {hintsRevealed >= 3 ? '3/3 hints' : `Hint (${hintsRevealed}/3)`}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                    <MathRichText text={practice.prompt} />
                  </div>

                  {hintsRevealed > 0 && (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {practice.hints.slice(0, hintsRevealed).map((hint, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs text-[var(--text-primary)] leading-relaxed"
                        >
                          <MathRichText text={hint} />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label htmlFor="practice-response" className="sr-only">
                      Your reasoning or derivation
                    </label>
                    <textarea
                      id="practice-response"
                      rows={3}
                      value={practiceInput}
                      onChange={(e) => setPracticeInput(e.target.value)}
                      placeholder="Test your understanding in your own words…"
                      className="w-full p-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-xs text-[var(--text-primary)]"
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
                        className="inline-flex items-center gap-2 h-9 px-4 rounded-xl tactile-cta disabled:opacity-50 text-xs font-medium"
                      >
                        <span>Verify with AI Tutor</span>
                      </button>
                      {hintsRevealed >= 3 && (
                        <span className="text-xs text-[var(--text-secondary)]">
                          Takeaway: <MathRichText text={practice.answer} />
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl glass-panel p-6 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        Personal Note ($LaTeX$)
                      </h3>
                      <button
                        type="button"
                        disabled={savingNote}
                        onClick={() => void handleSaveNote()}
                        className="h-8 px-3.5 rounded-xl glass-pill hover:border-[var(--accent-border)] text-[var(--text-primary)] text-xs font-medium"
                      >
                        {savingNote ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Your key mathematical takeaway…"
                      className="w-full p-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-xs text-[var(--text-primary)]"
                    />
                    {noteError && (
                      <p role="alert" className="text-xs text-[var(--crimson)]">
                        {noteError}
                      </p>
                    )}
                  </div>
                  {noteDraft.trim().includes('$') && (
                    <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]">
                      <MathRichText text={noteDraft} />
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* TAB 3: HORIZONTAL SCROLL LINEAGE & CURATED SOURCES */}
          {activeTab === 3 && (
            <section
              id="workspace-panel-3"
              role="tabpanel"
              aria-labelledby="workspace-tab-3"
              className="view-fade space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-2xl glass-panel p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-[var(--terra)]">
                    Math Roots ({concept.prereqs.length})
                  </h2>
                  {concept.prereqs.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Foundational root concept — starts from first principles.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {concept.prereqs.map((pid) => {
                        const root = CONCEPT_MAP[pid];
                        if (!root) return null;
                        return (
                          <Link
                            key={pid}
                            href={`/concept/${pid}`}
                            className="block p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--terra-border)] transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                              <span>{root.title}</span>
                              <span className="font-mono text-[11px] text-[var(--terra)]">
                                Sem {root.sem} →
                              </span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                              {getDeepDiveForConcept(root).ahaBridge}
                            </p>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl glass-panel p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-[var(--sage)]">
                    Unlocks in ML ({downstreamIds.length})
                  </h2>
                  {downstreamIds.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Frontier ML capstone topic.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {downstreamIds.map((cid) => {
                        const child = CONCEPT_MAP[cid];
                        if (!child) return null;
                        return (
                          <Link
                            key={cid}
                            href={`/concept/${cid}`}
                            className="block p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--sage-border)] transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                              <span>{child.title}</span>
                              <span className="font-mono text-[11px] text-[var(--sage)]">
                                Sem {child.sem} →
                              </span>
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] overflow-x-auto">
                              <KaTeXFormula latex={child.mlLatex} displayMode={false} />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl glass-panel p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  References
                </h2>
                <div className="flex items-stretch gap-3 overflow-x-auto scroll-strip pb-1">
                  {concept.resources.map((res) => (
                    <a
                      key={res.url + res.ref}
                      href={isSafeHttpsUrl(res.url) ? res.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-[260px] max-w-[300px] shrink-0 p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] transition-colors flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-medium text-[var(--accent)]">
                            {res.type}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
                        </div>
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          {res.source}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">{res.ref}</div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Clean Footer Progression Bar */}
          {nextConcept && (
            <div className="rounded-2xl glass-panel px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <span className="text-[var(--text-secondary)]">Up next:</span>{' '}
                <strong className="font-semibold text-[var(--text-primary)]">
                  Sem {nextConcept.sem} · {nextConcept.title}
                </strong>
              </div>
              <Link
                href={`/concept/${nextConcept.id}`}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl glass-pill hover:border-[var(--accent-border)] text-[var(--text-primary)] text-xs font-medium"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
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

      {/* Understanding Calibration Modal (Automatically tunes depth & prerequisite links) */}
      {readinessOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Understanding Check for ${concept.title}`}
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadinessOpen(false);
          }}
        >
          <div className="view-fade glass-panel bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-xs font-mono text-[var(--accent)]">
                  Adaptive Understanding Calibration
                </span>
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  {concept.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close calibration check"
                onClick={() => setReadinessOpen(false)}
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-pill">
                {(['beginner', 'intermediate', 'expert'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelfLevel(lvl)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium capitalize ${
                      selfLevel === lvl
                        ? 'bg-[var(--surface-elevated)] text-[var(--accent)] shadow-xs border border-[var(--border-hairline)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={quizLoading}
                onClick={() => void fetchFreshAdaptiveQuiz(quizSeed + 1)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl glass-pill hover:border-[var(--accent-border)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)]"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${quizLoading ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
                <span>{quizLoading ? 'Generating…' : 'New Set'}</span>
              </button>
            </div>

            <div className="space-y-3.5">
              {quiz.map((q, qIdx) => {
                const chosen = quizAnswers[qIdx];
                return (
                  <div
                    key={q.q}
                    className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] space-y-3"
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
                            className={`text-left px-3 py-2 rounded-xl border text-xs transition-colors ${
                              isRight
                                ? 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--text-primary)]'
                                : isWrong
                                  ? 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--text-primary)]'
                                  : isPicked
                                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)]'
                                    : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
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
                className="h-9 px-4 rounded-xl glass-pill text-xs font-medium text-[var(--text-primary)]"
              >
                Close
              </button>
              {!quizSubmitted && (
                <button
                  type="button"
                  disabled={Object.keys(quizAnswers).length < quiz.length}
                  onClick={() => void handleSubmitReadiness()}
                  className="h-9 px-4 rounded-xl tactile-cta disabled:opacity-50 text-xs font-medium"
                >
                  Calibrate my workspace
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
