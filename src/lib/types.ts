export type ExplanationMode = 'intuition' | 'balanced' | 'exam';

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
}

export interface ConceptResource {
  type: 'Book' | 'Video';
  source: string;
  ref: string;
  focus: string;
  url: string;
  needsReview?: boolean;
}

export interface QuizQuestion {
  q: string;
  opts: string[];
  ans: number;
  rootId: string;
  explain: string;
  probableAssumption?: string;
}

export interface PracticeDrill {
  prompt: string;
  hints: [string, string, string];
  answer: string;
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
  /** Explicitly states where ML pipelines rely on this math */
  whereUsed?: string;
  /** Explicitly states why the math is needed and what breaks without it */
  whyUsed?: string;
  prereqs: string[];
  vizType: VizType;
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
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: TutorProposedAction[];
  appliedActionIds?: string[];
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
  lastConceptId?: string | null;
  passwordSet?: boolean;
  setupDone: boolean;
}

export interface PortalStatus {
  supabaseConfigured: boolean;
  aiConfigured: boolean;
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
}
