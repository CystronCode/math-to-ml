import type { DynamicSimSpec } from '@/lib/simSchemas';

export type ExplanationMode = 'intuition' | 'balanced' | 'exam';

export type LearningTrackLens = 'pure_math' | 'math_for_ml' | 'ml_code';

export type LearnerPersona =
  | 'intuition_first'
  | 'builder'
  | 'exam_sprint'
  | 'pre_class';

export type SymbolComfort = 'anxious' | 'comfortable' | 'proof_ready';

export type SelfLevel = 'beginner' | 'intermediate' | 'expert';

export type AcademicYear = 1 | 2 | 3 | 4;

export type ThemePreference = 'light' | 'dark' | 'system';

export type MathDomain =
  | 'Linear Algebra'
  | 'Multivariable Calculus'
  | 'Probability & Info Theory'
  | 'Optimization'
  | 'ML & Deep Learning';

export type MasteryStatus = 'refresh' | 'getting_clear' | 'solid';

export type StepFocus =
  | 'intuition_analogy'
  | 'lab_mission'
  | 'code_xray'
  | 'derivation_check';

export type AIProviderKind = 'groq' | 'gemini_studio' | 'vertex_express' | 'none';

export type VizType =
  | 'gd'
  | 'dot'
  | 'activation'
  | 'backprop'
  | 'softmax'
  | 'attention'
  | 'pca'
  | 'linear_transform'
  | 'distribution'
  | 'shapley'
  | 'rl_bellman'
  | 'drift_fairness';

export interface SimLabMission {
  id: string;
  prompt: string;
  hint: string;
  successPredicate: string;
  successSummary: string;
}

export interface MasteryBelief {
  conceptId: string;
  alpha: number;
  beta: number;
  updatedAt: string;
}

export interface CuratedStep {
  id: string;
  conceptId: string;
  title: string;
  sem?: number;
  domain?: string;
  isDynamic?: boolean;
  focus: StepFocus;
  reason: string;
  completed: boolean;
}

export interface CuratedTrack {
  id: string;
  goalTitle: string;
  steps: CuratedStep[];
  skippedMasteredIds: string[];
  updatedAt: string;
}

export interface CoreConcept {
  title: string;
  desc: string;
  /** Optional explicit 1-based line numbers in concept.code implementing this block */
  codeLines?: number[];
}

export interface LibraryShortcut {
  call: string;
  hides: string;
  underTheHood?: string;
}

export interface SymbolMeaning {
  symbol: string;
  name: string;
  layman: string;
  /** Exact mathematical meaning of this variable/operator inside the equation */
  meaning?: string;
  /** Concrete ML representation, physical role, and behavior in neural/statistical models */
  represents?: string;
  /** Typical tensor shape or mathematical domain (e.g. "shape: (d_out, d_in)", "scalar ∈ (0, 1)") */
  shapeHint?: string;
  /** Whether the symbol appears primarily in the pure math formula, ML formula, or both */
  equationSide?: 'math' | 'ml' | 'both';
}

export type ResourceType = 'Book' | 'Video' | 'Paper' | 'Docs' | 'Interactive';

export type ResourceTag =
  | 'refresher'
  | 'intuition'
  | 'code'
  | 'derivation'
  | 'paper'
  | 'interactive';

export interface ConceptResource {
  type: ResourceType;
  source: string;
  ref: string;
  focus: string;
  url: string;
  tags?: ResourceTag[];
  conceptRootId?: string;
  needsReview?: boolean;
}

export type QuizRole = 'refresher' | 'intuition' | 'core' | 'applied' | 'mastery';

export interface QuizQuestion {
  q: string;
  opts: string[];
  ans: number;
  rootId: string;
  explain: string;
  probableAssumption?: string;
  depth?: 'intuition' | 'derivation' | 'code_debug';
  level?: 1 | 2 | 3 | 4 | 5;
  role?: QuizRole;
  /** Per-option explanation shown immediately when the student selects an option */
  optionFeedback?: string[];
  /** Plain-English analogy or mental-model fix shown after a wrong answer */
  analogyFix?: string;
}

