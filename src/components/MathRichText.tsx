'use client';

import React, { useMemo } from 'react';
import katex from 'katex';
import {
  repairCorruptedLatexControls,
  repairStrippedLatexCommands,
} from '@/lib/aiGuardrails';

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
  const cleaned = repairStrippedLatexCommands(
    repairCorruptedLatexControls(String(rawLatex ?? ''))
  )
    .trim()
    .replace(/\\begin\{align\*?\}/g, '\\begin{aligned}')
    .replace(/\\end\{align\*?\}/g, '\\end{aligned}');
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
  | { kind: 'codeblock'; lang: string; value: string }
  | { kind: 'math'; value: string; display: boolean };

function tokenizeMathAndCode(rawInput: string): Segment[] {
  const input = String(rawInput ?? '');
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
    // 0. Fenced code blocks ```lang\n...\n```
    if (input[i] === '`' && input[i + 1] === '`' && input[i + 2] === '`') {
      const closeIdx = input.indexOf('```', i + 3);
      if (closeIdx !== -1) {
        flushText();
        const inner = input.slice(i + 3, closeIdx);
        const nl = inner.indexOf('\n');
        const lang = nl >= 0 ? inner.slice(0, nl).trim() : '';
        const codeBody = (nl >= 0 ? inner.slice(nl + 1) : inner).trimEnd();
        segments.push({ kind: 'codeblock', lang, value: codeBody });
        i = closeIdx + 3;
        continue;
      }
    }

    // 1. Protect inline code spans `...`
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1 && end > i + 1) {
        flushText();
        segments.push({ kind: 'code', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // 2. Display math $$...$$
    if (input[i] === '$' && input[i + 1] === '$' && input[i - 1] !== '\\') {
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

    // 4b. Bare LaTeX environments like \begin{aligned}...\end{aligned} without $$...$$
    if (input.startsWith('\\begin{', i)) {
      const envMatch = input
        .slice(i)
        .match(/^\\begin\{(aligned|align\*?|matrix|pmatrix|bmatrix|vmatrix|cases|gather|equation\*?)\}/);
      if (envMatch) {
        const envName = envMatch[1];
        const endToken = `\\end{${envName}}`;
        const endIdx = input.indexOf(endToken, i + envMatch[0].length);
        if (endIdx !== -1) {
          flushText();
          const block = input.slice(i, endIdx + endToken.length);
          segments.push({ kind: 'math', value: block, display: true });
          i = endIdx + endToken.length;
          continue;
        }
      }
    }

    // 5. Inline math $...$ (guard against escaped \$ and currency like "$50 ")
    if (input[i] === '$' && input[i - 1] !== '\\') {
      const nextCh = input[i + 1];
      if (nextCh && nextCh !== '\n' && nextCh !== '$') {
        let end = i + 1;
        while (end < input.length) {
          if (input[end] === '$' && input[end - 1] !== '\\') break;
          if (input[end] === '\n') {
            end = -1;
            break;
          }
          end++;
        }
        if (end > i + 1 && end < input.length) {
          const rawCandidate = input.slice(i + 1, end);
          const candidate = rawCandidate.trim();
          const hasPaddedSpace = rawCandidate !== candidate;
          const looksCurrency = /^\d[\d,.]*$/.test(candidate);
          const looksLikeMath = /[\\^_=+\-*/<>()[\]{}|]/.test(candidate);
          if (candidate.length > 0 && !looksCurrency && (!hasPaddedSpace || looksLikeMath)) {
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

function renderFormattedInline(text: string, keyPrefix: string): React.ReactNode[] {
  // Strip markdown heading hashes at start of lines and fix mismatched "*Title**" -> "**Title**"
  const normalized = text
    .replace(/(^|\n)#{1,4}\s+/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]{2,120})\*\*(?=[\s.,;:!?)]|$)/g, '$1**$2**');
  const parts = normalized.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (
      part.startsWith('*') &&
      part.endsWith('*') &&
      part.length > 2 &&
      !part.startsWith('**') &&
      !part.startsWith('* ')
    ) {
      return (
        <em key={`${keyPrefix}-i-${idx}`} className="italic text-[var(--text-primary)]">
          {part.slice(1, -1)}
        </em>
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
    const safeText = typeof text === 'string' ? text : String(text ?? '');
    // Unwrap **$...$** so bold delimiters do not leak as raw stars around math
    const preCleaned = safeText.replace(/\*\*\$([^$\n]+)\$\*\*/g, '$$$1$$');
    const segments = tokenizeMathAndCode(preCleaned);
    return segments.map((seg, idx) => {
      if (seg.kind === 'codeblock') {
        return (
          <span
            key={`cb-${idx}`}
            className="block my-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--code-bg)] text-[var(--code-ink)] p-3 font-mono text-[11px] leading-relaxed overflow-x-auto whitespace-pre"
          >
            {seg.value}
          </span>
        );
      }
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
              className="block my-2 max-w-full overflow-x-auto overflow-y-hidden no-scrollbar py-0.5"
              dangerouslySetInnerHTML={{ __html: res.html }}
            />
          );
        }
        return (
          <span
            key={`mi-${idx}`}
            className="katex-inline"
            dangerouslySetInnerHTML={{ __html: res.html }}
          />
        );
      }
      return (
        <React.Fragment key={`tx-${idx}`}>
          {renderFormattedInline(seg.value, `tx-${idx}`)}
        </React.Fragment>
      );
    });
  }, [text]);

  return <span className={className}>{rendered}</span>;
}
