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
  Sparkles,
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
  const isConceptPage = pathname.startsWith('/concept/') || pathname.startsWith('/topic/');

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

  const isMapActive = pathname === '/' || pathname.startsWith('/map');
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

  const toggleAdvisor = () => {
    window.dispatchEvent(new CustomEvent('mathtoml:toggle-advisor'));
  };

  return (
    <header className="sticky top-0 z-40 glass-panel border-x-0 border-t-0 print:hidden">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl glass-pill text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors duration-150 shrink-0"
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
            className="flex items-center gap-2.5 shrink-0 text-left group"
          >
            <img
              src="/logo.jpg"
              alt="Math → AI logo"
              className="w-8 h-8 rounded-xl object-cover border border-[var(--border-hairline)] shadow-xs"
            />
            <div className="leading-tight hidden sm:block">
              <div className="font-display text-base font-semibold text-[var(--text-primary)] leading-none">
                Math → AI
              </div>
            </div>
          </Link>
        </div>

        {/* Floating Segmented Glass Navigation Pill */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:inline-flex items-center gap-1 p-1 rounded-xl glass-pill"
        >
          <Link
            href="/map"
            aria-current={isMapActive ? 'page' : undefined}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
              isMapActive
                ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            Learning Map
          </Link>
          <Link
            href="/my-semester"
            aria-current={isSemesterActive ? 'page' : undefined}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-2 text-xs font-medium transition-all duration-150 ${
              isSemesterActive
                ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <span>My Progress</span>
            {weakQueue.length > 0 && (
              <span
                title={`${weakQueue.length} math roots flagged for review`}
                aria-label={`${weakQueue.length} math roots flagged for review`}
                className="px-1.5 py-0.5 rounded-md bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)] font-mono text-[11px] font-medium leading-none"
              >
                {weakQueue.length}
              </span>
            )}
          </Link>
        </nav>

        {/* Right Utility Strip: Cmd+K Search, Docked AI Advisor, 1-Click Stage Pill, Theme, Account */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCmdkOpen(true)}
            aria-label="Open command palette and search"
            className="inline-flex items-center gap-2 h-9 px-3 rounded-xl glass-pill hover:border-[var(--accent-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            <Search className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
            <span className="hidden lg:inline">Quick search</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--text-faint)]">
              Ctrl K
            </kbd>
          </button>

          {!isConceptPage && (
            <button
              type="button"
              onClick={toggleAdvisor}
              aria-label="Open Math-to-AI Study Advisor"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--accent-soft)] hover:bg-[var(--accent)] border border-[var(--accent-border)] text-xs font-medium text-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors duration-150"
            >
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">AI Advisor</span>
            </button>
          )}

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${theme})`}
            title={`Theme: ${theme} (click to switch)`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl glass-pill hover:border-[var(--accent-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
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
              aria-label="Account and workspace settings"
              className="flex items-center gap-1.5 h-9 pl-1.5 pr-2.5 rounded-xl glass-pill hover:border-[var(--accent-border)] transition-colors duration-150"
            >
              <span className="w-6 h-6 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)] font-mono text-[11px] font-semibold flex items-center justify-center">
                {getInitials(displayName)}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="view-fade absolute right-0 mt-2 w-60 rounded-2xl glass-panel border border-[var(--border-strong)] p-2 space-y-1 z-50"
              >
                <div className="px-3 py-2 border-b border-[var(--border-hairline)]">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {displayName}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {displaySub}
                  </div>
                </div>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPreferencesOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2 transition-colors duration-150"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                    <span>Stage &amp; Goal</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--accent)]">{stageLabel}</span>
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
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-[var(--crimson)] hover:bg-[var(--crimson-soft)] flex items-center gap-2 transition-colors duration-150"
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
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] flex items-center gap-2 transition-colors duration-150"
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
          className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-3 space-y-1.5"
        >
          <Link
            href="/map"
            onClick={() => setMobileNavOpen(false)}
            className={`block px-3 py-2 rounded-xl text-sm font-medium ${
              isMapActive
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            Learning Map
          </Link>
          <Link
            href="/my-semester"
            onClick={() => setMobileNavOpen(false)}
            className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium ${
              isSemesterActive
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <span>My Progress</span>
            {weakQueue.length > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)] font-mono text-xs font-medium">
                {weakQueue.length}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setPreferencesOpen(true);
            }}
            className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center justify-between"
          >
            <span>Study Stage &amp; Goal</span>
            <span className="font-mono text-xs text-[var(--accent)]">{stageLabel}</span>
          </button>
        </div>
      )}
    </header>
  );
}
