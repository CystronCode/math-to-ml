'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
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
  const displaySub = user?.email || 'Guest mode (saved locally)';

  const cycleTheme = () => {
    const order = ['light', 'dark', 'system'] as const;
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  return (
    <header className="sticky top-0 z-40 bg-[var(--surface)] border-b border-[var(--border-hairline)] print:hidden">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150 shrink-0"
          >
            {mobileNavOpen ? (
              <X className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <Menu className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>

          <Link
            href="/map"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center gap-3 shrink-0 text-left group"
          >
            <div className="w-8 h-8 rounded-[6px] bg-[var(--text-primary)] text-[var(--canvas)] font-mono text-xs font-medium flex items-center justify-center tracking-tight">
              M→
            </div>
            <div className="leading-tight hidden sm:block">
              <div className="font-display text-lg font-medium text-[var(--text-primary)] leading-none">
                Math → AI
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                Sem 1–7 student portal
              </div>
            </div>
          </Link>
        </div>

        {/* Editorial Text-Only Underlined Navigation Tabs */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-2 h-full"
        >
          <Link
            href="/map"
            aria-current={isMapActive ? 'page' : undefined}
            className={`h-full px-4 flex items-center text-sm border-b-2 transition-colors duration-150 ${
              isMapActive
                ? 'border-[var(--accent)] text-[var(--text-primary)] font-medium'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Learning Path &amp; Map
          </Link>
          <Link
            href="/my-semester"
            aria-current={isSemesterActive ? 'page' : undefined}
            className={`h-full px-4 flex items-center gap-2 text-sm border-b-2 transition-colors duration-150 ${
              isSemesterActive
                ? 'border-[var(--accent)] text-[var(--text-primary)] font-medium'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>My Progress</span>
            {weakQueue.length > 0 && (
              <span
                title={`${weakQueue.length} math roots flagged for review`}
                aria-label={`${weakQueue.length} math roots flagged for review`}
                className="px-1.5 py-0.5 rounded bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)] font-mono text-xs font-medium leading-none"
              >
                {weakQueue.length}
              </span>
            )}
          </Link>
        </nav>

        {/* Right Utility Strip: Search, Theme Toggle, Profile Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCmdkOpen(true)}
            aria-label="Open command palette and search"
            className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            <Search className="w-4 h-4" strokeWidth={1.75} />
            <span className="hidden lg:inline">Search topics</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--text-faint)]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${theme})`}
            title={`Theme: ${theme} (click to switch)`}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            {theme === 'dark' ? (
              <Moon className="w-4 h-4" strokeWidth={1.75} />
            ) : theme === 'light' ? (
              <Sun className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <Monitor className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 h-10 pl-2 pr-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
            >
              <span className="w-6 h-6 rounded-[4px] bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-mono text-[11px] font-medium flex items-center justify-center">
                {getInitials(displayName)}
              </span>
              <span className="hidden sm:flex flex-col text-left leading-tight">
                <span className="text-xs font-medium text-[var(--text-primary)] max-w-[112px] truncate">
                  {displayName}
                </span>
                <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                  {stageLabel}
                </span>
              </span>
              <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 space-y-1 z-50"
              >
                <div className="px-3 py-2 border-b border-[var(--border-hairline)]">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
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
                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2 transition-colors duration-150"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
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
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--crimson)] hover:bg-[var(--crimson-soft)] flex items-center gap-2 transition-colors duration-150"
                  >
                    <LogOut className="w-4 h-4" strokeWidth={1.75} />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  status.supabaseConfigured && (
                    <Link
                      role="menuitem"
                      href="/login"
                      onClick={() => setMenuOpen(false)}
                      className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] flex items-center gap-2 transition-colors duration-150"
                    >
                      <LogIn className="w-4 h-4" strokeWidth={1.75} />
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
          className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3 space-y-1"
        >
          <Link
            href="/map"
            onClick={() => setMobileNavOpen(false)}
            className={`block px-3 py-2 rounded-lg text-sm font-medium ${
              isMapActive
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            Learning Path &amp; Map
          </Link>
          <Link
            href="/my-semester"
            onClick={() => setMobileNavOpen(false)}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium ${
              isSemesterActive
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <span>My Progress</span>
            {weakQueue.length > 0 && (
              <span className="px-2 py-0.5 rounded bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)] font-mono text-xs font-medium">
                {weakQueue.length}
              </span>
            )}
          </Link>
        </div>
      )}
    </header>
  );
}
