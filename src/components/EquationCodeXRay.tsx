'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import type { Concept } from '@/lib/types';
import { getCodeLinesForBlock } from '@/data/concepts';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';

interface EquationCodeXRayProps {
  concept: Concept;
  hideFormalMathDefault?: boolean;
}

const ACCENTS = [
  {
    pill: 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800',
    pillActive: 'bg-blue-600 text-white border-blue-600',
    lineBg: 'bg-blue-500/20 border-l-2 border-blue-400',
  },
  {
    pill: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800',
    pillActive: 'bg-emerald-600 text-white border-emerald-600',
    lineBg: 'bg-emerald-500/20 border-l-2 border-emerald-400',
  },
  {
    pill: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800',
    pillActive: 'bg-amber-600 text-white border-amber-600',
    lineBg: 'bg-amber-500/20 border-l-2 border-amber-400',
  },
] as const;

export function EquationCodeXRay({
  concept,
  hideFormalMathDefault = false,
}: EquationCodeXRayProps) {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [showFormal, setShowFormal] = useState(!hideFormalMathDefault);
  const [copied, setCopied] = useState(false);

  const codeLines = useMemo(() => concept.code.split('\n'), [concept.code]);

  const highlightedLineSet = useMemo(() => {
    const nums = getCodeLinesForBlock(concept, activeIdx);
    return new Set(nums);
  }, [concept, activeIdx]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(concept.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = concept.code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(ta);
      }
    }
  }

  const activeBlock = concept.coreConcepts[activeIdx] ?? concept.coreConcepts[0];
  const accent = ACCENTS[activeIdx % ACCENTS.length];
  const shortcut = concept.libraryShortcut;

  return (
    <div className="space-y-4">
      {/* What Happens Behind High-Level Library Calls */}
      {shortcut && (
        <div className="rounded-xl bg-indigo-50/80 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/70 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Behind the ML Library Call
            </span>
            <code className="px-2.5 py-1 rounded-md bg-slate-900 text-emerald-300 font-mono text-xs border border-slate-700">
              {shortcut.call}
            </code>
          </div>
          <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
            <strong>What it hides:</strong> <MathRichText text={shortcut.hides} />
          </p>
          {shortcut.underTheHood && (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Under the hood:</strong> <MathRichText text={shortcut.underTheHood} />
            </p>
          )}
        </div>
      )}

      {/* Interactive Semantic Step-to-Code X-Ray */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Math Building Blocks
              </span>
              <button
                type="button"
                onClick={() => setShowFormal((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {showFormal ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showFormal ? 'Hide Equation' : 'Show Equation'}</span>
              </button>
            </div>

            {showFormal ? (
              <div className="rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] p-3 text-xs">
                <KaTeXFormula latex={concept.mlLatex} displayMode={true} />
              </div>
            ) : (
              <div className="rounded-lg bg-blue-50/60 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800 p-3 text-xs text-blue-950 dark:text-blue-100 leading-relaxed">
                <strong>Plain-English view active.</strong> Select any step below to highlight its
                exact NumPy lines.
              </div>
            )}

            <div className="space-y-2" role="group" aria-label="Select math step to highlight code">
              {concept.coreConcepts.map((block, idx) => {
                const isSelected = idx === activeIdx;
                const a = ACCENTS[idx % ACCENTS.length];
                const mappedLines = getCodeLinesForBlock(concept, idx);
                return (
                  <button
                    key={block.title}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveIdx(idx)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition ${
                      isSelected ? a.pillActive : a.pill
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span>
                        <MathRichText text={block.title} />
                      </span>
                      {mappedLines.length > 0 && (
                        <span className="font-mono text-[11px] opacity-85 shrink-0">
                          L{mappedLines[0]}
                          {mappedLines.length > 1 ? `–${mappedLines[mappedLines.length - 1]}` : ''}
                        </span>
                      )}
                    </div>
                    <div className={`mt-1 leading-relaxed ${isSelected ? 'opacity-95' : 'opacity-85'}`}>
                      <MathRichText text={block.desc} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeBlock && (
            <div className="pt-3 border-t border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
              Highlighted lines correspond to{' '}
              <strong className="text-[var(--text-primary)]">
                <MathRichText text={activeBlock.title} />
              </strong>
              .
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl overflow-hidden border border-slate-800 bg-[#0B1120] text-slate-100 flex flex-col">
          <div className="px-4 py-2.5 bg-slate-950/80 border-b border-white/10 flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-slate-300">
              {concept.id}_from_scratch.py · NumPy
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <div className="p-3 overflow-x-auto font-mono text-xs leading-relaxed flex-1">
            {codeLines.map((line, i) => {
              const lineNum = i + 1;
              const isHighlighted = highlightedLineSet.has(lineNum);
              return (
                <div
                  key={lineNum}
                  className={`flex items-start gap-3 px-2 py-0.5 rounded-sm transition ${
                    isHighlighted ? accent.lineBg : 'opacity-80'
                  }`}
                >
                  <span className="w-6 text-right select-none text-slate-500 shrink-0 tabular-nums">
                    {lineNum}
                  </span>
                  <span className="whitespace-pre text-slate-100">{line || ' '}</span>
                </div>
              );
            })}
          </div>
          <div className="px-4 py-2.5 bg-slate-950/70 border-t border-white/10 text-xs text-slate-300">
            <MathRichText text={concept.codeNotes} />
          </div>
        </div>
      </div>
    </div>
  );
}
