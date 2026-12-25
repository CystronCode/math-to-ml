'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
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

  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewPaused, setPreviewPaused] = useState(false);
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

  useEffect(() => {
    if (previewPaused) return;
    const t = setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % PREVIEW_NODES.length);
    }, 4500);
    return () => clearInterval(t);
  }, [previewPaused]);

  useEffect(() => {
    const t = setInterval(() => {
      setHighlightIdx((prev) => (prev + 1) % WORKFLOW_HIGHLIGHTS.length);
    }, 6000);
    return () => clearInterval(t);
  }, []);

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
    showToast(`Pathway calibrated for ${yearInfo.label}`);
    router.push('/map');
  }

  const strengthColors = ['bg-rose-500', 'bg-amber-500', 'bg-blue-500', 'bg-emerald-500'];

  return (
    <div className="min-h-dvh w-full grid grid-cols-1 lg:grid-cols-2 bg-[var(--surface)]">
      {/* LEFT PANEL */}
      <div className="flex flex-col justify-between bg-[var(--surface)] px-6 sm:px-10 py-8 min-h-dvh">
        <div className="flex items-center justify-between max-w-[440px] w-full mx-auto">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
              <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
            </div>
            <span className="text-sm font-bold text-[var(--text-primary)] tracking-tight">
              Math → AI
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)]">
            Sem 1–7 Bridge
          </span>
        </div>

        {/* Compact mobile preview banner so smaller screens see portal purpose */}
        <div className="lg:hidden max-w-[420px] w-full mx-auto mt-5 p-3.5 rounded-xl bg-slate-900 text-slate-100 border border-slate-800 space-y-1.5">
          <div className="text-xs font-bold text-blue-300">
            Understand the math inside machine learning
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {CONCEPTS.length} interactive Sem 1–7 concepts with multi-parameter 2D/3D simulations,
            code breakdowns, and a style-aware AI tutor.
          </p>
        </div>

        <div className="w-full max-w-[420px] mx-auto my-8 space-y-5">
          {/* Recovery Step: Set New Password from reset link */}
          {flowStep === 'recovery' && (
            <form
              onSubmit={(e) => handleSetNewPassword(e, true)}
              className="space-y-4 view-fade"
              noValidate
            >
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Password Recovery
                </span>
                <h1 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  Choose a new password
                </h1>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Enter and confirm your new password to finish resetting your account.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="rec-pw"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    New password
                  </label>
                  <input
                    id="rec-pw"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="rec-pw2"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="rec-pw2"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                </div>
              </div>
              {errorMsg && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
              >
                {busy ? 'Updating…' : 'Update Password & Open Portal →'}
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
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Optional Security Step
                </span>
                <h1 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  Add a backup password
                </h1>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  You signed in with Google. You can optionally set a backup email password or skip
                  straight into setup.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="oauth-pw"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Password
                  </label>
                  <input
                    id="oauth-pw"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="oauth-pw2"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Confirm password
                  </label>
                  <input
                    id="oauth-pw2"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full h-11 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                </div>
              </div>
              {errorMsg && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}
              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
                >
                  {busy ? 'Saving…' : 'Save Backup Password & Continue →'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setFlowStep('details');
                  }}
                  className="w-full h-10 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] transition"
                >
                  Skip for now
                </button>
              </div>
            </form>
          )}

          {/* Onboarding Step 1: Name + Stage */}
          {flowStep === 'details' && (
            <div className="space-y-4 view-fade">
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Step 1 of 2 · Study Profile
                </span>
                <h1 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  Set your starting stage
                </h1>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Pick your preferred name and learning stage so we highlight the most relevant
                  concepts first.
                </p>
              </div>
              <div>
                <label
                  htmlFor="onb-name"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Display Name
                </label>
                <input
                  id="onb-name"
                  type="text"
                  maxLength={60}
                  value={onbName}
                  onChange={(e) => setOnbName(e.target.value)}
                  placeholder="e.g. Alex Rivera"
                  className="w-full h-11 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                  Which stage matches your current study focus?
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {YEAR_OPTIONS.map((item) => (
                    <button
                      key={item.year}
                      type="button"
                      onClick={() => setOnbYear(item.year)}
                      className={`p-3 rounded-lg border text-left transition ${
                        onbYear === item.year
                          ? 'border-2 border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                          : 'border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        {item.label}{' '}
                        <span className="font-mono text-xs opacity-75">({item.sems})</span>
                      </div>
                      <div className="text-xs opacity-80 mt-0.5">{item.focus}</div>
                    </button>
                  ))}
                </div>
              </div>
              {errorMsg && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200"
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
                className="w-full h-11 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-sm font-semibold transition"
              >
                Continue →
              </button>
            </div>
          )}

          {/* Onboarding Step 2: Goal */}
          {flowStep === 'goal' && (
            <div className="space-y-4 view-fade">
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Step 2 of 2 · Study Goal
                </span>
                <h1 className="text-xl font-bold text-[var(--text-primary)] mt-1">
                  What is your primary goal right now?
                </h1>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  This sets your default explanation style. You can switch anytime.
                </p>
              </div>
              <div className="space-y-2.5">
                {(
                  [
                    {
                      id: 'intuition_first',
                      title: 'Understanding Mathematical Logic',
                      desc: 'Unpack the black box: see why the math proves and drives ML behavior.',
                    },
                    {
                      id: 'builder',
                      title: 'Translating Math into ML Code',
                      desc: 'Map equations directly to NumPy implementations line by line.',
                    },
                    {
                      id: 'exam_sprint',
                      title: 'Exam & Derivation Preparation',
                      desc: 'Step-by-step derivations, key formulas, and common exam traps.',
                    },
                    {
                      id: 'pre_class',
                      title: 'Revising Core Math Foundations',
                      desc: 'Catch up on calculus, linear algebra, and probability roots.',
                    },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setOnbGoal(g.id)}
                    className={`w-full p-3.5 rounded-lg border text-left transition ${
                      onbGoal === g.id
                        ? 'border-2 border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[var(--text-primary)]">{g.title}</div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">{g.desc}</p>
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleCompleteOnboarding}
                className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
              >
                {busy ? 'Building your pathway…' : 'Open Student Portal →'}
              </button>
            </div>
          )}

          {/* Main Auth Screen */}
          {flowStep === 'auth' && (
            <div className="space-y-5 view-fade">
              {mode !== 'reset' ? (
                <div className="grid grid-cols-2 p-1 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs font-semibold">
                  <Link
                    href="/login"
                    className={`py-2 rounded-md text-center transition ${
                      mode === 'signin'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className={`py-2 rounded-md text-center transition ${
                      mode === 'signup'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Create account
                  </Link>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="inline-block text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                >
                  ← Back to sign in
                </Link>
              )}

              <div>
                <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                  {mode === 'signin'
                    ? 'Welcome back'
                    : mode === 'signup'
                      ? 'Create your Math → AI account'
                      : 'Reset your password'}
                </h1>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                  {mode === 'signin'
                    ? 'Sign in to sync your Math → ML pathway, notes, and tutor style memory across devices.'
                    : mode === 'signup'
                      ? 'Sign up to build and sync your personalized Math → ML learning pathway.'
                      : 'Enter your email address to receive a password reset link.'}
                </p>
              </div>

              {mode !== 'reset' && status.googleOAuthEnabled && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleOAuth}
                    className="w-full h-11 px-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] shadow-sm flex items-center justify-center gap-2.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)] transition"
                  >
                    <span>Continue with Google</span>
                  </button>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-[var(--border-hairline)]" />
                    <span className="px-3 text-xs font-mono font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Or with email &amp; password
                    </span>
                    <div className="flex-grow border-t border-[var(--border-hairline)]" />
                  </div>
                </>
              )}

              {!status.supabaseConfigured && (
                <div className="p-3.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-950 dark:text-blue-100 space-y-2">
                  <div>
                    <strong>Guest Mode active:</strong> Progress, study notes, tutor style memory,
                    and outside-syllabus Bridge Cards save automatically in this browser.
                  </div>
                  <button
                    type="button"
                    onClick={() => setFlowStep('details')}
                    className="inline-block font-semibold text-blue-700 dark:text-blue-300 hover:underline"
                  >
                    Personalize &amp; Enter Portal →
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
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
                    className="w-full h-11 px-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus-visible:ring-2 focus-visible:ring-blue-500 transition"
                  />
                </div>

                {mode !== 'reset' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="auth-password"
                        className="text-xs font-semibold text-[var(--text-primary)]"
                      >
                        Password
                      </label>
                      {mode === 'signin' && (
                        <Link
                          href="/reset-password"
                          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline transition"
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
                        className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus-visible:ring-2 focus-visible:ring-blue-500 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((s) => !s)}
                        aria-label={showPw ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                      >
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {mode === 'signup' && (
                      <div className="pt-1 space-y-1">
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((seg) => (
                            <div
                              key={seg}
                              className={`h-1 rounded-full transition ${
                                seg <= strength.score
                                  ? strengthColors[Math.max(0, strength.score - 1)]
                                  : 'bg-slate-200 dark:bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--text-secondary)]">Password strength</span>
                          <span className="font-semibold text-[var(--text-primary)]">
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
                    className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-200"
                  >
                    {errorMsg}
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200"
                  >
                    {successMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {mode === 'reset'
                      ? 'Send reset instructions'
                      : mode === 'signup'
                        ? 'Create account & continue'
                        : 'Sign in to Math → AI'}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="max-w-[420px] w-full mx-auto text-xs text-[var(--text-secondary)] text-center leading-relaxed">
          Standalone student portal for understanding mathematics inside ML. No ads, no grades.
          {status.contactUrl && (
            <>
              {' · '}
              <a
                href={status.contactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--text-primary)] hover:underline font-medium"
              >
                Feedback / Issues
              </a>
            </>
          )}
        </div>
      </div>

      {/* RIGHT PANEL: Dark Architectural Showcase */}
      <div className="relative hidden lg:flex flex-col justify-between bg-[#0B1120] dot-grid-dark text-white p-10 xl:p-14 overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-blue-600/20 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-emerald-600/15 blur-[110px]" />

        <div className="relative z-10 max-w-xl space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-medium text-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Math → AI · Conceptual ML Bridge
          </span>
          <h2 className="text-3xl xl:text-4xl font-bold tracking-tight leading-[1.16] text-white">
            Understand the mathematics inside ML — not just the library calls.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
            See where each equation appears in modern ML, test every simulation parameter in 2D and
            3D, trace the exact NumPy lines behind library shortcuts, and ask a style-aware AI tutor.
          </p>
        </div>

        <div className="relative z-10 my-8 rounded-xl border border-white/10 bg-slate-900/80 backdrop-blur-xl shadow-2xl overflow-hidden max-w-xl w-full">
          <div className="px-4 py-2.5 bg-slate-950/60 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
            </div>
            <span className="font-mono text-xs text-slate-400">backprop-bridge.map</span>
            <span className="font-mono text-xs text-emerald-400">interactive</span>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-4 gap-2 items-center relative">
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 400 60"
                preserveAspectRatio="none"
              >
                <path d="M 85 30 L 120 30" stroke="#D97706" strokeWidth="2" className="preview-edge-animated" />
                <path d="M 188 30 L 220 30" stroke="#3B82F6" strokeWidth="2" className="preview-edge-animated" />
                <path d="M 290 30 L 320 30" stroke="#10B981" strokeWidth="2" className="preview-edge-animated" />
              </svg>
              {PREVIEW_NODES.map((n, i) => {
                const active = i === previewIdx;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setPreviewIdx(i);
                      setPreviewPaused(true);
                    }}
                    className={`relative z-10 p-2 rounded-lg border text-left transition ${
                      active
                        ? 'bg-blue-600/25 border-blue-400 text-white shadow-lg shadow-blue-900/40'
                        : 'bg-slate-800/80 border-white/10 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-mono text-xs opacity-75">{n.sem}</div>
                    <div className="text-xs font-bold truncate">{n.label}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-slate-950/90 border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-xs font-semibold px-2 py-0.5 rounded border ${activePreview.badgeCls}`}
                >
                  {activePreview.badge}
                </span>
                <span className="text-xs font-bold text-white">{activePreview.label}</span>
              </div>
              <div className="text-xs text-blue-200 bg-white/5 px-3 py-2 rounded-lg border border-white/10">
                <KaTeXFormula latex={activePreview.eqLatex} displayMode={false} />
              </div>
              <pre className="font-mono text-xs leading-relaxed text-emerald-300 overflow-x-auto">
                {activePreview.code}
              </pre>
              <p className="text-xs text-slate-300 leading-snug">{activePreview.cap}</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold tracking-wider text-blue-300">
                {activeHighlight.tag}
              </span>
              <div className="flex items-center gap-1.5">
                {WORKFLOW_HIGHLIGHTS.map((h, i) => (
                  <button
                    key={h.tag}
                    type="button"
                    aria-label={`Show workflow highlight ${i + 1}`}
                    onClick={() => setHighlightIdx(i)}
                    className={`h-2 rounded-full transition ${
                      i === highlightIdx ? 'w-6 bg-blue-400' : 'w-2 bg-white/25 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="text-sm font-semibold text-white">{activeHighlight.title}</div>
            <p className="text-xs text-slate-300 leading-relaxed min-h-[36px]">
              {activeHighlight.detail}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-300 border-t border-white/10 pt-4">
            <span>{CONCEPTS.length} core concepts</span>
            <span className="text-slate-600">·</span>
            <span>{TOTAL_EDGES} prerequisite edges</span>
            <span className="text-slate-600">·</span>
            <span>Sem 1–7 Progression</span>
            <span className="text-slate-600">·</span>
            <span>2D &amp; 3D Simulations</span>
          </div>
        </div>
      </div>
    </div>
  );
}
