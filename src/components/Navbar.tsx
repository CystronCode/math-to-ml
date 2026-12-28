'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  ChevronsUpDown,
  Compass,
  FlaskConical,
  GitFork,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Route,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TriangleAlert,
  X,
} from 'lucide-react';
import { usePortal } from '@/components/PortalProvider';
import type { ThemePreference } from '@/lib/types';

const SIDEBAR_STORAGE_KEY = 'mathtoml:sidebar-collapsed';

const sidebarListeners = new Set<() => void>();

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function subscribeSidebar(onStoreChange: () => void) {
  sidebarListeners.add(onStoreChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === SIDEBAR_STORAGE_KEY) onStoreChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    sidebarListeners.delete(onStoreChange);
    window.removeEventListener('storage', onStorage);
  };
}

function setSidebarCollapsed(next: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  sidebarListeners.forEach((listener) => listener());
}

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
    resolvedTheme,
    setTheme,
    preferences,
    weakQueue,
    mistakes,
    notes,
    bridgeCards,
    generatedConcepts,
    curatedTrack,
    setPreferencesOpen,
    setCmdkOpen,
    signOut,
  } = usePortal();

  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    readSidebarCollapsed,
    () => false
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isAuthPage =
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/reset-password');
  const isStudioPage = pathname.startsWith('/concept/') || pathname.startsWith('/topic/');

  // Keep --sidebar-w synced for AppShell layout padding
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', collapsed ? '68px' : '240px');
  }, [collapsed]);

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
  const isAdminActive = pathname.startsWith('/admin');
  const isAdmin = user?.role === 'admin';

  const stageLabel = `Stage ${preferences.year || 3}`;
  const displayName = user?.displayName || preferences.displayName || 'ML Learner';
  const displaySub = user?.email || 'Guest · Saved locally';
  const gapCount = weakQueue.length + mistakes.length;
  const libraryCount =
    Object.keys(notes).length + bridgeCards.length + Object.keys(generatedConcepts).length;
  const trackDone = curatedTrack?.steps.filter((s) => s.completed).length ?? 0;
  const trackTotal = curatedTrack?.steps.length ?? 0;
  const resumeConceptId = preferences.lastConceptId || 'matrices';

  const toggleAdvisor = () => {
    if (isStudioPage) {
      window.dispatchEvent(new CustomEvent('mathtoml:toggle-studio-tutor'));
    } else {
      window.dispatchEvent(new CustomEvent('mathtoml:toggle-advisor'));
    }
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const themeOptions: Array<{
    id: Extract<ThemePreference, 'light' | 'dark'>;
    label: string;
    Icon: typeof Sun;
  }> = [
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
  ];

  const brandMark = !logoFailed ? (
    <img
      src="/logo.jpg"
      alt="Math2ML logo"
      onError={() => setLogoFailed(true)}
      className="w-8 h-8 rounded-xl object-cover border border-[var(--border-hairline)] shadow-xs shrink-0"
    />
  ) : (
    <span
      aria-hidden="true"
      className="w-8 h-8 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] font-mono text-xs font-semibold flex items-center justify-center shrink-0"
    >
      M2
    </span>
  );

  return (
    <>
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Workspace sidebar"
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-40 glass-panel border-y-0 border-l-0 transition-[width] duration-200 print:hidden ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {/* Brand & Collapse Control */}
        <div
          className={`h-14 shrink-0 border-b border-[var(--border-hairline)] flex items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
          }`}
        >
          <Link
            href="/map"
            title="Math2ML — Curriculum"
            className="flex items-center gap-2.5 min-w-0"
          >
            {brandMark}
            {!collapsed && (
              <span className="font-display text-[15px] font-semibold text-[var(--text-primary)] tracking-tight truncate">
                Math2ML
              </span>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150 shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Body Controls */}
        <div className="flex-1 flex flex-col gap-1.5 p-2.5 overflow-y-auto overflow-x-hidden">
          {collapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full h-9 rounded-lg flex items-center justify-center text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150 mb-0.5"
            >
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}

          {/* Quick Search Trigger */}
          <button
            type="button"
            onClick={() => setCmdkOpen(true)}
            aria-label="Open command palette and search"
            title="Quick search (Ctrl K)"
            className={`w-full h-9 rounded-xl glass-pill hover:border-[var(--accent-border)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center transition-colors duration-150 mb-2 ${
              collapsed ? 'justify-center px-0' : 'justify-between px-3 gap-2'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Quick search</span>}
            </span>
            {!collapsed && (
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--text-faint)] leading-none shrink-0">
                Ctrl K
              </kbd>
            )}
          </button>

          {/* Primary Navigation — Real, live-badged destinations */}
          <nav aria-label="Primary Navigation" className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-faint)]">
                Workspace
              </div>
            )}

            <Link
              href="/map"
              aria-current={isMapActive ? 'page' : undefined}
              title="Curriculum"
              className={`w-full h-9 rounded-xl flex items-center gap-2.5 text-[13px] font-medium transition-colors duration-150 ${
                collapsed ? 'justify-center px-0' : 'px-3'
              } ${
                isMapActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] border border-transparent'
              }`}
            >
              <Compass className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Curriculum</span>}
            </Link>

            <Link
              href="/map?view=graph"
              title="Concept Graph"
              className={`w-full h-9 rounded-xl flex items-center gap-2.5 text-[13px] font-medium transition-colors duration-150 border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] ${
                collapsed ? 'justify-center px-0' : 'px-3'
              }`}
            >
              <GitFork className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Concept Graph</span>}
            </Link>

            <Link
              href={`/concept/${resumeConceptId}`}
              aria-current={isStudioPage ? 'page' : undefined}
              title="Resume Lab"
              className={`w-full h-9 rounded-xl flex items-center gap-2.5 text-[13px] font-medium transition-colors duration-150 ${
                collapsed ? 'justify-center px-0' : 'px-3'
              } ${
                isStudioPage
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] border border-transparent'
              }`}
            >
              <FlaskConical className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Resume Lab</span>}
            </Link>

            <Link
              href="/map?path=open"
              title="Study Path"
              className={`w-full h-9 rounded-xl flex items-center text-[13px] font-medium transition-colors duration-150 border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] ${
                collapsed ? 'justify-center px-0' : 'justify-between px-3 gap-2'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Route className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span className="truncate">Study Path</span>}
              </span>
              {!collapsed && trackTotal > 0 && (
                <span className="font-mono text-[10px] text-[var(--text-faint)] shrink-0">
                  {trackDone}/{trackTotal}
                </span>
              )}
            </Link>

            {!collapsed && (
              <div className="px-2.5 pt-3 pb-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-faint)]">
                Progress
              </div>
            )}

            <Link
              href="/my-semester"
              aria-current={isSemesterActive ? 'page' : undefined}
              title="My Progress"
              className={`w-full h-9 rounded-xl flex items-center gap-2.5 text-[13px] font-medium transition-colors duration-150 ${
                collapsed ? 'justify-center px-0' : 'px-3'
              } ${
                isSemesterActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] border border-transparent'
              }`}
            >
              <ListChecks className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">My Progress</span>}
            </Link>

            <Link
              href="/my-semester?tab=gaps"
              title="Weak Roots & Gaps"
              className={`relative w-full h-9 rounded-xl flex items-center text-[13px] font-medium transition-colors duration-150 border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] ${
                collapsed ? 'justify-center px-0' : 'justify-between px-3 gap-2'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <TriangleAlert className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span className="truncate">Weak Roots</span>}
              </span>
              {gapCount > 0 &&
                (collapsed ? (
                  <span
                    aria-label={`${gapCount} gaps flagged for review`}
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--amber)]"
                  />
                ) : (
                  <span
                    title={`${gapCount} gaps flagged for review`}
                    aria-label={`${gapCount} gaps flagged for review`}
                    className="px-1.5 py-0.5 rounded bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)] font-mono text-[10px] font-medium leading-none shrink-0"
                  >
                    {gapCount}
                  </span>
                ))}
            </Link>

            <Link
              href="/my-semester?tab=library"
              title="Library & Notes"
              className={`w-full h-9 rounded-xl flex items-center text-[13px] font-medium transition-colors duration-150 border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] ${
                collapsed ? 'justify-center px-0' : 'justify-between px-3 gap-2'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span className="truncate">Library &amp; Notes</span>}
              </span>
              {!collapsed && libraryCount > 0 && (
                <span className="font-mono text-[10px] text-[var(--text-faint)] shrink-0">
                  {libraryCount}
                </span>
              )}
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                aria-current={isAdminActive ? 'page' : undefined}
                title="Admin Authoring"
                className={`w-full h-9 rounded-xl flex items-center gap-2.5 text-[13px] font-medium transition-colors duration-150 ${
                  collapsed ? 'justify-center px-0' : 'px-3'
                } ${
                  isAdminActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] border border-transparent'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span className="truncate">Admin Authoring</span>}
              </Link>
            )}
          </nav>

          {/* AI Tutor / Advisor CTA (consistent across all routes) */}
          <div className="pt-3 mt-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={toggleAdvisor}
              aria-label={isStudioPage ? 'Open AI Study Tutor' : 'Open Math-to-AI Study Advisor'}
              title={isStudioPage ? 'AI Tutor (Ctrl J)' : 'AI Advisor'}
              className={`w-full h-9 rounded-xl bg-[var(--accent-soft)] hover:bg-[var(--accent)] border border-[var(--accent-border)] text-xs font-medium text-[var(--accent)] hover:text-[var(--accent-ink)] flex items-center transition-colors duration-150 ${
                collapsed ? 'justify-center px-0' : 'justify-between px-3 gap-2'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                {!collapsed && (
                  <span className="truncate">{isStudioPage ? 'AI Tutor' : 'AI Advisor'}</span>
                )}
              </span>
              {!collapsed && isStudioPage && (
                <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--text-faint)] leading-none shrink-0">
                  Ctrl J
                </kbd>
              )}
            </button>
          </div>
        </div>

        {/* Bottom Utility Stack */}
        <div className="shrink-0 p-2.5 border-t border-[var(--border-hairline)] space-y-1">
          <button
            type="button"
            onClick={() => setPreferencesOpen(true)}
            title={`Stage & Goal (${stageLabel})`}
            className={`w-full h-9 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center transition-colors duration-150 ${
              collapsed ? 'justify-center px-0' : 'justify-between px-3 gap-2'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Stage &amp; Goal</span>}
            </span>
            {!collapsed && (
              <span className="font-mono text-[10px] text-[var(--accent)] shrink-0">
                {stageLabel}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className={`w-full h-9 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5 transition-colors duration-150 ${
              collapsed ? 'justify-center px-0' : 'px-3'
            }`}
          >
            {resolvedTheme === 'dark' ? (
              <Moon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            ) : (
              <Sun className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            )}
            {!collapsed && (
              <span className="truncate">
                {resolvedTheme === 'dark' ? 'Dark mode' : 'Light mode'}
              </span>
            )}
          </button>

          {/* Account Menu Trigger (Popover opens upward) */}
          <div className="relative pt-1" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Account and workspace settings"
              title={displayName}
              className={`w-full h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] flex items-center transition-colors duration-150 ${
                collapsed ? 'justify-center px-0' : 'justify-between px-2.5 gap-2'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)] font-mono text-[10px] font-semibold flex items-center justify-center shrink-0">
                  {getInitials(displayName)}
                </span>
                {!collapsed && (
                  <span className="text-left min-w-0">
                    <span className="block text-xs font-semibold text-[var(--text-primary)] truncate leading-tight">
                      {displayName}
                    </span>
                    <span className="block text-[10px] text-[var(--text-faint)] truncate leading-tight mt-0.5">
                      {displaySub}
                    </span>
                  </span>
                )}
              </span>
              {!collapsed && (
                <ChevronsUpDown
                  className="w-3.5 h-3.5 text-[var(--text-faint)] shrink-0"
                  strokeWidth={1.75}
                />
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="view-fade absolute bottom-full left-0 mb-2 w-60 rounded-xl modal-panel p-1.5 space-y-1 z-50"
              >
                <div className="px-3 py-2 border-b border-[var(--border-hairline)]">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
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
                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2 transition-colors duration-150"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal
                      className="w-3.5 h-3.5 text-[var(--text-secondary)]"
                      strokeWidth={1.75}
                    />
                    <span>Stage &amp; Goal</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--accent)]">{stageLabel}</span>
                </button>

                <div className="px-3 py-2 border-t border-[var(--border-hairline)] space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--text-faint)]">Appearance</div>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
                    {themeOptions.map(({ id, label, Icon }) => {
                      const active = resolvedTheme === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setTheme(id)}
                          aria-pressed={active}
                          className={`inline-flex items-center justify-center gap-1 py-1 rounded-md text-[11px] font-medium transition-colors duration-150 ${
                            active
                              ? 'bg-[var(--surface-solid)] text-[var(--text-primary)] shadow-2xs border border-[var(--border-hairline)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                          }`}
                        >
                          <Icon className="w-3 h-3" strokeWidth={1.75} />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isAdmin && (
                  <Link
                    role="menuitem"
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2 border-t border-[var(--border-hairline)] transition-colors duration-150"
                  >
                    <Shield className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Admin Authoring</span>
                  </Link>
                )}

                {user ? (
                  <button
                    role="menuitem"
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await signOut();
                      router.push('/login');
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--crimson)] hover:bg-[var(--crimson-soft)] flex items-center gap-2 border-t border-[var(--border-hairline)] transition-colors duration-150"
                  >
                    <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  status.supabaseConfigured && (
                    <Link
                      role="menuitem"
                      href="/login"
                      onClick={() => setMenuOpen(false)}
                      className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] flex items-center gap-2 border-t border-[var(--border-hairline)] transition-colors duration-150"
                    >
                      <LogIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Sign In / Sync Account</span>
                    </Link>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Slim Top Bar (Desktop stays completely clean!) */}
      <header className="md:hidden sticky top-0 z-40 glass-panel border-x-0 border-t-0 print:hidden">
        <div className="px-3 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-sidebar-drawer"
              aria-label="Open navigation menu"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl glass-pill text-[var(--text-primary)] shrink-0"
            >
              <Menu className="w-4 h-4" strokeWidth={1.75} />
            </button>

            <Link
              href="/map"
              onClick={() => setMobileNavOpen(false)}
              className="flex items-center gap-2 shrink-0"
            >
              {brandMark}
              <span className="font-display text-[15px] font-semibold text-[var(--text-primary)] tracking-tight">
                Math2ML
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCmdkOpen(true)}
              aria-label="Open command palette and search"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Search className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={toggleAdvisor}
              aria-label={isStudioPage ? 'Open AI Study Tutor' : 'Open Math-to-AI Study Advisor'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]"
            >
              <Sparkles className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {resolvedTheme === 'dark' ? (
                <Moon className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Sun className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-In Left Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          id="mobile-sidebar-drawer"
          className="md:hidden fixed inset-0 z-50 flex print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
          />
          <aside className="popover-enter relative z-10 w-72 max-w-[82vw] h-full modal-panel border-y-0 border-l-0 flex flex-col">
            <div className="h-14 px-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <Link
                href="/map"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5"
              >
                {brandMark}
                <span className="font-display text-[15px] font-semibold text-[var(--text-primary)] tracking-tight">
                  Math2ML
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Mobile Navigation">
              <Link
                href="/map"
                onClick={() => setMobileNavOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                  isMapActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <Compass className="w-4 h-4" strokeWidth={1.75} />
                <span>Curriculum</span>
              </Link>
              <Link
                href="/map?view=graph"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                <GitFork className="w-4 h-4" strokeWidth={1.75} />
                <span>Concept Graph</span>
              </Link>
              <Link
                href={`/concept/${resumeConceptId}`}
                onClick={() => setMobileNavOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                  isStudioPage
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <FlaskConical className="w-4 h-4" strokeWidth={1.75} />
                <span>Resume Lab</span>
              </Link>
              <Link
                href="/map?path=open"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                <span className="flex items-center gap-2.5">
                  <Route className="w-4 h-4" strokeWidth={1.75} />
                  <span>Study Path</span>
                </span>
                {trackTotal > 0 && (
                  <span className="font-mono text-xs text-[var(--text-faint)]">
                    {trackDone}/{trackTotal}
                  </span>
                )}
              </Link>
              <Link
                href="/my-semester"
                onClick={() => setMobileNavOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                  isSemesterActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <ListChecks className="w-4 h-4" strokeWidth={1.75} />
                <span>My Progress</span>
              </Link>
              <Link
                href="/my-semester?tab=gaps"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                <span className="flex items-center gap-2.5">
                  <TriangleAlert className="w-4 h-4" strokeWidth={1.75} />
                  <span>Weak Roots</span>
                </span>
                {gapCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)] font-mono text-xs font-medium">
                    {gapCount}
                  </span>
                )}
              </Link>
              <Link
                href="/my-semester?tab=library"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4" strokeWidth={1.75} />
                  <span>Library &amp; Notes</span>
                </span>
                {libraryCount > 0 && (
                  <span className="font-mono text-xs text-[var(--text-faint)]">
                    {libraryCount}
                  </span>
                )}
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    isAdminActive
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <Shield className="w-4 h-4" strokeWidth={1.75} />
                  <span>Admin Authoring</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setPreferencesOpen(true);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2.5">
                  <SlidersHorizontal className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  <span>Stage &amp; Goal</span>
                </span>
                <span className="font-mono text-xs text-[var(--accent)]">{stageLabel}</span>
              </button>
            </nav>

            <div className="p-3 border-t border-[var(--border-hairline)] space-y-2">
              <div className="px-2 py-1">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {displayName}
                </div>
                <div className="text-[11px] text-[var(--text-faint)] truncate">{displaySub}</div>
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={async () => {
                    setMobileNavOpen(false);
                    await signOut();
                    router.push('/login');
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-[var(--crimson)] hover:bg-[var(--crimson-soft)] flex items-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Sign Out</span>
                </button>
              ) : (
                status.supabaseConfigured && (
                  <Link
                    href="/login"
                    onClick={() => setMobileNavOpen(false)}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] flex items-center gap-2"
                  >
                    <LogIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Sign In / Sync Account</span>
                  </Link>
                )
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
