'use client';

import React, { useMemo } from 'react';
import katex from 'katex';

export const KATEX_MACROS: Record<string, string> = {
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\E': '\\mathbb{E}',
  '\\Var': '\\operatorname{Var}',
  '\\Cov': '\\operatorname{Cov}',
  '\\argmin': '\\operatorname*{arg\\,min}',
  '\\argmax': '\\operatorname*{arg\\,max}',
  '\\softmax': '\\operatorname{softmax}',
};

export function renderSafeKaTeX(
  rawLatex: string,
  displayMode: boolean
): { html: string; ok: boolean } {
  const cleaned = rawLatex.trim();
  if (!cleaned) return { html: '', ok: true };

  const attempt = (expr: string) =>
    katex.renderToString(expr, {
      displayMode,
      throwOnError: true,
      strict: 'ignore',
      trust: false,
      maxSize: 10,
      maxExpand: 100,
      macros: KATEX_MACROS,
    });

  try {
    return { html: attempt(cleaned), ok: true };
  } catch {
    // Lightweight brace-balance repair for minor LLM truncation
    let opens = 0;
    for (const ch of cleaned) {
      if (ch === '{') opens++;
      else if (ch === '}') opens--;
    }
    if (opens > 0 && opens <= 4) {
      try {
        return { html: attempt(cleaned + '}'.repeat(opens)), ok: true };
      } catch {
        // Fall through to clean fallback
      }
    }
    return { html: '', ok: false };
  }
}

type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'math'; value: string; display: boolean };

function tokenizeMathAndCode(input: string): Segment[] {
  const segments: Segment[] = [];
  let i = 0;
  let textBuf = '';

  const flushText = () => {
    if (textBuf) {
      segments.push({ kind: 'text', value: textBuf });
      textBuf = '';
    }
  };

  while (i < input.length) {
    // 1. Protect inline code spans `...`
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1) {
        flushText();
        segments.push({ kind: 'code', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // 2. Display math $$...$$
    if (input[i] === '$' && input[i + 1] === '$') {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1) {
        flushText();
        segments.push({ kind: 'math', value: input.slice(i + 2, end), display: true });
        i = end + 2;
        continue;
      }
      // Unclosed streaming display delimiter -> render as safe code chip
      flushText();
      segments.push({ kind: 'code', value: input.slice(i) });
      break;
    }

    // 3. Display math \[...\]
    if (input[i] === '\\' && input[i + 1] === '[') {
      const end = input.indexOf('\\]', i + 2);
      if (end !== -1) {
        flushText();
        segments.push({ kind: 'math', value: input.slice(i + 2, end), display: true });
        i = end + 2;
        continue;
      }
    }

    // 4. Inline math \(...\)
    if (input[i] === '\\' && input[i + 1] === '(') {
      const end = input.indexOf('\\)', i + 2);
      if (end !== -1) {
        flushText();
        segments.push({ kind: 'math', value: input.slice(i + 2, end), display: false });
        i = end + 2;
        continue;
      }
    }

    // 5. Inline math $...$ (guard against escaped \$ and currency like "$5 ")
    if (input[i] === '$' && input[i - 1] !== '\\') {
      const nextCh = input[i + 1];
      if (nextCh && nextCh !== ' ' && nextCh !== '\n' && nextCh !== '$') {
        let end = i + 1;
        while (end < input.length) {
          if (input[end] === '$' && input[end - 1] !== '\\') break;
          if (input[end] === '\n') {
            end = -1;
            break;
          }
          end++;
        }
        if (end > i + 1 && end < input.length && input[end - 1] !== ' ') {
          const candidate = input.slice(i + 1, end);
          // Skip bare currency numbers like "$50" with no math operators/symbols
          const looksCurrency = /^\d[\d,.]*$/.test(candidate.trim());
          if (!looksCurrency) {
            flushText();
            segments.push({ kind: 'math', value: candidate, display: false });
            i = end + 1;
            continue;
          }
        }
      }
    }

    textBuf += input[i];
    i++;
  }

  flushText();
  return segments;
}

function renderBoldInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

interface MathRichTextProps {
  text: string;
  className?: string;
}

export function MathRichText({ text, className = '' }: MathRichTextProps) {
  const rendered = useMemo(() => {
    const segments = tokenizeMathAndCode(text);
    return segments.map((seg, idx) => {
      if (seg.kind === 'code') {
        return (
          <code
            key={`c-${idx}`}
            className="px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-mono text-[0.88em] text-[var(--text-primary)]"
          >
            {seg.value}
          </code>
        );
      }
      if (seg.kind === 'math') {
        const res = renderSafeKaTeX(seg.value, seg.display);
        if (!res.ok) {
          return (
            <code
              key={`mf-${idx}`}
              className="px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-mono text-[0.86em] text-[var(--text-primary)]"
            >
              {seg.value}
            </code>
          );
        }
        if (seg.display) {
          return (
            <span
              key={`md-${idx}`}
              className="block my-2 max-w-full overflow-x-auto py-0.5"
              dangerouslySetInnerHTML={{ __html: res.html }}
            />
          );
        }
        return (
          <span
            key={`mi-${idx}`}
            className="inline-block align-baseline"
            dangerouslySetInnerHTML={{ __html: res.html }}
          />
        );
      }
      return <React.Fragment key={`tx-${idx}`}>{renderBoldInline(seg.value, `tx-${idx}`)}</React.Fragment>;
    });
  }, [text]);

  return <span className={className}>{rendered}</span>;
}
