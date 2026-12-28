'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import type { ConceptLockState } from '@/lib/semesterLock';
import type { Concept } from '@/lib/types';

interface SemesterLockGateProps {
  concept: Concept;
  lockState: ConceptLockState;
}

export function SemesterLockGate({ concept, lockState }: SemesterLockGateProps) {
  const nextConcept = lockState.blockingConcepts[0] ?? null;

  return (
    <section
      aria-label={`Semester ${concept.sem} locked`}
      className="view-fade max-w-2xl mx-auto my-8 sm:my-14 rounded-xl glass-panel p-6 sm:p-8 space-y-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--amber-soft)] border border-[var(--amber-border)] font-mono text-[11px] font-medium text-[var(--amber)]">
            <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>
              Semester {concept.sem} Locked · {concept.domain}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            {concept.title}
          </h1>
        </div>
      </div>

      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
        {lockState.reason} You can preview this concept&apos;s card on the map anytime, and it
        opens automatically once you mark every prerequisite semester concept as{' '}
        <strong className="text-[var(--text-primary)]">Mastered</strong>.
      </p>

      {lockState.blockingConcepts.length > 0 && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 space-y-2.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-faint)]">
            Remaining in Semester {lockState.blockingSem} ({lockState.remainingCount})
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {lockState.blockingConcepts.map((item) => (
              <div
                key={item.id}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[var(--text-primary)] truncate">
                    {item.title}
                  </div>
                  <div className="text-[var(--text-secondary)] truncate">{item.domain}</div>
                </div>
                <Link
                  href={`/concept/${item.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent-border)] text-[var(--text-primary)] font-medium shrink-0 transition-colors"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        {nextConcept && (
          <Link
            href={`/concept/${nextConcept.id}`}
            title={`Continue: ${nextConcept.title}`}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg tactile-cta text-xs font-medium"
          >
            <span>Continue</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Link>
        )}
        <Link
          href="/map"
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Map</span>
        </Link>
      </div>
    </section>
  );
}
