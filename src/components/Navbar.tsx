'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  GitFork,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { usePortal } from '@/components/PortalProvider';

function getInitials(name: string): string {
  if (!name.trim()) return 'ML';
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'ML'
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    status,
    theme,
    setTheme,
    preferences,
    weakQueue,
    setPreferencesOpen,
    setCmdkOpen,
    signOut,
  } = usePortal();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isAuthPage =
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/reset-password');

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (isAuthPage) return null;

  const isMapActive = pathname === '/' || pathname.startsWith('/map') || pathname.startsWith('/concept');
  const isSemesterActive = pathname.startsWith('/my-semester');

  const stageLabel =
    preferences.year === 1
      ? 'Stage 1'
      : preferences.year === 2
        ? 'Stage 2'
        : preferences.year === 4
          ? 'Stage 4'
          : 'Stage 3';

  const displayName = user?.displayName || preferences.displayName || 'ML Learner';
  const displaySub = user?.email || 'Guest Mode (Saved Locally)';

  const cycleTheme = () => {
    const order = ['light', 'dark', 'system'] as const;
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  return (
    <header className="sticky top-0 z-40 bg-[var(--surface)]/95 backdrop-blur border-b border-[var(--border-hairline)] print:hidden">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition shrink-0"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <Link
            href="/map"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center gap-2.5 shrink-0 text-left group"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white font-mono text-xs font-bold flex items-center justify-center shadow-sm group-hover:bg-blue-700 transition">
              M→
            </div>
            <div className="leading-tight hidden sm:block">
              <div className="text-sm font-bold text-[var(--text-primary)] tracking-tight">
                Math → AI
              </div>
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Sem 1–7 Student Portal
              </div>
            </div>
          </Link>
        </div>

        {/* Streamlined 2-Tab Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-1 bg-[var(--surface-subtle)] p-1 rounded-lg border border-[var(--border-hairline)]"
        >
          <Link
            href="/map"
            aria-current={isMapActive ? 'page' : undefined}
            className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
              isMapActive
                ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <GitFork className="w-4 h-4" />
            <span>Learning Path &amp; Map</span>
          </Link>
          <Link
            href="/my-semester"
            aria-current={isSemesterActive ? 'page' : undefined}
            className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
              isSemesterActive
                ? 'bg-[var(--surface)] text-blue-600 dark:text-blue-400 shadow-xs border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <ListChecks className="w-4 h-4" />
            <span>My Progress</span>
            {weakQueue.length > 0 && (
              <span
                title={`${weakQueue.length} math roots flagged for review`}
                aria-label={`${weakQueue.length} math roots flagged for review`}
                className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-mono text-[11px] font-bold"
              >
                {weakQueue.length}
              </span>
            )}
          </Link>
        </nav>

        {/* Right Utility Strip: Cmd/Ctrl+K Search, Theme Toggle, Profile Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCmdkOpen(true)}
            aria-label="Open command palette and search"
            className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:bg-[var(--surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Search or Ask Topic…</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-hairline)] font-mono text-[11px]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${theme})`}
            title={`Theme: ${theme} (click to switch)`}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-[var(--text-primary)] transition"
          >
            {theme === 'dark' ? (
              <Moon className="w-4 h-4 text-blue-400" />
            ) : theme === 'light' ? (
              <Sun className="w-4 h-4 text-amber-500" />
            ) : (
              <Monitor className="w-4 h-4 text-[var(--text-secondary)]" />
            )}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 h-10 pl-1.5 pr-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] transition"
            >
              <span className="w-7 h-7 rounded-md bg-blue-600 text-white font-mono text-xs font-bold flex items-center justify-center">
                {getInitials(displayName)}
              </span>
              <span className="hidden sm:flex flex-col text-left leading-tight">
                <span className="text-xs font-semibold text-[var(--text-primary)] max-w-[110px] truncate">
                  {displayName}
                </span>
                <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                  {stageLabel}
                </span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] shadow-xl p-1.5 space-y-1 z-50"
              >
                <div className="px-3 py-2 border-b border-[var(--border-hairline)]">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {displayName}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">{displaySub}</div>
                </div>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPreferencesOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Study Stage &amp; Goal</span>
                </button>
                {user ? (
                  <button
                    role="menuitem"
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await signOut();
                      router.push('/login');
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  status.supabaseConfigured && (
                    <Link
                      role="menuitem"
                      href="/login"
                      onClick={() => setMenuOpen(false)}
                      className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-[var(--surface-subtle)] flex items-center gap-2"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In / Sync Account</span>
                    </Link>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          id="mobile-nav-panel"
          className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3 space-y-2"
        >
          <Link
            href="/map"
            onClick={() => setMobileNavOpen(false)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold ${
              isMapActive
                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'text-[var(--text-primary)]'
            }`}
          >
            <GitFork className="w-4 h-4" />
            <span>Learning Path &amp; Map</span>
          </Link>
          <Link
            href="/my-semester"
            onClick={() => setMobileNavOpen(false)}
            className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold ${
              isSemesterActive
                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'text-[var(--text-primary)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <ListChecks className="w-4 h-4" />
              <span>My Progress</span>
            </span>
            {weakQueue.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-mono text-xs font-bold">
                {weakQueue.length}
              </span>
            )}
          </Link>
        </div>
      )}
    </header>
  );
}
