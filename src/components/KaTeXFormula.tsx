'use client';

import React, { useMemo } from 'react';
import { renderSafeKaTeX } from '@/components/MathRichText';

interface KaTeXFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function KaTeXFormula({
  latex,
  displayMode = true,
  className = '',
}: KaTeXFormulaProps) {
  const rendered = useMemo(() => renderSafeKaTeX(latex, displayMode), [latex, displayMode]);

  if (!rendered.ok) {
    return (
      <div
        className={`katex-wrap max-w-full overflow-x-auto overflow-y-hidden font-mono text-xs text-[var(--text-primary)] ${className}`}
      >
        {latex}
      </div>
    );
  }

  return (
    <div
      className={`katex-wrap max-w-full overflow-x-auto overflow-y-hidden py-0.5 ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered.html }}
    />
  );
}
