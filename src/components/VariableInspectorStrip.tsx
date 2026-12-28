'use client';

import React, { useState } from 'react';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import type { SymbolMeaning } from '@/lib/types';

interface VariableInspectorStripProps {
  symbols: SymbolMeaning[];
  compact?: boolean;
}

/**
 * Interactive variable breakdown directly beneath concept equations.
 * Clicking any symbol pill shows both:
 *  - What it means (mathematical definition)
 *  - What it represents (concrete ML role & tensor/scalar shape)
 */
export function VariableInspectorStrip({ symbols, compact = false }: VariableInspectorStripProps) {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  if (symbols.length === 0) return null;

  const safeIdx = selectedIdx >= 0 && selectedIdx < symbols.length ? selectedIdx : 0;
  const active = symbols[safeIdx];

  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/55 p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-faint)]">
          Variables · tap to inspect
        </span>
        {active?.shapeHint && (
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
            {active.shapeHint}
          </span>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Equation variables"
        className="flex flex-wrap items-center gap-1.5"
      >
        {symbols.map((sym, idx) => {
          const isSelected = idx === safeIdx;
          return (
            <button
              key={`${sym.symbol}-${idx}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedIdx(idx)}
              className={`px-2 py-1 rounded-md border text-[11px] transition-colors duration-150 inline-flex items-center gap-1 ${
                isSelected
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)] font-medium shadow-2xs'
                  : 'bg-[var(--surface)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
              }`}
            >
              <KaTeXFormula latex={sym.symbol} displayMode={false} />
            </button>
          );
        })}
      </div>

      {active && (
        <div
          className={`rounded-md bg-[var(--surface)] border border-[var(--border-hairline)] ${
            compact ? 'p-2.5' : 'p-3'
          } space-y-1.5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-primary)]">{active.name}</span>
            {active.equationSide && (
              <span className="font-mono text-[10px] text-[var(--text-faint)]">
                {active.equationSide === 'math'
                  ? 'Math equation'
                  : active.equationSide === 'ml'
                    ? 'ML form'
                    : 'Math + ML'}
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] leading-relaxed">
            <strong className="text-[var(--terra)] font-medium">Means:</strong>{' '}
            {active.meaning ?? active.layman}
          </p>
          <p className="text-[11px] sm:text-xs text-[var(--text-primary)] leading-relaxed">
            <strong className="text-[var(--accent)] font-medium">Represents in ML:</strong>{' '}
            {active.represents ?? active.layman}
          </p>
        </div>
      )}
    </div>
  );
}
