'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Plus, Trash2 } from 'lucide-react';
import { DOMAIN_OPTIONS } from '@/data/concepts';

interface AdminConceptRow {
  id: string;
  source: 'seed' | 'admin' | 'ai_generated';
  status: 'draft' | 'published';
  sem: number;
  domain: string;
  title: string;
  summary: string;
  updated_at: string;
}

export function AdminConsoleView() {
  const [concepts, setConcepts] = useState<AdminConceptRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft' | 'ai_generated'>('all');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [sem, setSem] = useState(3);
  const [domain, setDomain] = useState<string>('Linear Algebra');
  const [summary, setSummary] = useState('');
  const [mathLatex, setMathLatex] = useState('');
  const [mlLatex, setMlLatex] = useState('');
  const [saving, setSaving] = useState(false);

  async function fetchConcepts() {
    try {
      const res = await fetch('/api/admin/concepts');
      const data = (await res.json()) as { concepts?: AdminConceptRow[]; error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Admin access required.');
        setConcepts([]);
      } else {
        setConcepts(data.concepts ?? []);
        setError(null);
      }
    } catch {
      setError('Could not load admin concepts.');
    } finally {
      setLoading(false);
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    await fetchConcepts();
  }

  useEffect(() => {
    let active = true;
    fetch('/api/admin/concepts')
      .then(async (res) => {
        const data = (await res.json()) as { concepts?: AdminConceptRow[]; error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? 'Admin access required.');
          setConcepts([]);
        } else {
          setConcepts(data.concepts ?? []);
        }
      })
      .catch(() => {
        if (active) setError('Could not load admin concepts.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/concepts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          sem,
          domain,
          summary: summary.trim(),
          status: 'draft',
          payload: { mathLatex, mlLatex },
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Failed to save concept.');
      } else {
        setTitle('');
        setSummary('');
        setMathLatex('');
        setMlLatex('');
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(row: AdminConceptRow) {
    const next = row.status === 'published' ? 'draft' : 'published';
    const res = await fetch(`/api/admin/concepts/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) await load();
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/admin/concepts/${id}`, { method: 'DELETE' });
    if (res.ok) await load();
  }

  const visible = concepts.filter((c) => {
    if (filter === 'all') return true;
    if (filter === 'ai_generated') return c.source === 'ai_generated';
    return c.status === filter;
  });

  return (
    <section className="view-fade space-y-8 pb-12">
      <div className="space-y-2">
        <div className="text-xs font-mono text-[var(--text-secondary)]">
          Admin authoring · Role-gated workspace
        </div>
        <h1 className="text-3xl sm:text-4xl font-medium text-[var(--text-primary)] leading-tight">
          Curriculum Authoring Console
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Create new Math → AI lessons, review AI-generated drafts, and publish approved concepts
          to the live curriculum.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--crimson)]"
        >
          {error} Promote your user via{' '}
          <code className="font-mono">
            update public.profiles set role = &apos;admin&apos; where id = &apos;&lt;uid&gt;&apos;;
          </code>{' '}
          in Supabase SQL Editor.
        </div>
      )}

      {/* Create Concept Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-medium text-[var(--text-primary)]">New concept draft</h2>
          <span className="text-xs font-mono text-[var(--text-secondary)]">source: admin</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Concept title (e.g. Kalman Filters)"
            className="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-sm text-[var(--text-primary)] md:col-span-2"
          />
          <select
            value={sem}
            onChange={(e) => setSem(Number(e.target.value))}
            aria-label="Semester"
            className="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-sm text-[var(--text-primary)]"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((s) => (
              <option key={s} value={s}>
                Sem {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            aria-label="Math Pillar"
            className="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-sm text-[var(--text-primary)]"
          >
            {DOMAIN_OPTIONS.filter((d) => d !== 'ALL').map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={mathLatex}
            onChange={(e) => setMathLatex(e.target.value)}
            placeholder="Core Math LaTeX"
            className="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs font-mono text-[var(--text-primary)]"
          />
          <input
            type="text"
            value={mlLatex}
            onChange={(e) => setMlLatex(e.target.value)}
            placeholder="ML Equation LaTeX"
            className="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs font-mono text-[var(--text-primary)]"
          />
        </div>

        <textarea
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="One-sentence summary of what this concept does in ML…"
          className="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-sm text-[var(--text-primary)]"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>{saving ? 'Saving…' : 'Create draft'}</span>
          </button>
        </div>
      </form>

      {/* Concept Table */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-medium text-[var(--text-primary)]">
            Stored concepts ({visible.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {(['all', 'published', 'draft', 'ai_generated'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                  filter === f
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                }`}
              >
                {f === 'ai_generated' ? 'AI drafts' : f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[var(--text-secondary)]">Loading curriculum…</p>
        ) : visible.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No matching concepts in Supabase yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {visible.map((row) => (
              <div
                key={row.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/topic/${row.id}`}
                      className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                    >
                      {row.title}
                    </Link>
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                      Sem {row.sem} · {row.source}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[11px] font-medium ${
                        row.status === 'published'
                          ? 'bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage-border)]'
                          : 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]'
                      }`}
                    >
                      {row.status}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                    {row.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleStatus(row)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)]"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{row.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${row.title}`}
                    onClick={() => void handleDelete(row.id)}
                    className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--crimson)]"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
