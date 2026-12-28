'use client';

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { isSafeHttpsUrl } from '@/data/concepts';
import type { ConceptResource } from '@/lib/types';

interface SectionResourcesStripProps {
  title: string;
  subtitle?: string;
  resources: ConceptResource[];
  onOpenAll?: () => void;
}

/**
 * Compact, uncluttered contextual resource strip embedded inside Tab 1 (Visual/Intuition)
 * and Tab 2 (Code & Docs) so learners immediately reach relevant links without hunting across tabs.
 */
export function SectionResourcesStrip({
  title,
  subtitle,
  resources,
  onOpenAll,
}: SectionResourcesStripProps) {
  if (resources.length === 0) return null;

  return (
    <div className="rounded-xl glass-panel p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[var(--text-primary)]">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-[var(--text-faint)] truncate">{subtitle}</div>
          )}
        </div>
        {onOpenAll && (
          <button
            type="button"
            onClick={onOpenAll}
            className="text-[11px] font-medium text-[var(--accent)] hover:underline shrink-0"
          >
            All sources →
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {resources.slice(0, 4).map((res) => (
          <a
            key={res.url + res.ref}
            href={isSafeHttpsUrl(res.url) ? res.url : '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 hover:border-[var(--accent-border)] transition-colors flex flex-col justify-between gap-1.5 group"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[var(--accent)] truncate">
                  <span>{res.type}</span>
                  {res.conceptRootId && (
                    <span className="px-1 py-0.5 rounded bg-[var(--terra-soft)] text-[var(--terra)] text-[9px]">
                      Refresher
                    </span>
                  )}
                </span>
                <ExternalLink
                  className="w-3 h-3 text-[var(--text-faint)] group-hover:text-[var(--accent)] shrink-0"
                  strokeWidth={1.75}
                />
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)] line-clamp-1">
                {res.source}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] line-clamp-2 leading-snug">
                {res.ref}
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
