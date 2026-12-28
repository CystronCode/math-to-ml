'use client';

import React, { useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  ArrowRight,
  Bookmark,
  GitFork,
  ListChecks,
  Lock,
  Moon,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getConceptLockState } from '@/lib/semesterLock';
import { slugifyTopic } from '@/lib/slug';
import { usePortal } from '@/components/PortalProvider';

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function suggestTypoMatches(rawQuery: string) {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 3) return [];
  const qWords = q.split(/\s+/).filter((w) => w.length >= 3);
  const scored: Array<{ id: string; title: string; sem: number; dist: number }> = [];

  for (const c of CONCEPTS) {
    const terms = `${c.title} ${c.domain}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);
    let best = Infinity;
    for (const qw of qWords) {
      const limit = qw.length >= 6 ? 2 : 1;
      for (const tw of terms) {
        if (Math.abs(qw.length - tw.length) > limit) continue;
        const d = levenshtein(qw, tw);
        if (d <= limit && d < best) best = d;
      }
    }
    if (best < Infinity) scored.push({ id: c.id, title: c.title, sem: c.sem, dist: best });
  }
  return scored.sort((a, b) => a.dist - b.dist).slice(0, 3);
}

export function CommandPalette() {
  const pathname = usePathname();
  const router = useRouter();
  const isStudioPage = pathname.startsWith('/concept/') || pathname.startsWith('/topic/');
  const {
    user,
    progress,
    cmdkOpen,
    setCmdkOpen,
    bridgeCards,
    setActiveBridgeCard,
    openOutsideTopicRequest,
    setPreferencesOpen,
    setTheme,
    showToast,
  } = usePortal();
  const isAdmin = user?.role === 'admin';

  const [query, setQuery] = useState('');

  const filteredConcepts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CONCEPTS.slice(0, 8);
    return CONCEPTS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        `sem ${c.sem}`.includes(q)
    );
  }, [query]);

  const typoSuggestions = useMemo(
    () => (filteredConcepts.length === 0 ? suggestTypoMatches(query) : []),
    [filteredConcepts.length, query]
  );

  if (!cmdkOpen) return null;

  const close = () => {
    setCmdkOpen(false);
    setQuery('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-start justify-center pt-[12dvh] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <Command
        shouldFilter={false}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close();
          }
        }}
        className="popover-enter w-full max-w-xl rounded-xl bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--text-faint)] shrink-0" strokeWidth={1.75} />
          <Command.Input
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder="Jump to any Sem 1–7 concept, or type an outside-syllabus math topic…"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] font-mono text-[10px] text-[var(--text-faint)]">
            Esc
          </kbd>
        </div>

        <Command.List className="max-h-[58dvh] overflow-y-auto p-2 space-y-2">
          {/* Outside-Syllabus Dynamic Workspace & Bridge Card CTAs */}
          {query.trim().length >= 3 && (
            <Command.Group
              heading="On-demand topic"
              className="px-2 py-1 text-[11px] font-medium text-[var(--accent)]"
            >
              <Command.Item
                value={`dynamic-workspace-${query}`}
                onSelect={() => {
                  const slug = slugifyTopic(query.trim()) || 'topic';
                  close();
                  router.push(`/topic/${slug}`);
                }}
                className="mt-1 px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--accent-soft)] border border-[var(--accent-border)] cursor-pointer transition-colors duration-150"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.75} />
                  <span className="truncate">Open Dynamic Workspace for &ldquo;{query.trim()}&rdquo;</span>
                </span>
                <span className="font-mono text-[10px] text-[var(--accent)] shrink-0">Enter ↵</span>
              </Command.Item>
              <Command.Item
                value={`bridge-${query}`}
                onSelect={() => {
                  const topic = query.trim();
                  close();
                  openOutsideTopicRequest(topic);
                }}
                className="mt-1 px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer transition-colors duration-150"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" strokeWidth={1.75} />
                  <span className="truncate">Generate Math → ML Bridge Card for &ldquo;{query.trim()}&rdquo;</span>
                </span>
                <span className="font-mono text-[10px] text-[var(--text-faint)] shrink-0">Quick card</span>
              </Command.Item>
            </Command.Group>
          )}

          {/* Typo Suggestions */}
          {typoSuggestions.length > 0 && (
            <Command.Group
              heading="Did you mean"
              className="px-2 py-1 text-[11px] font-medium text-[var(--amber)]"
            >
              {typoSuggestions.map((s) => {
                const target = CONCEPT_MAP[s.id];
                const lockState = target
                  ? getConceptLockState(target, CONCEPTS, progress, { isAdmin })
                  : null;
                return (
                  <Command.Item
                    key={s.id}
                    value={`typo-${s.id}`}
                    onSelect={() => {
                      if (lockState?.locked) {
                        showToast(lockState.reason);
                        return;
                      }
                      close();
                      router.push(`/concept/${s.id}`);
                    }}
                    className={`mt-1 px-3 py-2 rounded-lg flex items-center justify-between text-xs font-medium cursor-pointer transition-colors duration-150 ${
                      lockState?.locked
                        ? 'text-[var(--text-faint)] opacity-75'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {lockState?.locked && <Lock className="w-3 h-3" strokeWidth={1.75} />}
                      <span>{s.title}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-faint)]">
                      {lockState?.locked ? `Locked · Sem ${s.sem}` : `Sem ${s.sem}`}
                    </span>
                  </Command.Item>
                );
              })}
            </Command.Group>
          )}

          {/* Core Concepts */}
          {filteredConcepts.length > 0 && (
            <Command.Group
              heading={`Sem 1–7 core concepts (${filteredConcepts.length})`}
              className="px-2 py-1 text-[11px] font-medium text-[var(--text-faint)]"
            >
              {filteredConcepts.map((c) => {
                const lockState = getConceptLockState(c, CONCEPTS, progress, { isAdmin });
                return (
                  <Command.Item
                    key={c.id}
                    value={c.id}
                    onSelect={() => {
                      if (lockState.locked) {
                        showToast(lockState.reason);
                        return;
                      }
                      close();
                      router.push(`/concept/${c.id}`);
                    }}
                    className={`mt-0.5 px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors duration-150 ${
                      lockState.locked
                        ? 'text-[var(--text-secondary)] opacity-70'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate inline-flex items-center gap-1.5">
                        {lockState.locked && <Lock className="w-3 h-3 text-[var(--text-faint)] shrink-0" strokeWidth={1.75} />}
                        <span className="truncate">{c.title}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {lockState.locked ? lockState.reason : `${c.domain} · ${c.summary}`}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--text-secondary)] shrink-0">
                      {lockState.locked ? `Locked` : `Sem ${c.sem}`}
                    </span>
                  </Command.Item>
                );
              })}
            </Command.Group>
          )}

          {/* Saved Bridge Cards */}
          {bridgeCards.length > 0 && (
            <Command.Group
              heading="Saved bridge cards"
              className="px-2 py-1 text-[11px] font-medium text-[var(--text-faint)]"
            >
              {bridgeCards.slice(0, 5).map((card) => (
                <Command.Item
                  key={card.id}
                  value={`card-${card.id}`}
                  onSelect={() => {
                    close();
                    setActiveBridgeCard(card);
                  }}
                  className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                  <span className="truncate">{card.title}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {/* Quick Actions */}
          <Command.Group
            heading="Navigation & settings"
            className="px-2 py-1 text-[11px] font-medium text-[var(--text-faint)]"
          >
            <Command.Item
              value="nav-map"
              onSelect={() => {
                close();
                router.push('/map');
              }}
              className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Open Curriculum</span>
            </Command.Item>
            <Command.Item
              value="nav-graph"
              onSelect={() => {
                close();
                router.push('/map?view=graph');
              }}
              className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
              <span>Open Concept Graph &amp; Flowchart</span>
            </Command.Item>
            <Command.Item
              value="nav-progress"
              onSelect={() => {
                close();
                router.push('/my-semester');
              }}
              className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Open My Progress &amp; Notes</span>
            </Command.Item>
            {!isStudioPage && (
              <Command.Item
                value="open-advisor"
                onSelect={() => {
                  close();
                  window.dispatchEvent(new CustomEvent('mathtoml:toggle-advisor'));
                }}
                className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                <span>Toggle AI Study Advisor</span>
              </Command.Item>
            )}
            <Command.Item
              value="open-prefs"
              onSelect={() => {
                close();
                setPreferencesOpen(true);
              }}
              className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Stage &amp; Goal Preferences</span>
            </Command.Item>
            {isAdmin && (
              <Command.Item
                value="nav-admin"
                onSelect={() => {
                  close();
                  router.push('/admin');
                }}
                className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
                <span>Admin Authoring Console</span>
              </Command.Item>
            )}
            <Command.Item
              value="theme-light"
              onSelect={() => {
                setTheme('light');
                close();
              }}
              className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <Sun className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Theme: Light</span>
            </Command.Item>
            <Command.Item
              value="theme-dark"
              onSelect={() => {
                setTheme('dark');
                close();
              }}
              className="mt-0.5 px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <Moon className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Theme: Dark</span>
            </Command.Item>
          </Command.Group>
        </Command.List>

        <div className="px-4 py-2 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex items-center justify-between text-[11px] text-[var(--text-faint)]">
          <span>Use ↑ ↓ to navigate · Enter to select</span>
          <span className="font-mono">Esc to close</span>
        </div>
      </Command>
    </div>
  );
}
