'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      JSON.stringify({
        event: 'app_route_error',
        digest: error.digest ?? null,
        message: error.message,
      })
    );
  }, [error]);

  return (
    <div className="max-w-lg my-16 p-6 rounded-xl border border-[var(--crimson-border)] bg-[var(--surface)] text-left space-y-4">
      <div className="font-mono text-xs text-[var(--crimson)]">Something went wrong</div>
      <h1 className="text-2xl font-medium text-[var(--text-primary)]">
        Unable to display this study view
      </h1>
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
        Your saved notes and progress remain safe. Reload this section or return to the Learning
        Map.
      </p>
      {error.digest && (
        <div className="font-mono text-xs text-[var(--text-secondary)]">
          Reference ID: {error.digest}
        </div>
      )}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={reset}
          className="h-11 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150"
        >
          Try again
        </button>
        <Link
          href="/map"
          className="inline-flex items-center h-11 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
        >
          Back to Map
        </Link>
      </div>
    </div>
  );
}
