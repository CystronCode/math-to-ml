'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { normalizeWeakRootCandidate } from '@/lib/labConfigurator';
import {
  addLocalMistake,
  addLocalWeakPrerequisite,
  cacheLocalGeneratedConcept,
  DEFAULT_LEARNER_MEMORY,
  DEFAULT_WORKSPACE_STATE,
  deleteLocalBridgeCard,
  getStoredTheme,
  getWorkspaceSnapshot,
  markLocalMissionCompleted,
  recordLocalDominoAttempt,
  removeLocalWeakPrerequisite,
  resetLocalData,
  resetLocalLearnerMemory,
  resolveLocalMistake,
  saveLocalBridgeCard,
  saveLocalCaliberAttempt,
  saveLocalCuratedTrack,
  saveLocalLearnerMemory,
  saveLocalNote,
  saveLocalPreferences,
  setLocalProgress,
  storeTheme,
  subscribeWorkspaceStore,
} from '@/lib/guestStorage';
import type {
  AcademicYear,
  AuthSessionUser,
  BridgeCard,
  CaliberAttempt,
  Concept,
  ConceptNote,
  CuratedTrack,
  LearnerMemoryProfile,
  LearnerPersona,
  MasteryBelief,
  MasteryStatus,
  MistakeRecord,
  PortalStatus,
  SymbolComfort,
  ThemePreference,
  UserPreferences,
  WeakPrerequisiteItem,
} from '@/lib/types';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastState {
  message: string;
  action?: ToastAction;
}

interface PortalContextValue {
  user: AuthSessionUser | null;
  authLoading: boolean;
  status: PortalStatus;
  isOnline: boolean;
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemePreference) => void;
  preferences: UserPreferences;
  progress: Record<string, MasteryStatus>;
  weakQueue: WeakPrerequisiteItem[];
  mistakes: MistakeRecord[];
  caliberAttempts: Record<string, CaliberAttempt>;
  notes: Record<string, ConceptNote>;
  learnerMemory: LearnerMemoryProfile;
  bridgeCards: BridgeCard[];
  masteryBeliefs: Record<string, MasteryBelief>;
  curatedTrack: CuratedTrack | null;
  generatedConcepts: Record<string, Concept>;
  completedMissions: Record<string, boolean>;
  setCuratedTrack: (track: CuratedTrack | null) => Promise<void>;
  recordAttemptDomino: (
    conceptId: string,
    prereqIds: string[],
    correct: boolean,
    depthWeight?: number
  ) => void;
  cacheGeneratedConcept: (concept: Concept) => void;
  markMissionCompleted: (missionKey: string, conceptId: string, prereqIds: string[]) => void;
  preferencesOpen: boolean;
  setPreferencesOpen: (open: boolean) => void;
  cmdkOpen: boolean;
  setCmdkOpen: (open: boolean) => void;
  activeBridgeCard: BridgeCard | null;
  setActiveBridgeCard: (card: BridgeCard | null) => void;
  openOutsideTopicRequest: (topic: string) => void;
  pendingOutsideTopic: string | null;
  clearPendingOutsideTopic: () => void;
  syncError: string | null;
  clearSyncError: () => void;
  toast: ToastState | null;
  showToast: (msg: string, action?: ToastAction) => void;
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  setConceptStatus: (conceptId: string, mastery: MasteryStatus | null) => Promise<void>;
  flagWeakPrerequisite: (
    conceptId: string,
    rootId: string,
    sourceQuiz?: string
  ) => Promise<void>;
  resolveWeakPrerequisite: (rootId: string) => Promise<void>;
  recordMistake: (mistake: Omit<MistakeRecord, 'id' | 'createdAt'>) => Promise<void>;
  resolveMistake: (id: string) => Promise<void>;
  saveCaliberAttempt: (attempt: CaliberAttempt) => Promise<void>;
  saveConceptNote: (conceptId: string, body: string) => Promise<void>;
  deleteConceptNote: (conceptId: string) => Promise<void>;
  updateLearnerMemory: (partial: Partial<LearnerMemoryProfile>) => Promise<void>;
  resetLearnerMemory: () => Promise<void>;
  saveBridgeCard: (card: BridgeCard) => void;
  deleteBridgeCard: (id: string) => void;
  resetLocalWorkspace: () => void;
  signOut: () => Promise<void>;
}

