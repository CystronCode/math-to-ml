import React from 'react';
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="max-w-md mx-auto my-20 p-6 rounded-xl glass-panel space-y-4">
      <div className="font-mono text-[11px] font-medium text-[var(--accent)]">404 · Not found</div>
      <h1 className="text-xl font-semibold text-[var(--text-primary)]">
        This page is not in the Sem 1–7 catalog
      </h1>
      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
        Return to the Learning Map or press Ctrl K to create an outside-syllabus Bridge Card for
        any math topic.
      </p>
      <div className="flex items-center gap-2.5 pt-2">
        <Link
          href="/map"
          className="inline-flex items-center h-9 px-4 rounded-lg tactile-cta text-xs font-medium"
        >
          Open Learning Map
        </Link>
        <Link
          href="/my-semester"
          className="inline-flex items-center h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
        >
          My Progress
        </Link>
      </div>
    </div>
  );
}
