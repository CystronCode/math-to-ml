import type {
  BridgeCard,
  CaliberAttempt,
  ConceptNote,
  LearnerMemoryProfile,
  MasteryStatus,
  MistakeRecord,
  ThemePreference,
  UserPreferences,
  WeakPrerequisiteItem,
} from '@/lib/types';

export interface LocalWorkspaceState {
  version: 3;
  preferences: UserPreferences;
  progress: Record<string, MasteryStatus>;
  weakQueue: WeakPrerequisiteItem[];
  mistakes: MistakeRecord[];
  caliberAttempts: Record<string, CaliberAttempt>;
  notes: Record<string, ConceptNote>;
  learnerMemory: LearnerMemoryProfile;
  bridgeCards: BridgeCard[];
}

const LEGACY_STORAGE_KEY_V2 = 'mathtoml:workspace:v2';
const LOCAL_STORAGE_KEY = 'mathtoml:workspace:v3';
const THEME_STORAGE_KEY = 'mathtoml:theme';
const CHANGE_EVENT = 'mathtoml:workspace-changed';
const MAX_BRIDGE_CARDS = 15;

export const DEFAULT_LEARNER_MEMORY: LearnerMemoryProfile = {
  preferredDepth: 'balanced',
  analogyDomain: 'visual_geometry',
  verbosity: 'concise',
  mathComfort: 'comfortable',
  recurringPatterns: [],
  strengths: [],
  updatedAt: '',
};

export const DEFAULT_WORKSPACE_STATE: LocalWorkspaceState = {
  version: 3,
  preferences: {
    displayName: '',
    year: 3,
    semester: 5,
    mode: 'balanced',
    persona: 'intuition_first',
    symbolComfort: 'comfortable',
    lastConceptId: null,
    passwordSet: false,
    setupDone: false,
  },
  progress: {},
  weakQueue: [],
  mistakes: [],
  caliberAttempts: {},
  notes: {},
  learnerMemory: DEFAULT_LEARNER_MEMORY,
  bridgeCards: [],
};

let cachedRaw: string | null = null;
let cachedParsed: LocalWorkspaceState = DEFAULT_WORKSPACE_STATE;

function emitChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

export function subscribeWorkspaceStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

function hydrateParsed(parsed: Partial<LocalWorkspaceState>): LocalWorkspaceState {
  return {
    version: 3,
    preferences: {
      ...DEFAULT_WORKSPACE_STATE.preferences,
      ...(parsed.preferences ?? {}),
    },
    progress: parsed.progress ?? {},
    weakQueue: Array.isArray(parsed.weakQueue) ? parsed.weakQueue : [],
    mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    caliberAttempts: parsed.caliberAttempts ?? {},
    notes: parsed.notes ?? {},
    learnerMemory: {
      ...DEFAULT_LEARNER_MEMORY,
      ...(parsed.learnerMemory ?? {}),
      recurringPatterns: Array.isArray(parsed.learnerMemory?.recurringPatterns)
        ? parsed.learnerMemory.recurringPatterns.slice(0, 8)
        : [],
      strengths: Array.isArray(parsed.learnerMemory?.strengths)
        ? parsed.learnerMemory.strengths.slice(0, 8)
        : [],
    },
    bridgeCards: Array.isArray(parsed.bridgeCards)
      ? parsed.bridgeCards.slice(0, MAX_BRIDGE_CARDS)
      : [],
  };
}

export function getWorkspaceSnapshot(): LocalWorkspaceState {
  if (typeof window === 'undefined') return DEFAULT_WORKSPACE_STATE;
  try {
    let raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const legacyV2 = window.localStorage.getItem(LEGACY_STORAGE_KEY_V2);
      if (legacyV2) {
        const migrated = hydrateParsed(JSON.parse(legacyV2) as Partial<LocalWorkspaceState>);
        const serialized = JSON.stringify(migrated);
        window.localStorage.setItem(LOCAL_STORAGE_KEY, serialized);
        raw = serialized;
      }
    }
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = DEFAULT_WORKSPACE_STATE;
      return cachedParsed;
    }
    cachedParsed = hydrateParsed(JSON.parse(raw) as Partial<LocalWorkspaceState>);
    return cachedParsed;
  } catch {
    return DEFAULT_WORKSPACE_STATE;
  }
}

function writeWorkspaceState(next: LocalWorkspaceState): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(LOCAL_STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedParsed = next;
    emitChange();
    return true;
  } catch {
    return false;
  }
}

export function saveLocalPreferences(partial: Partial<UserPreferences>): boolean {
  const cur = getWorkspaceSnapshot();
  return writeWorkspaceState({
    ...cur,
    preferences: { ...cur.preferences, ...partial },
  });
}

