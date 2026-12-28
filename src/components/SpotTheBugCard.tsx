'use client';

import React, { useState } from 'react';
import { Bug, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react';
import { MathRichText } from '@/components/MathRichText';
import type { BugChallenge } from '@/lib/types';

interface SpotTheBugCardProps {
  challenge: BugChallenge;
  onAttempt: (result: { correct: boolean; chosenLine: number }) => void;
}

export function SpotTheBugCard({ challenge, onAttempt }: SpotTheBugCardProps) {
  const [chosenLine, setChosenLine] = useState<number | null>(null);
  const [wrongLines, setWrongLines] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const handleLineClick = (lineNum: number) => {
    if (solved) return;
    setChosenLine(lineNum);
    if (lineNum === challenge.bugLine) {
      setSolved(true);
      onAttempt({ correct: true, chosenLine: lineNum });
    } else {
      if (!wrongLines.includes(lineNum)) {
        setWrongLines((prev) => [...prev, lineNum]);
        onAttempt({ correct: false, chosenLine: lineNum });
      }
    }
  };

  const handleReset = () => {
    setChosenLine(null);
    setWrongLines([]);
    setSolved(false);
    setShowHint(false);
  };

  return (
    <div className="rounded-xl glass-panel p-5 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-medium text-[var(--amber)]">
            <Bug className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Spot the Bug · {challenge.title}</span>
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-primary)] leading-relaxed">
            <MathRichText text={challenge.prompt} />
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!solved && (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              {showHint ? 'Hide hint' : 'Hint'}
            </button>
          )}
          {(wrongLines.length > 0 || solved) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {showHint && !solved && (
        <div className="px-3 py-2 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs text-[var(--text-primary)]">
          <MathRichText text={challenge.hint} />
        </div>
      )}

      <div
        role="group"
        aria-label="Click the line containing the bug"
        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--code-bg)] text-[var(--code-ink)] overflow-hidden"
      >
        <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-[var(--code-muted)]">
          <span>{solved ? 'bug_found.py · Verified' : 'click_the_buggy_line.py'}</span>
          <span>
            {solved
              ? `Line ${challenge.bugLine} fixed`
              : wrongLines.length > 0
                ? `${wrongLines.length} miss${wrongLines.length === 1 ? '' : 'es'} logged`
                : 'Select 1 line'}
          </span>
        </div>

        <div className="p-2 overflow-x-auto no-scrollbar font-mono text-xs leading-relaxed">
          {challenge.codeLines.map((line, idx) => {
            const lineNum = idx + 1;
            const isWrong = wrongLines.includes(lineNum);
            const isCorrectPick = solved && lineNum === challenge.bugLine;
            const isSelected = chosenLine === lineNum;

            return (
              <div key={lineNum} className="space-y-0.5">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  disabled={solved}
                  onClick={() => handleLineClick(lineNum)}
                  className={`w-full text-left flex items-start gap-3 px-2.5 py-1.5 rounded-[5px] transition-colors duration-150 ${
                    isCorrectPick
                      ? 'bg-rose-500/20 text-rose-200 line-through decoration-rose-400/80 pulse-confirm'
                      : isWrong
                        ? 'bg-amber-500/15 text-amber-200'
                        : solved
                          ? 'opacity-65'
                          : 'hover:bg-white/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-400 cursor-pointer'
                  }`}
                >
                  <span className="w-5 text-right select-none text-[var(--code-muted)] tabular-nums shrink-0">
                    {lineNum}
                  </span>
                  <span className="whitespace-pre">{line}</span>
                </button>

                {isCorrectPick && (
                  <div className="flex items-start gap-3 px-2.5 py-1.5 rounded-[5px] bg-emerald-500/20 text-emerald-200">
                    <span className="w-5 text-right select-none text-emerald-400 font-semibold shrink-0">
                      +
                    </span>
                    <span className="whitespace-pre">{challenge.fixLine}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {!solved && wrongLines.length > 0 && chosenLine !== null && (
        <div
          role="status"
          className="px-3.5 py-2.5 rounded-lg bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-xs text-[var(--text-primary)] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-[var(--crimson)] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>
            Line <strong>{chosenLine}</strong> is valid. Try another line — this miss was logged to
            your <strong>Review &amp; Gaps</strong> tab so the tutor can reinforce it.
          </span>
        </div>
      )}

      {solved && (
        <div
          role="status"
          className="px-3.5 py-3 rounded-lg bg-[var(--sage-soft)] border border-[var(--sage-border)] text-xs text-[var(--text-primary)] space-y-1 pulse-confirm"
        >
          <div className="inline-flex items-center gap-1.5 font-semibold text-[var(--sage)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Exact bug caught on line {challenge.bugLine}</span>
          </div>
          <p className="leading-relaxed">
            <MathRichText text={challenge.fixExplanation} />
          </p>
        </div>
      )}
    </div>
  );
}
