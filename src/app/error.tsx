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
    <div className="max-w-lg mx-auto my-16 p-6 rounded-2xl border border-rose-200 dark:border-rose-800 bg-[var(--surface)] text-center space-y-4">
      <div className="font-mono text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
        Something Went Wrong
      </div>
      <h1 className="text-xl font-bold text-[var(--text-primary)]">
        Unable to display this study view
      </h1>
      <p className="text-xs text-[var(--text-secondary)]">
        Your saved notes and progress remain safe. Try reloading this section or returning to the
        map.
      </p>
      {error.digest && (
        <div className="font-mono text-[11px] text-[var(--text-secondary)]">
          Reference ID: {error.digest}
        </div>
      )}
      <div className="flex items-center justify-center gap-2 pt-2">
        <button
          type="button"
          onClick={reset}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
        >
          Try Again
        </button>
        <Link
          href="/map"
          className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-primary)]"
        >
          Back to Map
        </Link>
      </div>
    </div>
  );
}
