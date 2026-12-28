'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';
import type { ProofStep } from '@/lib/types';

interface VisualProofScrubberProps {
  steps: ProofStep[];
  activeStep: number | null;
  isCustomParams: boolean;
  onSelectStep: (step: ProofStep) => void;
}

export function VisualProofScrubber({
  steps,
  activeStep,
  isCustomParams,
  onSelectStep,
}: VisualProofScrubberProps) {
  if (steps.length === 0) return null;

  const currentIdx =
    activeStep !== null ? steps.findIndex((s) => s.step === activeStep) : -1;
  const active = currentIdx >= 0 ? steps[currentIdx] : null;

  const goPrev = () => {
    const nextIdx = currentIdx <= 0 ? steps.length - 1 : currentIdx - 1;
    onSelectStep(steps[nextIdx]);
  };

  const goNext = () => {
    const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % steps.length;
    onSelectStep(steps[nextIdx]);
  };

  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/80 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-faint)] mr-1 shrink-0">
            Proof
          </span>
          {steps.map((s) => {
            const isSelected = active?.step === s.step && !isCustomParams;
            return (
              <button
                key={s.step}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectStep(s)}
                title={s.title}
                className={`h-6 px-2 rounded-md border font-mono text-[11px] font-medium transition-colors duration-150 shrink-0 ${
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-transparent'
                    : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                }`}
              >
                {s.step}
              </button>
            );
          })}
          {isCustomParams && (
            <span className="ml-1 px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--text-faint)] shrink-0">
              Custom
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous proof step"
            className="p-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next proof step"
            className="p-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {active ? (
        <div className="space-y-1.5 pt-0.5 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[var(--text-primary)] pt-1">
            <span>
              Step {active.step}: {active.title}
            </span>
          </div>
          <div className="px-2.5 py-1.5 rounded-md bg-[var(--surface)] border border-[var(--border-hairline)] text-xs">
            <KaTeXFormula latex={active.latex} displayMode={true} />
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            <MathRichText text={active.explanation} />
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-[var(--text-faint)]">
          Select a step (1–{steps.length}) to snap the equation and plot through the derivation.
        </p>
      )}
    </div>
  );
}
