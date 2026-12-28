'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import type { Concept } from '@/lib/types';
import { getCodeLinesForBlock, getSymbolsForConcept } from '@/data/concepts';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';
import { VariableInspectorStrip } from '@/components/VariableInspectorStrip';

interface EquationCodeXRayProps {
  concept: Concept;
  hideFormalMathDefault?: boolean;
}

const ACCENTS = [
  {
    pill: 'bg-[var(--surface-subtle)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--terra-border)]',
    pillActive: 'bg-[var(--terra-soft)] text-[var(--text-primary)] border-[var(--terra)]',
    lineBg: 'bg-[#9E4E2E]/25 border-l-2 border-[#D68A66]',
    badge: 'text-[var(--terra)]',
  },
  {
    pill: 'bg-[var(--surface-subtle)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--accent-border)]',
    pillActive: 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--accent)]',
    lineBg: 'bg-[#235D88]/28 border-l-2 border-[#6CA9D9]',
    badge: 'text-[var(--accent)]',
  },
  {
    pill: 'bg-[var(--surface-subtle)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--sage-border)]',
    pillActive: 'bg-[var(--sage-soft)] text-[var(--text-primary)] border-[var(--sage)]',
    lineBg: 'bg-[#2C735B]/25 border-l-2 border-[#67B89B]',
    badge: 'text-[var(--sage)]',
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
  const symbols = useMemo(() => getSymbolsForConcept(concept), [concept]);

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
        <div className="rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] border-l-[3px] border-l-[var(--accent)] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--accent)]">
              Behind the ML Library Call
            </span>
            <code className="px-2 py-1 rounded bg-[var(--code-bg)] text-[var(--code-ink)] font-mono text-xs border border-[var(--border-hairline)]">
              {shortcut.call}
            </code>
          </div>
          <p className="text-xs text-[var(--text-primary)] leading-relaxed">
            <strong className="font-medium">What it hides:</strong>{' '}
            <MathRichText text={shortcut.hides} />
          </p>
          {shortcut.underTheHood && (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              <strong className="font-medium text-[var(--text-primary)]">Under the hood:</strong>{' '}
              <MathRichText text={shortcut.underTheHood} />
            </p>
          )}
        </div>
      )}

      {/* Interactive Semantic Step-to-Code X-Ray */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Math building blocks
              </span>
              <button
                type="button"
                onClick={() => setShowFormal((s) => !s)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                {showFormal ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} />
                )}
                <span>{showFormal ? 'Hide equation' : 'Show equation'}</span>
              </button>
            </div>

            {showFormal ? (
              <div className="space-y-2.5">
                <div className="rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] p-3 text-xs">
                  <KaTeXFormula latex={concept.mlLatex} displayMode={true} />
                </div>
                <VariableInspectorStrip symbols={symbols} compact />
              </div>
            ) : (
              <div className="rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] p-3 text-xs text-[var(--text-secondary)] leading-relaxed">
                <strong className="font-medium text-[var(--text-primary)]">
                  Plain-English view active.
                </strong>{' '}
                Select any step below to highlight its exact NumPy lines.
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
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors duration-150 ${
                      isSelected ? a.pillActive : a.pill
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-medium">
                      <span>
                        <MathRichText text={block.title} />
                      </span>
                      {mappedLines.length > 0 && (
                        <span className={`font-mono text-[11px] shrink-0 ${a.badge}`}>
                          L{mappedLines[0]}
                          {mappedLines.length > 1 ? `–${mappedLines[mappedLines.length - 1]}` : ''}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 leading-relaxed text-[var(--text-secondary)]">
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
              <strong className="font-medium text-[var(--text-primary)]">
                <MathRichText text={activeBlock.title} />
              </strong>
              .
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-lg overflow-hidden border border-[var(--border-hairline)] bg-[var(--code-bg)] text-[var(--code-ink)] flex flex-col">
          <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-[var(--code-muted)]">
              {concept.id}_from_scratch.py · NumPy
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-xs font-medium text-[var(--code-ink)] transition-colors duration-150 active:scale-95 ${
                copied ? 'pulse-confirm' : ''
              }`}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#67B89B]" strokeWidth={1.75} />
              ) : (
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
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
                  className={`flex items-start gap-3 px-2 py-0.5 rounded-[4px] transition-colors duration-150 ${
                    isHighlighted ? accent.lineBg : 'opacity-75'
                  }`}
                >
                  <span className="w-6 text-right select-none text-[var(--code-muted)] shrink-0 tabular-nums">
                    {lineNum}
                  </span>
                  <span className="whitespace-pre text-[var(--code-ink)]">{line || ' '}</span>
                </div>
              );
            })}
          </div>
          <div className="px-4 py-3 border-t border-white/10 text-xs text-[var(--code-muted)]">
            <MathRichText text={concept.codeNotes} />
          </div>
        </div>
      </div>
    </div>
  );
}