export interface LabSetupPlan {
  conceptId: string;
  estimatedLevel: 1 | 2 | 3 | 4 | 5;
  levelLabel: string;
  mode: ExplanationMode;
  initialWorkspaceTab: 1 | 2 | 3;
  initialStudySection: 'bridge' | 'walkthrough' | 'visual_guide' | 'symbols';
  initialSimPresetId?: string | null;
  initialSimParams?: Record<string, number>;
  initialProofStep?: number | null;
  missedLevels: Array<1 | 2 | 3 | 4 | 5>;
  missedRoles: QuizRole[];
  missedRootIds: string[];
  summaryLine: string;
  createdAt: string;
}

export interface RepresentationGuide {
  /** Plain-English explanation of what the 2D/3D canvas physically represents */
  whatItShows: string;
  /** 3 concrete visual cues telling the student how to read and experiment with the plot */
  howToRead: [string, string, string];
  /** The exact intuition click when dragging sliders */
  mlConnection: string;
}

export interface ConceptDeepDive {
  /** One visceral sentence linking the pure math equation to the exact ML mechanism */
  ahaBridge: string;
  /** Rich multi-step walkthrough turning raw notation into deep understanding */
  stepByStep: [
    { step: string; detail: string },
    { step: string; detail: string },
    { step: string; detail: string },
  ];
  /** The #1 misconception students hit and why the math prevents/explains it */
  pitfall: string;
  /** Explains what the visual simulation represents and how to understand it properly */
  representation: RepresentationGuide;
}

export interface PracticeDrill {
  prompt: string;
  hints: [string, string, string];
  answer: string;
}

export interface BugChallenge {
  id: string;
  title: string;
  prompt: string;
  codeLines: string[];
  /** 1-based line number containing the mathematical/ML bug */
  bugLine: number;
  hint: string;
  fixLine: string;
  fixExplanation: string;
  rootId: string;
  probableAssumption: string;
}

export interface ProofStep {
  step: number;
  title: string;
  latex: string;
  explanation: string;
  /** Partial sim params applied when the student selects this step */
  simParams?: Record<string, number>;
}

export interface Concept {
  id: string;
  sem: number;
  col: number;
  /** College-agnostic stage/track label (never institution course codes) */
  track: string;
  domain: MathDomain;
  category: 'Core Math' | 'AI & ML';
  title: string;
  summary: string;
  /** Everyday analogy connecting raw math to lived experience */
  dailyLifeExample?: string;
  /** Explicitly states where ML pipelines rely on this math */
  whereUsed?: string;
  /** Explicitly states why the math is needed and what breaks without it */
  whyUsed?: string;
  prereqs: string[];
  vizType: VizType;
  /** Optional JSON-driven parameterized simulation overriding vizType */
  dynamicSim?: DynamicSimSpec;
  /** Optional hands-on slider verification mission */
  labMission?: SimLabMission;
  /** Optional interactive code-debugging mini-challenge */
  bugChallenge?: BugChallenge;
  /** Optional step-by-step visual proof scrubber synced to simParams */
  proofSteps?: ProofStep[];
  isDynamic?: boolean;
  supports3D?: boolean;
  requiresNumPyXRay?: boolean;
  libraryShortcut?: LibraryShortcut;
  coreConcepts: CoreConcept[];
  mathLatex: string;
  mlLatex: string;
  symbols?: SymbolMeaning[];
  explanations: Record<ExplanationMode, string>;
  code: string;
  codeNotes: string;
  practice?: PracticeDrill;
  deepDive?: ConceptDeepDive;
  resources: ConceptResource[];
  quiz?: QuizQuestion[];
}