const DEFAULT_STATUS: PortalStatus = {
  supabaseConfigured: false,
  aiConfigured: false,
  googleOAuthEnabled: false,
  contactUrl: null,
};

const PortalContext = createContext<PortalContextValue | null>(null);

function semToYear(sem: number): AcademicYear {
  if (sem <= 2) return 1;
  if (sem <= 4) return 2;
  if (sem <= 6) return 3;
  return 4;
}

function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

function getOnlineSnapshot() {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

function normalizePersona(val: unknown, fallbackMode: string): LearnerPersona {
  if (
    val === 'intuition_first' ||
    val === 'builder' ||
    val === 'exam_sprint' ||
    val === 'pre_class'
  ) {
    return val;
  }
  return fallbackMode === 'intuition'
    ? 'intuition_first'
    : fallbackMode === 'exam'
      ? 'exam_sprint'
      : 'builder';
}

function normalizeComfort(val: unknown): SymbolComfort {
  if (val === 'anxious' || val === 'comfortable' || val === 'proof_ready') return val;
  return 'comfortable';
}

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const local = useSyncExternalStore(
    subscribeWorkspaceStore,
    getWorkspaceSnapshot,
    () => DEFAULT_WORKSPACE_STATE
  );
  const isOnline = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, () => true);

  const [status, setStatus] = useState<PortalStatus>(DEFAULT_STATUS);
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [systemDark, setSystemDark] = useState(false);

  const [dbPreferences, setDbPreferences] = useState<UserPreferences>(
    DEFAULT_WORKSPACE_STATE.preferences
  );
  const [dbProgress, setDbProgress] = useState<Record<string, MasteryStatus>>({});
  const [dbWeakQueue, setDbWeakQueue] = useState<WeakPrerequisiteItem[]>([]);
  const [dbNotes, setDbNotes] = useState<Record<string, ConceptNote>>({});
  const [dbMistakes, setDbMistakes] = useState<MistakeRecord[]>([]);
  const [dbCaliberAttempts, setDbCaliberAttempts] = useState<Record<string, CaliberAttempt>>({});
  const [dbLearnerMemory, setDbLearnerMemory] =
    useState<LearnerMemoryProfile>(DEFAULT_LEARNER_MEMORY);
  const [dbCuratedTrack, setDbCuratedTrack] = useState<CuratedTrack | null>(null);

  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [activeBridgeCard, setActiveBridgeCard] = useState<BridgeCard | null>(null);
  const [pendingOutsideTopic, setPendingOutsideTopic] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, action?: ToastAction) => {
    setToast({ message, action });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 4800 : 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Hydrate theme preference and listen to OS dark mode changes
  useEffect(() => {
    const initial = getStoredTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const syncId = setTimeout(() => {
      setThemeState(initial);
      setSystemDark(mq.matches);
    }, 0);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => {
      clearTimeout(syncId);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    theme === 'dark' || (theme === 'system' && systemDark) ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    storeTheme(next);
  }, []);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadUserWorkspace = useCallback(async (userId: string) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const [profRes, progRes, weakRes, noteRes, mistakeRes, caliberRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle(),
      supabase.from('concept_progress').select('concept_id, status').eq('user_id', userId),
      supabase
        .from('weak_prerequisites')
        .select('concept_id, root_id, source_quiz, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase.from('concept_notes').select('concept_id, body, updated_at').eq('user_id', userId),
      supabase
        .from('learner_mistakes')
        .select(
          'id, concept_id, root_id, question, chosen_option, correct_option, thinking_error, probable_assumption, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(60),
      supabase
        .from('caliber_attempts')
        .select('concept_id, self_level, score, total, tier_label, completed_at')
        .eq('user_id', userId),
    ]);

    if (profRes.data) {
      const role = profRes.data.role === 'admin' ? 'admin' : 'student';
      setUser((prev) => (prev && prev.id === userId ? { ...prev, role } : prev));
      const sem = Math.min(7, Math.max(1, Number(profRes.data.semester) || 5));
      const mode =
        profRes.data.explanation_mode === 'intuition' || profRes.data.explanation_mode === 'exam'
          ? profRes.data.explanation_mode
          : 'balanced';
      setDbPreferences({
        displayName: profRes.data.display_name ?? '',
        year: semToYear(sem),
        semester: sem,
        mode,
        persona: normalizePersona(profRes.data.persona, mode),
        symbolComfort: normalizeComfort(profRes.data.symbol_comfort),
        lastConceptId: profRes.data.last_concept_id ?? null,
        passwordSet: true,
        setupDone: Boolean(profRes.data.setup_done || profRes.data.display_name),
      });
      const rawMem = profRes.data.learner_memory as Partial<LearnerMemoryProfile> | null;
      setDbLearnerMemory({
        ...DEFAULT_LEARNER_MEMORY,
        ...(rawMem ?? {}),
        preferredDepth: rawMem?.preferredDepth ?? mode,
        recurringPatterns: Array.isArray(rawMem?.recurringPatterns)
          ? rawMem.recurringPatterns.slice(0, 8)
          : [],
        strengths: Array.isArray(rawMem?.strengths) ? rawMem.strengths.slice(0, 8) : [],
      });
      const rawTrack = (profRes.data as Record<string, unknown>).curated_track as
        | CuratedTrack
        | null
        | undefined;
      if (rawTrack && Array.isArray(rawTrack.steps)) {
        setDbCuratedTrack(rawTrack);
      } else {
        setDbCuratedTrack(null);
      }
    } else {
      setDbPreferences({
        ...DEFAULT_WORKSPACE_STATE.preferences,
        setupDone: false,
      });
      setDbLearnerMemory(DEFAULT_LEARNER_MEMORY);
      setDbCuratedTrack(null);
    }

    const nextProgress: Record<string, MasteryStatus> = {};
    for (const row of progRes.data ?? []) {
      if (row.status === 'refresh' || row.status === 'getting_clear' || row.status === 'solid') {
        nextProgress[row.concept_id] = row.status;
      }
    }
    setDbProgress(nextProgress);

    setDbWeakQueue(
      (weakRes.data ?? []).map((row) => ({
        conceptId: row.concept_id,
        rootId: row.root_id,
        sourceQuiz: row.source_quiz ?? 'Readiness Check',
        createdAt: row.created_at ?? new Date().toISOString(),
      }))
    );

    const nextNotes: Record<string, ConceptNote> = {};
    for (const row of noteRes.data ?? []) {
      nextNotes[row.concept_id] = {
        conceptId: row.concept_id,
        body: row.body,
        updatedAt: row.updated_at ?? new Date().toISOString(),
      };
    }
    setDbNotes(nextNotes);

    if (!mistakeRes.error && mistakeRes.data) {
      setDbMistakes(
        mistakeRes.data.map((row) => ({
          id: row.id,
          conceptId: row.concept_id,
          rootId: row.root_id,
          question: row.question,
          chosenOption: row.chosen_option,
          correctOption: row.correct_option,
          thinkingError: row.thinking_error,
          probableAssumption: row.probable_assumption ?? '',
          createdAt: row.created_at ?? new Date().toISOString(),
        }))
      );
    }

    if (!caliberRes.error && caliberRes.data) {
      const localCaliber = getWorkspaceSnapshot().caliberAttempts;
      const nextCaliber: Record<string, CaliberAttempt> = {};
      for (const row of caliberRes.data) {
        nextCaliber[row.concept_id] = {
          conceptId: row.concept_id,
          selfLevel:
            row.self_level === 'beginner' ||
            row.self_level === 'intermediate' ||
            row.self_level === 'expert'
              ? row.self_level
              : 'skipped',
          score: Number(row.score) || 0,
          total: Number(row.total) || 5,
          tierLabel: row.tier_label ?? '',
          completedAt: row.completed_at ?? new Date().toISOString(),
          setupPlan: localCaliber[row.concept_id]?.setupPlan,
        };
      }
      setDbCaliberAttempts(nextCaliber);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const statusPromise = fetch('/api/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : DEFAULT_STATUS))
      .then((d: PortalStatus) => {
        if (active) setStatus(d);
        return d;
      })
      .catch(() => DEFAULT_STATUS);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      statusPromise.finally(() => {
        if (active) setAuthLoading(false);
      });
      return () => {
        active = false;
      };
    }

    Promise.all([statusPromise, supabase.auth.getUser()])
      .then(async ([, { data }]) => {
        if (!active) return;
        const u = data.user;
        if (u) {
          const isOAuth = u.app_metadata?.provider === 'google';
          setUser({
            id: u.id,
            email: u.email ?? '',
            displayName: (u.user_metadata?.display_name as string | undefined) ?? '',
            isOAuth,
          });
          await loadUserWorkspace(u.id);
        } else {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      const u = session?.user;
      if (u) {
        const isOAuth = u.app_metadata?.provider === 'google';
        setUser((prev) => ({
          id: u.id,
          email: u.email ?? '',
          displayName: (u.user_metadata?.display_name as string | undefined) ?? '',
          isOAuth,
          role: prev?.id === u.id ? prev.role : undefined,
        }));
        await loadUserWorkspace(u.id);
      } else {
        setUser(null);
        setDbPreferences(DEFAULT_WORKSPACE_STATE.preferences);
        setDbProgress({});
        setDbWeakQueue([]);
        setDbNotes({});
        setDbMistakes([]);
        setDbCaliberAttempts({});
        setDbLearnerMemory(DEFAULT_LEARNER_MEMORY);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadUserWorkspace]);

  const preferences = user ? dbPreferences : local.preferences;
  const progress = user ? dbProgress : local.progress;
  const weakQueue = user ? dbWeakQueue : local.weakQueue;
  const mistakes = user ? dbMistakes : local.mistakes;
  const caliberAttempts = user ? dbCaliberAttempts : local.caliberAttempts;
  const notes = user ? dbNotes : local.notes;
  const learnerMemory = user ? dbLearnerMemory : local.learnerMemory;
  const bridgeCards = local.bridgeCards;
  const masteryBeliefs = local.masteryBeliefs;
  const curatedTrack = user ? (dbCuratedTrack ?? local.curatedTrack) : local.curatedTrack;
  const generatedConcepts = local.generatedConcepts;
  const completedMissions = local.completedMissions;

  const setCuratedTrack = useCallback(
    async (track: CuratedTrack | null) => {
      saveLocalCuratedTrack(track);
      if (user) {
        setDbCuratedTrack(track);
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from('profiles')
            .update({ curated_track: track, updated_at: new Date().toISOString() })
            .eq('id', user.id);
          if (error && error.code !== '42703') {
            console.warn('Could not persist curated_track to cloud profile:', error.message);
          }
        }
      }
    },
    [user]
  );

  const recordAttemptDomino = useCallback(
    (conceptId: string, prereqIds: string[], correct: boolean, depthWeight = 1.0) => {
      recordLocalDominoAttempt(conceptId, prereqIds, correct, depthWeight);
    },
    []
  );

  const cacheGeneratedConcept = useCallback((concept: Concept) => {
    cacheLocalGeneratedConcept(concept);
  }, []);

  const markMissionCompleted = useCallback(
    (missionKey: string, conceptId: string, prereqIds: string[]) => {
      const already = local.completedMissions[missionKey];
      markLocalMissionCompleted(missionKey, conceptId, prereqIds);
      if (!already) {
        showToast('Hands-on Lab Mission verified · Mastery updated');
      }
    },
    [local.completedMissions, showToast]
  );

  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      if (!user) {
        saveLocalPreferences(partial);
        return;
      }
      const prev = dbPreferences;
      const next = { ...prev, ...partial };
      setDbPreferences(next);
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const sem = Math.min(7, Math.max(1, next.semester));
      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        display_name: next.displayName,
        semester: sem,
        explanation_mode: next.mode,
        persona: next.persona,
        symbol_comfort: next.symbolComfort,
        last_concept_id: next.lastConceptId ?? null,
        setup_done: next.setupDone,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        if (error.code === '42703') {
          const retry = await supabase.from('profiles').upsert({
            id: user.id,
            display_name: next.displayName,
            semester: sem,
            explanation_mode: next.mode,
            updated_at: new Date().toISOString(),
          });
          if (!retry.error) return;
        }
        setDbPreferences(prev);
        setSyncError('Could not save preferences to your account. Check your connection and retry.');
      }
    },
    [user, dbPreferences]
  );

  const setConceptStatus = useCallback(
    async (conceptId: string, mastery: MasteryStatus | null) => {
      if (!user) {
        setLocalProgress(conceptId, mastery);
        return;
      }
      const prevProgress = dbProgress;
      const prevWeak = dbWeakQueue;
      setDbProgress((prev) => {
        const copy = { ...prev };
        if (mastery === null) delete copy[conceptId];
        else copy[conceptId] = mastery;
        return copy;
      });
      if (mastery === 'solid') {
        setDbWeakQueue((prev) => prev.filter((w) => w.rootId !== conceptId));
      }
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const { error } =
        mastery === null
          ? await supabase
              .from('concept_progress')
              .delete()
              .eq('user_id', user.id)
              .eq('concept_id', conceptId)
          : await supabase.from('concept_progress').upsert({
              user_id: user.id,
              concept_id: conceptId,
              status: mastery,
              updated_at: new Date().toISOString(),
            });
      if (mastery === 'solid' && !error) {
        await supabase
          .from('weak_prerequisites')
          .delete()
          .eq('user_id', user.id)
          .eq('root_id', conceptId);
      }
      if (error) {
        setDbProgress(prevProgress);
        setDbWeakQueue(prevWeak);
        setSyncError('Could not sync mastery progress. Your previous state was restored.');
      }
    },
    [user, dbProgress, dbWeakQueue]
  );

  const flagWeakPrerequisite = useCallback(
    async (conceptId: string, rootId: string, sourceQuiz = 'Readiness Check') => {
      const validRootId = normalizeWeakRootCandidate(conceptId, rootId);
      if (!validRootId) return;

      addLocalWeakPrerequisite(conceptId, validRootId, sourceQuiz);
      if (!user) {
        return;
      }

      setDbWeakQueue((prev) => {
        if (prev.some((w) => w.rootId === validRootId && w.conceptId === conceptId)) return prev;
        return [
          {
            conceptId,
            rootId: validRootId,
            sourceQuiz,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ];
      });
      setDbProgress((prev) => (prev[validRootId] ? prev : { ...prev, [validRootId]: 'refresh' }));
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      // ignoreDuplicates: true executes INSERT ... ON CONFLICT DO NOTHING so flagging never fails if UPDATE RLS is missing
      const { error } = await supabase.from('weak_prerequisites').upsert(
        {
          user_id: user.id,
          concept_id: conceptId,
          root_id: validRootId,
          source_quiz: sourceQuiz,
        },
        { onConflict: 'user_id,concept_id,root_id', ignoreDuplicates: true }
      );
      if (error) {
        console.warn('weak_prerequisites cloud sync failed; kept local queue:', error.message);
        return;
      }
      if (!dbProgress[validRootId]) {
        await supabase.from('concept_progress').upsert(
          {
            user_id: user.id,
            concept_id: validRootId,
            status: 'refresh',
          },
          { onConflict: 'user_id,concept_id', ignoreDuplicates: true }
        );
      }
    },
    [user, dbProgress]
  );

  const resolveWeakPrerequisite = useCallback(
    async (rootId: string) => {
      if (!user) {
        removeLocalWeakPrerequisite(rootId);
        return;
      }
      const prevWeak = dbWeakQueue;
      setDbWeakQueue((prev) => prev.filter((w) => w.rootId !== rootId));
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const { error } = await supabase
        .from('weak_prerequisites')
        .delete()
        .eq('user_id', user.id)
        .eq('root_id', rootId);
      if (error) {
        setDbWeakQueue(prevWeak);
        setSyncError('Could not update weak prerequisite queue.');
      }
    },
    [user, dbWeakQueue]
  );

  const recordMistake = useCallback(
    async (mistake: Omit<MistakeRecord, 'id' | 'createdAt'>) => {
      if (!user) {
        addLocalMistake(mistake);
        return;
      }
      const exists = dbMistakes.some(
        (m) => m.conceptId === mistake.conceptId && m.question === mistake.question
      );
      if (exists) return;
      const record: MistakeRecord = {
        ...mistake,
        id: `${mistake.conceptId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      const prevMistakes = dbMistakes;
      setDbMistakes((prev) => [record, ...prev].slice(0, 60));
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const { error } = await supabase.from('learner_mistakes').insert({
        id: record.id,
        user_id: user.id,
        concept_id: record.conceptId,
        root_id: record.rootId,
        question: record.question,
        chosen_option: record.chosenOption,
        correct_option: record.correctOption,
        thinking_error: record.thinkingError,
        probable_assumption: record.probableAssumption,
      });
      if (error) {
        setDbMistakes(prevMistakes);
      }
    },
    [user, dbMistakes]
  );

  const resolveMistake = useCallback(
    async (id: string) => {
      if (!user) {
        resolveLocalMistake(id);
        return;
      }
      const prevMistakes = dbMistakes;
      setDbMistakes((prev) => prev.filter((m) => m.id !== id));
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const { error } = await supabase
        .from('learner_mistakes')
        .delete()
        .eq('user_id', user.id)
        .eq('id', id);
      if (error) {
        setDbMistakes(prevMistakes);
      }
    },
    [user, dbMistakes]
  );

  const saveCaliberAttempt = useCallback(
    async (attempt: CaliberAttempt) => {
      // Always persist rich local setupPlan so tailored Lab settings survive reloads
      saveLocalCaliberAttempt(attempt);
      if (!user) {
        return;
      }
      const prev = dbCaliberAttempts;
      setDbCaliberAttempts((cur) => ({ ...cur, [attempt.conceptId]: attempt }));
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const { error } = await supabase.from('caliber_attempts').upsert(
        {
          user_id: user.id,
          concept_id: attempt.conceptId,
          self_level: attempt.selfLevel,
          score: attempt.score,
          total: attempt.total,
          tier_label: attempt.tierLabel,
          completed_at: attempt.completedAt,
        },
        { onConflict: 'user_id,concept_id' }
      );
      if (error) {
        setDbCaliberAttempts(prev);
      }
    },
    [user, dbCaliberAttempts]
  );

  const saveConceptNote = useCallback(
    async (conceptId: string, body: string) => {
      const trimmed = body.trim();
      if (!user) {
        const ok = saveLocalNote(conceptId, trimmed);
        if (!ok) setSyncError('Browser storage is full. Export or clear old notes to save more.');
        return;
      }
      const prevNotes = dbNotes;
      const supabase = createSupabaseBrowserClient();
      if (!trimmed) {
        setDbNotes((prev) => {
          const copy = { ...prev };
          delete copy[conceptId];
          return copy;
        });
        const { error } = await supabase!
          .from('concept_notes')
          .delete()
          .eq('user_id', user.id)
          .eq('concept_id', conceptId);
        if (error) {
          setDbNotes(prevNotes);
          setSyncError('Could not delete note.');
        }
        return;
      }
      const now = new Date().toISOString();
      setDbNotes((prev) => ({
        ...prev,
        [conceptId]: { conceptId, body: trimmed, updatedAt: now },
      }));
      const { error } = await supabase!.from('concept_notes').upsert(
        {
          user_id: user.id,
          concept_id: conceptId,
          body: trimmed,
          updated_at: now,
        },
        { onConflict: 'user_id,concept_id' }
      );
      if (error) {
        setDbNotes(prevNotes);
        setSyncError('Could not save note to cloud storage.');
      }
    },
    [user, dbNotes]
  );

  const deleteConceptNote = useCallback(
    async (conceptId: string) => {
      await saveConceptNote(conceptId, '');
    },
    [saveConceptNote]
  );

  const updateLearnerMemory = useCallback(
    async (partial: Partial<LearnerMemoryProfile>) => {
      if (!user) {
        saveLocalLearnerMemory(partial);
        return;
      }
      const prev = dbLearnerMemory;
      const next: LearnerMemoryProfile = {
        ...prev,
        ...partial,
        recurringPatterns: (partial.recurringPatterns ?? prev.recurringPatterns).slice(0, 8),
        strengths: (partial.strengths ?? prev.strengths).slice(0, 8),
        updatedAt: new Date().toISOString(),
      };
      setDbLearnerMemory(next);
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const { error } = await supabase
        .from('profiles')
        .update({ learner_memory: next, updated_at: next.updatedAt })
        .eq('id', user.id);
      if (error) {
        setDbLearnerMemory(prev);
        setSyncError('Could not update tutor memory in cloud storage.');
      }
    },
    [user, dbLearnerMemory]
  );

  const resetLearnerMemory = useCallback(async () => {
    if (!user) {
      resetLocalLearnerMemory();
      showToast('Tutor memory cleared');
      return;
    }
    const fresh: LearnerMemoryProfile = {
      ...DEFAULT_LEARNER_MEMORY,
      updatedAt: new Date().toISOString(),
    };
    setDbLearnerMemory(fresh);
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase
        .from('profiles')
        .update({ learner_memory: fresh, updated_at: fresh.updatedAt })
        .eq('id', user.id);
    }
    showToast('Tutor memory cleared');
  }, [user, showToast]);

  const saveBridgeCard = useCallback((card: BridgeCard) => {
    saveLocalBridgeCard(card);
  }, []);

  const deleteBridgeCard = useCallback((id: string) => {
    deleteLocalBridgeCard(id);
  }, []);

  const openOutsideTopicRequest = useCallback((topic: string) => {
    setPendingOutsideTopic(topic.trim());
  }, []);

  const clearPendingOutsideTopic = useCallback(() => {
    setPendingOutsideTopic(null);
  }, []);

  const resetLocalWorkspace = useCallback(() => {
    resetLocalData();
    showToast('Local workspace data cleared');
  }, [showToast]);

  const signOut = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    // Clear shared-device local state on sign-out to prevent cross-account leaks
    resetLocalData();
    setUser(null);
    setDbPreferences(DEFAULT_WORKSPACE_STATE.preferences);
    setDbProgress({});
    setDbWeakQueue([]);
    setDbNotes({});
    setDbMistakes([]);
    setDbCaliberAttempts({});
    setDbLearnerMemory(DEFAULT_LEARNER_MEMORY);
    showToast('Signed out');
  }, [showToast]);

  const value = useMemo<PortalContextValue>(
    () => ({
      user,
      authLoading,
      status,
      isOnline,
      theme,
      resolvedTheme,
      setTheme,
      preferences,
      progress,
      weakQueue,
      mistakes,
      caliberAttempts,
      notes,
      learnerMemory,
      bridgeCards,
      masteryBeliefs,
      curatedTrack,
      generatedConcepts,
      completedMissions,
      setCuratedTrack,
      recordAttemptDomino,
      cacheGeneratedConcept,
      markMissionCompleted,
      preferencesOpen,
      setPreferencesOpen,
      cmdkOpen,
      setCmdkOpen,
      activeBridgeCard,
      setActiveBridgeCard,
      openOutsideTopicRequest,
      pendingOutsideTopic,
      clearPendingOutsideTopic,
      syncError,
      clearSyncError: () => setSyncError(null),
      toast,
      showToast,
      updatePreferences,
      setConceptStatus,
      flagWeakPrerequisite,
      resolveWeakPrerequisite,
      recordMistake,
      resolveMistake,
      saveCaliberAttempt,
      saveConceptNote,
      deleteConceptNote,
      updateLearnerMemory,
      resetLearnerMemory,
      saveBridgeCard,
      deleteBridgeCard,
      resetLocalWorkspace,
      signOut,
    }),
    [
      user,
      authLoading,
      status,
      isOnline,
      theme,
      resolvedTheme,
      setTheme,
      preferences,
      progress,
      weakQueue,
      mistakes,
      caliberAttempts,
      notes,
      learnerMemory,
      bridgeCards,
      masteryBeliefs,
      curatedTrack,
      generatedConcepts,
      completedMissions,
      setCuratedTrack,
      recordAttemptDomino,
      cacheGeneratedConcept,
      markMissionCompleted,
      preferencesOpen,
      cmdkOpen,
      activeBridgeCard,
      openOutsideTopicRequest,
      pendingOutsideTopic,
      clearPendingOutsideTopic,
      syncError,
      toast,
      showToast,
      updatePreferences,
      setConceptStatus,
      flagWeakPrerequisite,
      resolveWeakPrerequisite,
      recordMistake,
      resolveMistake,
      saveCaliberAttempt,
      saveConceptNote,
      deleteConceptNote,
      updateLearnerMemory,
      resetLearnerMemory,
      saveBridgeCard,
      deleteBridgeCard,
      resetLocalWorkspace,
      signOut,
    ]
  );

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used inside PortalProvider');
  }
  return ctx;
}
