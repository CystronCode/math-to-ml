'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AlertTriangle, WifiOff, X } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import { usePortal } from '@/components/PortalProvider';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoading, status, isOnline, syncError, clearSyncError } = usePortal();

  const isAuthPage =
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/reset-password');

  // Uniform route gating across all non-auth pages when Supabase Auth is configured
  useEffect(() => {
    if (!isAuthPage && !authLoading && status.supabaseConfigured && !user) {
      router.replace('/login');
    }
  }, [isAuthPage, authLoading, status.supabaseConfigured, user, router]);

  if (isAuthPage) {
    return (
      <MotionConfig reducedMotion="user">
        <main id="main-content" className="flex-1 w-full">
          {children}
        </main>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <main
        id="main-content"
        className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6"
      >
        {!isOnline && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-100 flex items-center gap-2.5"
          >
            <WifiOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Offline mode:</strong> All 28 Sem 1–7 concepts, 2D/3D simulations, local
              notes, and offline tutor hints remain available. Cloud sync and live AI calls resume
              when reconnected.
            </span>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="mb-4 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-100 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={clearSyncError}
              aria-label="Dismiss sync error"
              className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-900/60 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {children}
      </main>
    </MotionConfig>
  );
}