export function setLocalProgress(conceptId: string, status: MasteryStatus | null): boolean {
  const cur = getWorkspaceSnapshot();
  const nextProgress = { ...cur.progress };
  if (status === null) {
    delete nextProgress[conceptId];
  } else {
    nextProgress[conceptId] = status;
  }
  const nextWeak =
    status === 'solid'
      ? cur.weakQueue.filter((w) => w.rootId !== conceptId)
      : cur.weakQueue;
  return writeWorkspaceState({
    ...cur,
    progress: nextProgress,
    weakQueue: nextWeak,
  });
}

export function addLocalWeakPrerequisite(
  conceptId: string,
  rootId: string,
  sourceQuiz = 'Readiness Check'
): boolean {
  const cur = getWorkspaceSnapshot();
  const exists = cur.weakQueue.some((w) => w.rootId === rootId && w.conceptId === conceptId);
  const nextWeak = exists
    ? cur.weakQueue
    : [
        {
          conceptId,
          rootId,
          sourceQuiz,
          createdAt: new Date().toISOString(),
        },
        ...cur.weakQueue,
      ];
  const nextProgress = cur.progress[rootId]
    ? cur.progress
    : { ...cur.progress, [rootId]: 'refresh' as MasteryStatus };
  return writeWorkspaceState({
    ...cur,
    weakQueue: nextWeak,
    progress: nextProgress,
  });
}

export function removeLocalWeakPrerequisite(rootId: string): boolean {
  const cur = getWorkspaceSnapshot();
  return writeWorkspaceState({
    ...cur,
    weakQueue: cur.weakQueue.filter((w) => w.rootId !== rootId),
  });
}

export function addLocalMistake(
  mistake: Omit<MistakeRecord, 'id' | 'createdAt'>
): MistakeRecord | null {
  const cur = getWorkspaceSnapshot();
  const exists = cur.mistakes.some(
    (m) => m.conceptId === mistake.conceptId && m.question === mistake.question
  );
  if (exists) return null;
  const record: MistakeRecord = {
    ...mistake,
    id: `${mistake.conceptId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  writeWorkspaceState({
    ...cur,
    mistakes: [record, ...cur.mistakes].slice(0, 60),
  });
  return record;
}

export function resolveLocalMistake(id: string): boolean {
  const cur = getWorkspaceSnapshot();
  return writeWorkspaceState({
    ...cur,
    mistakes: cur.mistakes.filter((m) => m.id !== id),
  });
}

export function saveLocalCaliberAttempt(attempt: CaliberAttempt): boolean {
  const cur = getWorkspaceSnapshot();
  return writeWorkspaceState({
    ...cur,
    caliberAttempts: {
      ...cur.caliberAttempts,
      [attempt.conceptId]: attempt,
    },
  });
}

export function saveLocalNote(conceptId: string, body: string): boolean {
  const cur = getWorkspaceSnapshot();
  const trimmed = body.trim();
  const nextNotes = { ...cur.notes };
  if (trimmed) {
    nextNotes[conceptId] = {
      conceptId,
      body: trimmed,
      updatedAt: new Date().toISOString(),
    };
  } else {
    delete nextNotes[conceptId];
  }
  return writeWorkspaceState({
    ...cur,
    notes: nextNotes,
  });
}

export function saveLocalLearnerMemory(partial: Partial<LearnerMemoryProfile>): boolean {
  const cur = getWorkspaceSnapshot();
  const next: LearnerMemoryProfile = {
    ...cur.learnerMemory,
    ...partial,
    recurringPatterns: (partial.recurringPatterns ?? cur.learnerMemory.recurringPatterns).slice(
      0,
      8
    ),
    strengths: (partial.strengths ?? cur.learnerMemory.strengths).slice(0, 8),
    updatedAt: new Date().toISOString(),
  };
  return writeWorkspaceState({
    ...cur,
    learnerMemory: next,
  });
}

export function resetLocalLearnerMemory(): boolean {
  const cur = getWorkspaceSnapshot();
  return writeWorkspaceState({
    ...cur,
    learnerMemory: { ...DEFAULT_LEARNER_MEMORY, updatedAt: new Date().toISOString() },
  });
}

export function saveLocalBridgeCard(card: BridgeCard): boolean {
  const cur = getWorkspaceSnapshot();
  const deduped = cur.bridgeCards.filter(
    (c) => c.id !== card.id && c.topic.toLowerCase() !== card.topic.toLowerCase()
  );
  return writeWorkspaceState({
    ...cur,
    bridgeCards: [card, ...deduped].slice(0, MAX_BRIDGE_CARDS),
  });
}

export function deleteLocalBridgeCard(id: string): boolean {
  const cur = getWorkspaceSnapshot();
  return writeWorkspaceState({
    ...cur,
    bridgeCards: cur.bridgeCards.filter((c) => c.id !== id),
  });
}

export function resetLocalData() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY_V2);
    cachedRaw = null;
    cachedParsed = DEFAULT_WORKSPACE_STATE;
    emitChange();
  } catch {
    // ignore
  }
}

export function getStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore
  }
  return 'system';
}

export function storeTheme(theme: ThemePreference) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}
