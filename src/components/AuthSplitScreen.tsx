'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import {
  CONCEPTS,
  PREVIEW_NODES,
  TOTAL_EDGES,
  WORKFLOW_HIGHLIGHTS,
  YEAR_OPTIONS,
} from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  getPasswordStrength,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
} from '@/lib/validation';
import type { AcademicYear, ExplanationMode, LearnerPersona } from '@/lib/types';

interface AuthSplitScreenProps {
  initialMode: 'signin' | 'signup' | 'reset';
}

export function AuthSplitScreen({ initialMode }: AuthSplitScreenProps) {
  const router = useRouter();
  const { user, status, preferences, updatePreferences, showToast } = usePortal();

  const mode = initialMode;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [flowStep, setFlowStep] = useState<'auth' | 'password' | 'recovery' | 'details' | 'goal'>(
    'auth'
  );
  const [onbName, setOnbName] = useState(preferences.displayName || user?.displayName || '');
  const [onbYear, setOnbYear] = useState<AcademicYear>(preferences.year || 3);
  const [onbGoal, setOnbGoal] = useState<LearnerPersona>(preferences.persona || 'intuition_first');

  // Strictly user-driven selection (zero autonomous timers)
  const [previewIdx, setPreviewIdx] = useState(0);
  const [highlightIdx, setHighlightIdx] = useState(0);

  // Reactively advance post-OAuth onboarding or password-recovery completion once user hydrates
  useEffect(() => {
    if (!user) return;
    if (mode === 'reset') {
      const t = setTimeout(() => setFlowStep('recovery'), 0);
      return () => clearTimeout(t);
    }
    if (!preferences.setupDone && flowStep === 'auth') {
      const nextStep = user.isOAuth ? 'password' : 'details';
      const t = setTimeout(() => {
        setOnbName((cur) => cur || user.displayName || '');
        setFlowStep(nextStep);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [user, mode, preferences.setupDone, flowStep]);

  const strength = getPasswordStrength(password);
  const activePreview = PREVIEW_NODES[previewIdx] ?? PREVIEW_NODES[0];
  const activeHighlight = WORKFLOW_HIGHLIGHTS[highlightIdx] ?? WORKFLOW_HIGHLIGHTS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('Cloud sign-in is offline in this environment. Continue in Guest Mode below.');
      return;
    }

    if (mode === 'reset') {
      const parsed = resetPasswordSchema.safeParse({ email });
      if (!parsed.success) {
        setErrorMsg(parsed.error.issues[0]?.message ?? 'Enter a valid email.');
        return;
      }
      setBusy(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) setErrorMsg(error.message);
        else {
          setSuccessMsg(
            `Password reset instructions sent to ${parsed.data.email}. Open the link in your inbox to set a new password.`
          );
        }
      } catch {
        setErrorMsg('Could not reach authentication server.');
      } finally {
        setBusy(false);
      }
      return;
    }

    const schema = mode === 'signup' ? signUpSchema : signInSchema;
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Check your email and password.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/map`,
          },
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
          setFlowStep('details');
        } else {
          setSuccessMsg(
            `Account created for ${parsed.data.email}. Confirm your email via the link in your inbox, then sign in.`
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        showToast('Signed in');
        router.push('/map');
      }
    } catch {
      setErrorMsg('Authentication request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleOAuth() {
    setErrorMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('Cloud sign-in is offline in this environment. Continue in Guest Mode below.');
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/login`,
      },
    });
    if (error) setErrorMsg(error.message);
  }

  async function handleSetNewPassword(e: React.FormEvent, isRecovery: boolean) {
    e.preventDefault();
    setErrorMsg(null);
    const parsed = updatePasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Check your password.');
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    if (isRecovery) {
      showToast('Password updated');
      router.push('/map');
      return;
    }
    await updatePreferences({ passwordSet: true });
    setFlowStep('details');
  }

  async function handleCompleteOnboarding() {
    if (!onbName.trim()) {
      setErrorMsg('Please enter your name.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    const yearInfo = YEAR_OPTIONS.find((y) => y.year === onbYear) ?? YEAR_OPTIONS[2];
    const modeVal: ExplanationMode =
      onbGoal === 'intuition_first'
        ? 'intuition'
        : onbGoal === 'exam_sprint'
          ? 'exam'
          : 'balanced';

    await updatePreferences({
      displayName: onbName.trim(),
      year: onbYear,
      semester: yearInfo.defaultSem,
      persona: onbGoal,
      mode: modeVal,
      setupDone: true,
    });
    setBusy(false);
    showToast(`Pathway set for ${yearInfo.label}`);
    router.push('/map');
  }

  const strengthColors = [
    'bg-[var(--crimson)]',
    'bg-[var(--amber)]',
    'bg-[var(--accent)]',
    'bg-[var(--sage)]',
  ];

  return (
    <div className="min-h-dvh w-full grid grid-cols-1 lg:grid-cols-2 bg-[var(--canvas)]">
      {/* LEFT PANEL: Quiet Archival Paper Auth Column */}
      <div className="flex flex-col justify-between bg-[var(--surface)] lg:border-r border-[var(--border-hairline)] px-6 sm:px-8 py-8 min-h-dvh">
        <div className="flex items-center justify-between max-w-[432px] w-full mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[6px] bg-[var(--text-primary)] text-[var(--canvas)] font-mono text-xs font-medium flex items-center justify-center tracking-tight">
              M→
            </div>
            <span className="font-display text-lg font-medium text-[var(--text-primary)]">
              Math → AI
            </span>
          </div>
          <span className="text-xs font-mono text-[var(--text-secondary)]">
            Sem 1–7 curriculum
          </span>
        </div>

        {/* Compact mobile summary so smaller viewports see portal scope */}
        <div className="lg:hidden max-w-[432px] w-full mx-auto mt-6 p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-2">
          <div className="font-display text-base font-medium text-[var(--text-primary)]">
            Trace every ML algorithm back to its undergraduate math
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {CONCEPTS.length} connected Sem 1–7 concepts with 2D/3D plots, equation-to-NumPy
            breakdowns, and prerequisite tracing.
          </p>
        </div>

        <div className="w-full max-w-[432px] mx-auto my-8 space-y-6">
          {/* Recovery Step: Set New Password from reset link */}
          {flowStep === 'recovery' && (
            <form
              onSubmit={(e) => handleSetNewPassword(e, true)}
              className="space-y-4 view-fade"
              noValidate
            >
              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--accent)]">Password recovery</span>
                <h1 className="text-2xl font-medium text-[var(--text-primary)]">
                  Choose a new password
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  Enter and confirm your new password to finish resetting your account.
                </p>
              </div>
              <div className="space-y-4">
                <div className="space-y-1">
                  <label
                    htmlFor="rec-pw"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    New password
                  </label>
                  <input
                    id="rec-pw"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="rec-pw2"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="rec-pw2"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--crimson)]"
                >
                  {errorMsg}
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-medium transition-colors duration-150"
              >
                {busy ? 'Updating…' : 'Update password and open portal'}
              </button>
            </form>
          )}

          {/* Optional OAuth Step: Set Backup Password */}
          {flowStep === 'password' && (
            <form
              onSubmit={(e) => handleSetNewPassword(e, false)}
              className="space-y-4 view-fade"
              noValidate
            >
              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--accent)]">
                  Optional security step
                </span>
                <h1 className="text-2xl font-medium text-[var(--text-primary)]">
                  Add a backup password
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  You signed in with Google. Set a backup email password or skip directly to study
                  setup.
                </p>
              </div>
              <div className="space-y-4">
                <div className="space-y-1">
                  <label
                    htmlFor="oauth-pw"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Password
                  </label>
                  <input
                    id="oauth-pw"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="oauth-pw2"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Confirm password
                  </label>
                  <input
                    id="oauth-pw2"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--crimson)]"
                >
                  {errorMsg}
                </div>
              )}
              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-medium transition-colors duration-150"
                >
                  {busy ? 'Saving…' : 'Save backup password and continue'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setFlowStep('details');
                  }}
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
                >
                  Skip for now
                </button>
              </div>
            </form>
          )}

          {/* Onboarding Step 1: Name + Stage */}
          {flowStep === 'details' && (
            <div className="space-y-4 view-fade">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--accent)]">
                  Step 1 of 2 · Study profile
                </span>
                <h1 className="text-2xl font-medium text-[var(--text-primary)]">
                  Set your starting stage
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  Choose your display name and semester focus to order your starting pathway.
                </p>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="onb-name"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Display name
                </label>
                <input
                  id="onb-name"
                  type="text"
                  maxLength={60}
                  value={onbName}
                  onChange={(e) => setOnbName(e.target.value)}
                  placeholder="e.g. Alex Rivera"
                  className="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  Which stage matches your current courses?
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {YEAR_OPTIONS.map((item) => (
                    <button
                      key={item.year}
                      type="button"
                      onClick={() => setOnbYear(item.year)}
                      className={`p-3 rounded-lg border text-left transition-colors duration-150 ${
                        onbYear === item.year
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="text-xs font-medium">
                        {item.label}{' '}
                        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                          ({item.sems})
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-1">{item.focus}</div>
                    </button>
                  ))}
                </div>
              </div>
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--crimson)]"
                >
                  {errorMsg}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!onbName.trim()) {
                    setErrorMsg('Please enter your name.');
                    return;
                  }
                  setErrorMsg(null);
                  setFlowStep('goal');
                }}
                className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-medium transition-colors duration-150"
              >
                Continue →
              </button>
            </div>
          )}

          {/* Onboarding Step 2: Goal */}
          {flowStep === 'goal' && (
            <div className="space-y-4 view-fade">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--accent)]">
                  Step 2 of 2 · Study goal
                </span>
                <h1 className="text-2xl font-medium text-[var(--text-primary)]">
                  Primary focus right now
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  Sets your default explanation depth. You can switch anytime inside a concept.
                </p>
              </div>
              <div className="space-y-2">
                {(
                  [
                    {
                      id: 'intuition_first',
                      title: 'Mathematical reasoning',
                      desc: 'See how each theorem governs training and inference in ML.',
                    },
                    {
                      id: 'builder',
                      title: 'Equations to NumPy code',
                      desc: 'Map every formula term directly to tensor shapes and array ops.',
                    },
                    {
                      id: 'exam_sprint',
                      title: 'Derivations and exam checks',
                      desc: 'Step-by-step derivations, invariants, and misconception traps.',
                    },
                    {
                      id: 'pre_class',
                      title: 'Core math revision',
                      desc: 'Refresh linear algebra, calculus, and probability prerequisites.',
                    },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setOnbGoal(g.id)}
                    className={`w-full p-3 rounded-lg border text-left transition-colors duration-150 ${
                      onbGoal === g.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)]">{g.title}</div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{g.desc}</p>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFlowStep('details')}
                  className="h-11 px-4 rounded-lg border border-[var(--border-strong)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCompleteOnboarding}
                  className="flex-1 h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-medium transition-colors duration-150"
                >
                  {busy ? 'Opening portal…' : 'Open Student Portal →'}
                </button>
              </div>
            </div>
          )}

          {/* Main Auth Screen */}
          {flowStep === 'auth' && (
            <div className="space-y-6 view-fade">
              {mode !== 'reset' ? (
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs font-medium">
                  <Link
                    href="/login"
                    className={`py-2 rounded-lg text-center transition-colors duration-150 ${
                      mode === 'signin'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className={`py-2 rounded-lg text-center transition-colors duration-150 ${
                      mode === 'signup'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    Create account
                  </Link>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="inline-block text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
                >
                  ← Back to sign in
                </Link>
              )}

              <div className="space-y-2">
                <h1 className="text-3xl font-medium text-[var(--text-primary)] leading-tight">
                  {mode === 'signin'
                    ? 'Sign in to your workspace'
                    : mode === 'signup'
                      ? 'Create your study account'
                      : 'Reset your password'}
                </h1>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {mode === 'signin'
                    ? 'Sync your Sem 1–7 concept mastery, personal notes, and saved bridge cards across devices.'
                    : mode === 'signup'
                      ? 'Save your semester progress, prerequisite review queue, and notes across browsers.'
                      : 'Enter your email address to receive a password reset link.'}
                </p>
              </div>

              {mode !== 'reset' && status.googleOAuthEnabled && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleOAuth}
                    className="w-full h-11 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] flex items-center justify-center gap-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150"
                  >
                    <span>Continue with Google</span>
                  </button>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-[var(--border-hairline)]" />
                    <span className="px-3 text-xs text-[var(--text-secondary)]">
                      Or use email and password
                    </span>
                    <div className="flex-grow border-t border-[var(--border-hairline)]" />
                  </div>
                </>
              )}

              {!status.supabaseConfigured && (
                <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] space-y-2">
                  <p className="leading-relaxed text-[var(--text-secondary)]">
                    <strong className="font-medium text-[var(--text-primary)]">
                      Guest mode active:
                    </strong>{' '}
                    Concept mastery, notes, and outside-syllabus bridge cards save locally in this
                    browser.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFlowStep('details')}
                    className="inline-block text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Choose stage and enter portal →
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] transition-colors duration-150"
                  />
                </div>

                {mode !== 'reset' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="auth-password"
                        className="text-xs font-medium text-[var(--text-primary)]"
                      >
                        Password
                      </label>
                      {mode === 'signin' && (
                        <Link
                          href="/reset-password"
                          className="text-xs font-medium text-[var(--accent)] hover:underline transition-colors duration-150"
                        >
                          Forgot password?
                        </Link>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPw ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'signup' ? 'At least 8 characters' : 'Enter your password'
                        }
                        className="w-full h-11 pl-3 pr-11 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] transition-colors duration-150"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((s) => !s)}
                        aria-label={showPw ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
                      >
                        {showPw ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </button>
                    </div>

                    {mode === 'signup' && (
                      <div className="pt-1 space-y-1">
                        <div className="grid grid-cols-4 gap-2">
                          {[1, 2, 3, 4].map((seg) => (
                            <div
                              key={seg}
                              className={`h-1 rounded ${
                                seg <= strength.score
                                  ? strengthColors[Math.max(0, strength.score - 1)]
                                  : 'bg-[var(--border-hairline)]'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--text-secondary)]">Password strength</span>
                          <span className="font-medium text-[var(--text-primary)]">
                            {strength.label}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs font-medium text-[var(--crimson)]"
                  >
                    {errorMsg}
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="p-3 rounded-lg bg-[var(--sage-soft)] border border-[var(--sage-border)] text-xs font-medium text-[var(--sage)]"
                  >
                    {successMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-ink)] text-sm font-medium flex items-center justify-center gap-2 transition-colors duration-150"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />}
                  <span>
                    {mode === 'reset'
                      ? 'Send reset instructions'
                      : mode === 'signup'
                        ? 'Create account and continue'
                        : 'Sign in to Math → AI'}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="max-w-[432px] w-full mx-auto text-xs text-[var(--text-secondary)] text-left leading-relaxed">
          Standalone undergraduate reference for mathematics inside machine learning. No ads, no
          grades.
          {status.contactUrl && (
            <>
              {' · '}
              <a
                href={status.contactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--text-primary)] hover:underline font-medium"
              >
                Feedback &amp; issues
              </a>
            </>
          )}
        </div>
      </div>

      {/* RIGHT PANEL: Focal Moment — Interactive Backpropagation Bridge Specimen on Static Obsidian Dot-Grid */}
      <div className="hidden lg:flex flex-col justify-between bg-[#13161D] dot-grid-dark text-[#EEECE7] p-8 xl:p-12">
        <div className="max-w-xl space-y-4">
          <h2 className="font-display text-4xl font-normal tracking-tight leading-[1.12] text-[#EEECE7]">
            Trace every ML algorithm back to the undergraduate math that drives it.
          </h2>
          <p className="text-sm text-[#9EA5B5] leading-relaxed max-w-lg">
            Inspect {CONCEPTS.length} connected Sem 1–7 concepts and {TOTAL_EDGES} prerequisite
            links with interactive 2D/3D plots and synchronized equation-to-NumPy breakdowns.
          </p>
        </div>

        {/* Authentic Interactive App Specimen (Zero Blurred Orbs, Zero Glow, Zero Fake Window Dots) */}
        <div className="my-8 rounded-xl border border-white/10 bg-[#1A1E27] overflow-hidden max-w-xl w-full">
          <div className="px-4 py-3 bg-[#161922] border-b border-white/10 flex items-center justify-between text-xs">
            <span className="font-mono text-[#EEECE7]">Lineage specimen · Backpropagation</span>
            <span className="font-mono text-[#9EA5B5]">Click any stage</span>
          </div>

          <div className="p-4 space-y-4">
            <div className="grid grid-cols-4 gap-2 items-center relative">
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 400 60"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <line x1="88" y1="30" x2="114" y2="30" stroke="#D68A66" strokeWidth="1.5" strokeOpacity="0.6" />
                <line x1="188" y1="30" x2="214" y2="30" stroke="#6CA9D9" strokeWidth="1.5" strokeOpacity="0.6" />
                <line x1="288" y1="30" x2="314" y2="30" stroke="#67B89B" strokeWidth="1.5" strokeOpacity="0.6" />
              </svg>
              {PREVIEW_NODES.map((n, i) => {
                const active = i === previewIdx;
                return (
                  <button
                    key={n.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPreviewIdx(i)}
                    className={`relative z-10 p-2 rounded-lg border text-left transition-colors duration-150 ${
                      active
                        ? 'bg-[#232D3B] border-[#6CA9D9] text-[#EEECE7]'
                        : 'bg-[#161922] border-white/10 text-[#9EA5B5] hover:border-white/20 hover:text-[#EEECE7]'
                    }`}
                  >
                    <div className="font-mono text-[11px] opacity-80">{n.sem}</div>
                    <div className="text-xs font-medium truncate mt-0.5">{n.label}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg bg-[#12151C] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] font-medium px-2 py-0.5 rounded border ${activePreview.badgeCls}`}
                >
                  {activePreview.badge}
                </span>
                <span className="text-xs font-medium text-[#EEECE7]">{activePreview.label}</span>
              </div>
              <div className="text-xs text-[#EEECE7] bg-[#1A1E27] px-3 py-2 rounded-[6px] border border-white/10">
                <KaTeXFormula latex={activePreview.eqLatex} displayMode={false} />
              </div>
              <pre className="font-mono text-xs leading-relaxed text-[#67B89B] overflow-x-auto">
                {activePreview.code}
              </pre>
              <p className="text-xs text-[#9EA5B5] leading-relaxed">{activePreview.cap}</p>
            </div>
          </div>
        </div>

        {/* User-Selectable Concrete Feature Notes (Zero Auto-Rotation, Zero Stat Banner) */}
        <div className="max-w-xl space-y-3">
          <div className="flex items-center gap-2 border-b border-white/10">
            {WORKFLOW_HIGHLIGHTS.map((h, i) => {
              const active = i === highlightIdx;
              return (
                <button
                  key={h.tag}
                  type="button"
                  onClick={() => setHighlightIdx(i)}
                  className={`pb-2 px-1 text-xs font-medium border-b-2 transition-colors duration-150 ${
                    active
                      ? 'border-[#6CA9D9] text-[#EEECE7]'
                      : 'border-transparent text-[#9EA5B5] hover:text-[#EEECE7]'
                  }`}
                >
                  {h.tag}
                </button>
              );
            })}
          </div>
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#EEECE7]">{activeHighlight.title}</div>
            <p className="text-xs text-[#9EA5B5] leading-relaxed">{activeHighlight.detail}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
