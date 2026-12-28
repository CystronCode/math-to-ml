'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Pencil, Plus, Search, Shield, Trash2, X } from 'lucide-react';
import { DOMAIN_OPTIONS } from '@/data/concepts';
import { usePortal } from '@/components/PortalProvider';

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
  const { user, authLoading, status } = usePortal();
  const isAdmin = user?.role === 'admin';

  const [concepts, setConcepts] = useState<AdminConceptRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft' | 'ai_generated'>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [sem, setSem] = useState(3);
  const [domain, setDomain] = useState<string>('Linear Algebra');
  const [summary, setSummary] = useState('');
  const [mathLatex, setMathLatex] = useState('');
  const [mlLatex, setMlLatex] = useState('');
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<AdminConceptRow | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminConceptRow | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    if (authLoading || !isAdmin) return;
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
  }, [authLoading, isAdmin]);

  useEffect(() => {
    if (!editing && !deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget && !deleting) setDeleteTarget(null);
      else if (editing && !editSaving) {
        setEditing(null);
        setEditError(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, editSaving, deleteTarget, deleting]);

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
    } catch {
      setError('Network error while creating concept draft.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/admin/concepts/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editing.title.trim(),
          sem: editing.sem,
          domain: editing.domain,
          summary: editing.summary.trim(),
          status: editing.status,
        }),
      });
      if (res.ok) {
        setEditing(null);
        setEditError(null);
        await load();
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setEditError(data.error ?? 'Failed to update concept.');
      }
    } catch {
      setEditError('Network error while updating concept.');
    } finally {
      setEditSaving(false);
    }
  }

  async function toggleStatus(row: AdminConceptRow) {
    const next = row.status === 'published' ? 'draft' : 'published';
    setError(null);
    try {
      const res = await fetch(`/api/admin/concepts/${row.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      if (res.ok) {
        await load();
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Failed to update concept status.');
      }
    } catch {
      setError('Network error while updating concept status.');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/concepts/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      if (res.ok) {
        await load();
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Failed to delete concept.');
      }
    } catch {
      setDeleteTarget(null);
      setError('Network error while deleting concept.');
    } finally {
      setDeleting(false);
    }
  }

  const counts = useMemo(() => {
    return {
      total: concepts.length,
      published: concepts.filter((c) => c.status === 'published').length,
      draft: concepts.filter((c) => c.status === 'draft').length,
      ai: concepts.filter((c) => c.source === 'ai_generated').length,
    };
  }, [concepts]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return concepts.filter((c) => {
      const matchesTab =
        filter === 'all'
          ? true
          : filter === 'ai_generated'
            ? c.source === 'ai_generated'
            : c.status === filter;
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q);
      return matchesTab && matchesQuery;
    });
  }, [concepts, filter, search]);

  if (authLoading) {
    return (
      <section className="view-fade py-16 text-center text-xs text-[var(--text-secondary)]">
        Checking workspace permissions…
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="view-fade max-w-md mx-auto my-16 p-6 rounded-xl glass-panel space-y-4">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium text-[var(--amber)]">
          <Shield className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Restricted workspace</span>
        </div>
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Admin access required
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
          {user
            ? 'Your account does not have authoring permissions for this console.'
            : 'Sign in with an administrator account to manage curriculum concepts.'}
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <Link
            href="/map"
            className="inline-flex items-center h-9 px-4 rounded-lg tactile-cta text-xs font-medium"
          >
            Back to Map
          </Link>
          {!user && status.supabaseConfigured && (
            <Link
              href="/login"
              className="inline-flex items-center h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)]"
            >
              Sign In
            </Link>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="view-fade space-y-6 pb-12">
      <div className="space-y-1">
        <div className="text-[11px] font-mono text-[var(--text-faint)]">
          Admin authoring · Role-gated workspace
        </div>
        <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
          Curriculum Authoring Console
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Create new Math2ML lessons, review AI-generated drafts, edit metadata, and publish approved concepts.
        </p>
      </div>

      {/* Compact Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl glass-panel p-4">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">Total Concepts</div>
          <div className="text-2xl font-semibold text-[var(--text-primary)] tabular-nums mt-0.5">{counts.total}</div>
        </div>
        <div className="rounded-xl glass-panel p-4">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">Published</div>
          <div className="text-2xl font-semibold text-[var(--sage)] tabular-nums mt-0.5">{counts.published}</div>
        </div>
        <div className="rounded-xl glass-panel p-4">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">Drafts</div>
          <div className="text-2xl font-semibold text-[var(--amber)] tabular-nums mt-0.5">{counts.draft}</div>
        </div>
        <div className="rounded-xl glass-panel p-4">
          <div className="text-[11px] font-medium text-[var(--text-faint)]">AI Generated</div>
          <div className="text-2xl font-semibold text-[var(--accent)] tabular-nums mt-0.5">{counts.ai}</div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--crimson)]"
        >
          {error}
        </div>
      )}

      {/* Create Concept Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl glass-panel p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">New concept draft</h2>
          <span className="text-[11px] font-mono text-[var(--text-faint)]">source: admin</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Concept title (e.g. Kalman Filters)"
            className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)] md:col-span-2"
          />
          <select
            value={sem}
            onChange={(e) => setSem(Number(e.target.value))}
            aria-label="Semester"
            className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((s) => (
              <option key={s} value={s}>
                Sem {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            aria-label="Math Pillar"
            className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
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
            className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-mono text-[var(--text-primary)]"
          />
          <input
            type="text"
            value={mlLatex}
            onChange={(e) => setMlLatex(e.target.value)}
            placeholder="ML Equation LaTeX"
            className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-mono text-[var(--text-primary)]"
          />
        </div>

        <textarea
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="One-sentence summary of what this concept does in ML…"
          className="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg tactile-cta disabled:opacity-50 text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{saving ? 'Saving…' : 'Create draft'}</span>
          </button>
        </div>
      </form>

      {/* Concept Table */}
      <div className="rounded-xl glass-panel p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Stored concepts ({visible.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[var(--text-faint)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search concepts…"
                aria-label="Search stored concepts"
                className="h-8 w-44 pl-8 pr-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)]"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['all', 'published', 'draft', 'ai_generated'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                    filter === f
                      ? 'bg-[var(--text-primary)] text-[var(--surface)] border-transparent'
                      : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f === 'ai_generated' ? 'AI drafts' : f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[var(--text-secondary)] py-6 text-center">Loading curriculum…</p>
        ) : visible.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)] py-6 text-center">No matching concepts found.</p>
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
                    <span className="font-mono text-[11px] text-[var(--text-faint)]">
                      Sem {row.sem} · {row.domain} · {row.source}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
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

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${row.title}`}
                    onClick={() => {
                      setEditError(null);
                      setEditing({ ...row });
                    }}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] text-xs font-medium text-[var(--text-primary)]"
                  >
                    <Pencil className="w-3 h-3" strokeWidth={1.75} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleStatus(row)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent-border)] text-xs font-medium text-[var(--text-primary)]"
                  >
                    <Check className="w-3 h-3" strokeWidth={1.75} />
                    <span>{row.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${row.title}`}
                    onClick={() => setDeleteTarget(row)}
                    className="p-2 rounded-lg text-[var(--text-faint)] hover:text-[var(--crimson)] hover:bg-[var(--crimson-soft)] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Concept Modal (uses existing PATCH /api/admin/concepts/[id]) */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editing.title}`}
          className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !editSaving) {
              setEditing(null);
              setEditError(null);
            }
          }}
        >
          <form
            onSubmit={handleSaveEdit}
            className="popover-enter bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Edit concept metadata
              </h2>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={() => {
                  setEditing(null);
                  setEditError(null);
                }}
                className="p-1.5 rounded-lg text-[var(--text-faint)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {editError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--crimson)]"
              >
                {editError}
              </div>
            )}

            <div className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Title</span>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-medium text-[var(--text-secondary)]">Semester</span>
                  <select
                    value={editing.sem}
                    onChange={(e) => setEditing({ ...editing, sem: Number(e.target.value) })}
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                      <option key={s} value={s}>
                        Sem {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-[var(--text-secondary)]">Status</span>
                  <select
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        status: e.target.value as 'draft' | 'published',
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Math Pillar</span>
                <select
                  value={editing.domain}
                  onChange={(e) => setEditing({ ...editing, domain: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                >
                  {DOMAIN_OPTIONS.filter((d) => d !== 'ALL').map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Summary</span>
                <textarea
                  rows={3}
                  value={editing.summary}
                  onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                  className="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                disabled={editSaving}
                onClick={() => {
                  setEditing(null);
                  setEditError(null);
                }}
                className="h-9 px-3.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="h-9 px-4 rounded-lg tactile-cta text-xs font-medium"
              >
                {editSaving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete concept"
          className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="popover-enter bg-[var(--surface-elevated)] backdrop-blur-xl border border-[var(--border-strong)] shadow-2xl rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Delete &ldquo;{deleteTarget.title}&rdquo;?
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              This permanently removes the concept record from Supabase. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-3.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="h-9 px-4 rounded-lg bg-[var(--crimson)] text-white text-xs font-medium disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Delete concept'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
