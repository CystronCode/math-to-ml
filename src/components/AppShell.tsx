'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AlertTriangle, WifiOff, X } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import { usePortal } from '@/components/PortalProvider';
import { GlobalAdvisorDrawer } from '@/components/GlobalAdvisorDrawer';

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

  // Fix: hide global advisor drawer on both /concept/ and /topic/ studio routes
  // (matches Navbar.tsx visibility logic so the drawer never mounts orphaned)
  const isStudioPage = pathname.startsWith('/concept/') || pathname.startsWith('/topic/');

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex-1 w-full md:pl-[var(--sidebar-w,240px)] transition-[padding-left] duration-200 print:pl-0">
        <main
          id="main-content"
          className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6"
        >
          {!isOnline && (
            <div
              role="status"
              aria-live="polite"
              className="mb-5 px-4 py-2.5 rounded-lg bg-[var(--amber-soft)] border border-[var(--amber-border)] text-xs text-[var(--text-primary)] flex items-center gap-2.5"
            >
              <WifiOff className="w-4 h-4 shrink-0 text-[var(--amber)]" strokeWidth={1.75} />
              <span>
                <strong className="font-medium">Offline mode:</strong> All 28 Sem 1–7 concepts, 2D/3D
                simulations, local notes, and offline tutor hints remain available. Cloud sync resumes
                when reconnected.
              </span>
            </div>
          )}

          {syncError && (
            <div
              role="alert"
              className="mb-5 px-4 py-2.5 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--text-primary)] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--crimson)]" strokeWidth={1.75} />
                <span>{syncError}</span>
              </div>
              <button
                type="button"
                onClick={clearSyncError}
                aria-label="Dismiss sync error"
                className="p-1 rounded-md hover:bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
      {!isStudioPage && <GlobalAdvisorDrawer />}
    </MotionConfig>
  );
}
