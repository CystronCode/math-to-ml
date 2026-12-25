import React from 'react';
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="max-w-lg mx-auto my-16 p-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] text-center space-y-4">
      <div className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
        404 · Not Found
      </div>
      <h1 className="text-xl font-bold text-[var(--text-primary)]">
        This page or concept is not in the Sem 1–7 catalog
      </h1>
      <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
        Jump back to the Learning Map or press Ctrl K to generate an outside-syllabus Bridge Card
        for any math topic.
      </p>
      <div className="flex items-center justify-center gap-2 pt-2">
        <Link
          href="/map"
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
        >
          Open Learning Map
        </Link>
        <Link
          href="/my-semester"
          className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-primary)]"
        >
          My Progress
        </Link>
      </div>
    </div>
  );
}