export interface WeakPrerequisiteItem {
  rootId: string;
  conceptId: string;
  sourceQuiz: string;
  createdAt: string;
}

export interface MistakeRecord {
  id: string;
  conceptId: string;
  rootId: string;
  question: string;
  chosenOption: string;
  correctOption: string;
  thinkingError: string;
  probableAssumption: string;
  createdAt: string;
}

export interface CaliberAttempt {
  conceptId: string;
  selfLevel: SelfLevel | 'skipped';
  score: number;
  total: number;
  tierLabel: string;
  completedAt: string;
  setupPlan?: LabSetupPlan;
}

export interface ConceptNote {
  conceptId: string;
  body: string;
  updatedAt: string;
}

export interface LearnerMemoryProfile {
  preferredDepth: ExplanationMode;
  analogyDomain: 'visual_geometry' | 'everyday_realworld' | 'code_first' | 'formal_proof';
  verbosity: 'concise' | 'step_by_step';
  mathComfort: SymbolComfort;
  recurringPatterns: string[];
  strengths: string[];
  updatedAt: string;
}

export interface BridgeCard {
  id: string;
  topic: string;
  title: string;
  intuition: string;
  whereUsed: string;
  whyUsed: string;
  formulaLatex: string;
  numpySnippet: string;
  relatedConceptIds: string[];
  createdAt: string;
}

export type TutorProposedAction =
  | {
      id: string;
      type: 'set_sim_params';
      label: string;
      reason: string;
      params: Record<string, number>;
    }
  | {
      id: string;
      type: 'apply_preset';
      label: string;
      reason: string;
      presetId: string;
    }
  | {
      id: string;
      type: 'flag_weak_root';
      label: string;
      reason: string;
      rootId: string;
    }
  | {
      id: string;
      type: 'jump_to_prereq';
      label: string;
      reason: string;
      conceptId: string;
    }
  | {
      id: string;
      type: 'open_bridge_card';
      label: string;
      reason: string;
      topic: string;
    }
  | {
      id: string;
      type: 'curate_study_track';
      label: string;
      reason: string;
      goalTitle: string;
      conceptIds: string[];
      customTopics?: string[];
    }
  | {
      id: string;
      type: 'open_dynamic_topic';
      label: string;
      reason: string;
      topic: string;
      slug: string;
    };

export interface UserLearningContext {
  displayName?: string;
  year?: AcademicYear;
  goal?: LearnerPersona;
  solidConcepts?: string[];
  refreshConcepts?: string[];
  weakRoots?: string[];
  recentMistakes?: string[];
  lastConceptId?: string | null;
  activeTrackGoal?: string | null;
}

export interface TutorQuickReply {
  id: string;
  label: string;
  prompt: string;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: TutorProposedAction[];
  /** Contextual follow-up choice pills embedded directly in the AI reply (e.g. for broad questions) */
  quickReplies?: TutorQuickReply[];
  appliedActionIds?: string[];
  toolTrace?: string[];
  diagnostic?: string | null;
  fallbackUsed?: boolean;
  blockedByGuardrail?: boolean;
  createdAt: string;
}

export interface UserPreferences {
  displayName: string;
  year: AcademicYear;
  semester: number;
  mode: ExplanationMode;
  persona: LearnerPersona;
  symbolComfort: SymbolComfort;
  trackLens?: LearningTrackLens;
  lastConceptId?: string | null;
  passwordSet?: boolean;
  setupDone: boolean;
}

export interface PortalStatus {
  supabaseConfigured: boolean;
  aiConfigured: boolean;
  aiProvider?: AIProviderKind;
  aiDiagnostic?: string | null;
  googleOAuthEnabled: boolean;
  contactUrl: string | null;
  schemaVersion?: string;
  defaultModel?: string;
}

export interface AuthSessionUser {
  id: string;
  email: string;
  displayName: string;
  isOAuth?: boolean;
  role?: 'student' | 'admin';
}
