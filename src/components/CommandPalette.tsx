'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  ArrowRight,
  Bookmark,
  GitFork,
  ListChecks,
  Monitor,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { CONCEPTS } from '@/data/concepts';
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
  const router = useRouter();
  const {
    cmdkOpen,
    setCmdkOpen,
    bridgeCards,
    setActiveBridgeCard,
    openOutsideTopicRequest,
    setPreferencesOpen,
    setTheme,
  } = usePortal();

  const [query, setQuery] = useState('');

  const filteredConcepts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CONCEPTS.slice(0, 10);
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
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-start justify-center pt-[12dvh] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <Command
        shouldFilter={false}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close();
        }}
        className="view-fade w-full max-w-xl rounded-2xl glass-panel bg-[var(--surface-elevated)] border border-[var(--border-strong)] overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" strokeWidth={1.75} />
          <Command.Input
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder="Jump to any Sem 1–7 concept, or ask any outside-syllabus math topic…"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] font-mono text-[11px] text-[var(--text-faint)]">
            Esc
          </kbd>
        </div>

        <Command.List className="max-h-[60dvh] overflow-y-auto p-2 space-y-2">
          {/* Outside-Syllabus Dynamic Workspace & Bridge Card CTAs whenever user types >= 3 chars */}
          {query.trim().length >= 3 && (
            <Command.Group
              heading="On-demand dynamic topic"
              className="px-2 py-1 text-xs font-medium text-[var(--accent)]"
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
                <span className="inline-flex items-center gap-2">
                  <ArrowRight className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} />
                  <span>Open Full Dynamic Workspace for &ldquo;{query.trim()}&rdquo;</span>
                </span>
                <span className="font-mono text-[11px] text-[var(--accent)]">Enter ↵</span>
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
                <span className="inline-flex items-center gap-2">
                  <ArrowRight className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  <span>Generate Math → ML Bridge Card for &ldquo;{query.trim()}&rdquo;</span>
                </span>
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">Quick card</span>
              </Command.Item>
            </Command.Group>
          )}

          {/* Typo Suggestions if zero exact matches */}
          {typoSuggestions.length > 0 && (
            <Command.Group
              heading="Did you mean"
              className="px-2 py-1 text-xs font-medium text-[var(--amber)]"
            >
              {typoSuggestions.map((s) => (
                <Command.Item
                  key={s.id}
                  value={`typo-${s.id}`}
                  onSelect={() => {
                    close();
                    router.push(`/concept/${s.id}`);
                  }}
                  className="mt-1 px-3 py-2 rounded-lg flex items-center justify-between text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer transition-colors duration-150"
                >
                  <span>{s.title}</span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    Sem {s.sem}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {/* Core Concepts */}
          {filteredConcepts.length > 0 && (
            <Command.Group
              heading={`Sem 1–7 core concepts (${filteredConcepts.length})`}
              className="px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
            >
              {filteredConcepts.map((c) => (
                <Command.Item
                  key={c.id}
                  value={c.id}
                  onSelect={() => {
                    close();
                    router.push(`/concept/${c.id}`);
                  }}
                  className="mt-1 px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer transition-colors duration-150"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{c.title}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {c.domain} · {c.summary}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--text-secondary)] shrink-0">
                    Sem {c.sem}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {/* Saved Outside-Syllabus Bridge Cards */}
          {bridgeCards.length > 0 && (
            <Command.Group
              heading="Saved bridge cards"
              className="px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
            >
              {bridgeCards.slice(0, 5).map((card) => (
                <Command.Item
                  key={card.id}
                  value={`card-${card.id}`}
                  onSelect={() => {
                    close();
                    setActiveBridgeCard(card);
                  }}
                  className="mt-1 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  <Bookmark className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} />
                  <span>{card.title}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {/* Quick Navigation & Theme Actions */}
          <Command.Group
            heading="Navigation and theme"
            className="px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
          >
            <Command.Item
              value="nav-map"
              onSelect={() => {
                close();
                router.push('/map');
              }}
              className="mt-1 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <GitFork className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Open Sem 1–7 Map &amp; Pathway</span>
            </Command.Item>
            <Command.Item
              value="nav-progress"
              onSelect={() => {
                close();
                router.push('/my-semester');
              }}
              className="mt-1 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <ListChecks className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Open My Progress &amp; Notes</span>
            </Command.Item>
            <Command.Item
              value="open-prefs"
              onSelect={() => {
                close();
                setPreferencesOpen(true);
              }}
              className="mt-1 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Study Stage &amp; Goal</span>
            </Command.Item>
            <Command.Item
              value="theme-light"
              onSelect={() => {
                setTheme('light');
                close();
              }}
              className="mt-1 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <Sun className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Theme: Crisp Light Glass</span>
            </Command.Item>
            <Command.Item
              value="theme-dark"
              onSelect={() => {
                setTheme('dark');
                close();
              }}
              className="mt-1 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <Moon className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Theme: Deep Space Dark Glass</span>
            </Command.Item>
            <Command.Item
              value="theme-system"
              onSelect={() => {
                setTheme('system');
                close();
              }}
              className="mt-1 px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] aria-selected:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <Monitor className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Theme: Match system</span>
            </Command.Item>
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  );
}
