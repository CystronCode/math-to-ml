import React from 'react';
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="max-w-lg my-16 p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-left space-y-4">
      <div className="font-mono text-xs text-[var(--accent)]">404 · Not found</div>
      <h1 className="text-2xl font-medium text-[var(--text-primary)]">
        This page is not in the Sem 1–7 catalog
      </h1>
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
        Return to the Learning Map or press Ctrl K to create an outside-syllabus Bridge Card for
        any math topic.
      </p>
      <div className="flex items-center gap-3 pt-2">
        <Link
          href="/map"
          className="inline-flex items-center h-11 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
        >
          Open Learning Map
        </Link>
        <Link
          href="/my-semester"
          className="inline-flex items-center h-11 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
        >
          My Progress
        </Link>
      </div>
    </div>
  );
}
