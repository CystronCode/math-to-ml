'use client';

import React, { useState } from 'react';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';

export interface SimParameterCardProps {
  label: string;
  symbol?: string;
  symbolLatex?: string;
  formulaRole?: string;
  description?: string;
  effectHint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (nextVal: number) => void;
}

export function SimParameterCard({
  label,
  symbol,
  symbolLatex,
  formulaRole,
  description,
  effectHint,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}: SimParameterCardProps) {
  const [focused, setFocused] = useState(false);

  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-2.5 space-y-1.5 transition-colors duration-150 focus-within:border-[var(--accent-border)]">
      <label className="block space-y-1.5 cursor-pointer">
        <div className="flex items-start justify-between gap-2 text-xs">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-medium text-[var(--text-primary)] leading-tight">
                {label}
              </span>
              {(symbolLatex || symbol) && (
                <span className="px-1.5 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono text-[10px]">
                  {symbolLatex ? (
                    <KaTeXFormula latex={symbolLatex} displayMode={false} />
                  ) : (
                    symbol
                  )}
                </span>
              )}
            </div>
            {formulaRole && (
              <div className="font-mono text-[10px] text-[var(--text-faint)] leading-none">
                Factor: {formulaRole}
              </div>
            )}
          </div>
          <span className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
            {Number(value).toFixed(step < 1 ? 2 : 0)}
            {unit}
          </span>
        </div>

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-full accent-[var(--accent)]"
        />
      </label>

      {description && (
        <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
          <MathRichText text={description} />
        </p>
      )}
      {effectHint && focused && (
        <p className="text-[11px] text-[var(--accent)] leading-snug">
          <MathRichText text={effectHint} />
        </p>
      )}
    </div>
  );
}
