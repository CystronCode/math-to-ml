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

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

  return (
    <div className="max-w-md mx-auto my-20 p-6 rounded-xl glass-panel space-y-4">
      <div className="font-mono text-[11px] font-medium text-[var(--crimson)]">
        {isOffline ? 'Connection lost' : 'Unexpected error'}
      </div>
      <h1 className="text-xl font-semibold text-[var(--text-primary)]">
        {isOffline ? 'You appear to be offline' : 'Unable to load this view'}
      </h1>
      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
        {isOffline
          ? 'Your saved notes and progress remain safe locally. Reconnect and try again, or return to the Learning Map.'
          : 'Your saved notes and progress remain safe. Reload this section or return to the Learning Map.'}
      </p>
      {error.digest && (
        <div className="font-mono text-[11px] text-[var(--text-faint)]">
          Reference ID: {error.digest}
        </div>
      )}
      <div className="flex items-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={reset}
          className="h-9 px-4 rounded-lg tactile-cta text-xs font-medium"
        >
          Try again
        </button>
        <Link
          href="/map"
          className="inline-flex items-center h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
        >
          Back to Map
        </Link>
      </div>
    </div>
  );
}
