'use client';

import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import type {
  DomainReadinessItem,
  SemesterReadinessItem,
  StudyStreakSummary,
} from '@/lib/studyStreak';

interface ReadinessRingsProps {
  semesterItems: SemesterReadinessItem[];
  domainItems: DomainReadinessItem[];
  streak: StudyStreakSummary;
  highestUnlockedSem: number;
}

const RING_SIZE = 48;
const STROKE = 4.5;
const RADIUS = (RING_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function RingSvg({ pct, locked }: { pct: number; locked?: boolean }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = CIRCUMFERENCE * (1 - clamped / 100);
  const strokeColor = locked
    ? 'var(--border-strong)'
    : clamped >= 100
      ? 'var(--sage)'
      : 'var(--accent)';

  return (
    <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
      <svg
        width={RING_SIZE}
        height={RING_SIZE}
        viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="var(--border-hairline)"
          strokeWidth={STROKE}
        />
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={strokeColor}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 280ms var(--ease-standard)' }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-semibold text-[var(--text-primary)] tabular-nums">
        {locked ? (
          <Lock className="w-3.5 h-3.5 text-[var(--text-faint)]" strokeWidth={1.75} />
        ) : (
          `${clamped}%`
        )}
      </span>
    </div>
  );
}

const DAY_LABELS = ['6d', '5d', '4d', '3d', '2d', '1d', 'Today'];

export function ReadinessRings({
  semesterItems,
  domainItems,
  streak,
  highestUnlockedSem,
}: ReadinessRingsProps) {
  const [groupBy, setGroupBy] = useState<'semester' | 'domain'>('semester');

  return (
    <div className="space-y-3 pb-3 border-b border-[var(--border-hairline)]">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 flex-wrap">
          <div
            className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0.5 text-[11px] font-medium"
            role="group"
            aria-label="Readiness ring grouping"
          >
            <button
              type="button"
              onClick={() => setGroupBy('semester')}
              className={`px-2.5 py-1 rounded transition-colors duration-150 ${
                groupBy === 'semester'
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              By Semester
            </button>
            <button
              type="button"
              onClick={() => setGroupBy('domain')}
              className={`px-2.5 py-1 rounded transition-colors duration-150 ${
                groupBy === 'domain'
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              By Math Pillar
            </button>
          </div>
        </div>

        {/* Calm 7-day study rhythm (non-punitive) */}
        <div
          className="inline-flex items-center gap-2 text-[11px] text-[var(--text-secondary)]"
          title="Recent study days based on your notes, checks, and practice activity"
        >
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-faint)]">
            {streak.currentDays > 0
              ? `${streak.currentDays}d rhythm`
              : '7d activity'}
          </span>
          <div className="flex items-center gap-1" aria-label="Last 7 days study activity">
            {streak.activeLast7.map((active, i) => (
              <span
                key={i}
                title={`${DAY_LABELS[i]}: ${active ? 'Active' : 'Rest day'}`}
                className={`w-2 h-2 rounded-full transition-colors ${
                  active
                    ? 'bg-[var(--sage)]'
                    : 'bg-[var(--border-strong)]/60'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {groupBy === 'semester' ? (
        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar masked-edges-x pb-0.5">
          {semesterItems.map((item) => {
            const locked = item.sem > highestUnlockedSem;
            return (
              <div
                key={item.sem}
                className={`min-w-[132px] shrink-0 flex items-center gap-2.5 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75 ${
                  locked ? 'opacity-65' : ''
                }`}
              >
                <RingSvg pct={item.pct} locked={locked} />
                <div className="min-w-0 leading-tight space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Sem {item.sem}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
                    {locked ? 'Locked' : `${item.solid}/${item.total} solid`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {domainItems.map((item) => (
            <div
              key={item.domain}
              className="flex items-center gap-2.5 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75"
            >
              <RingSvg pct={item.pct} />
              <div className="min-w-0 leading-tight space-y-0.5">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {item.domain}
                </div>
                <div className="text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
                  {item.solid}/{item.total} solid
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
