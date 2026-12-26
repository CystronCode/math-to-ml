import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getVerifiedServerUser } from '@/lib/supabase/server';
import type { Concept } from '@/lib/types';

export type ConceptSource = 'seed' | 'admin' | 'ai_generated';
export type ConceptPublishStatus = 'draft' | 'published';

export interface StoredConceptRow {
  id: string;
  source: ConceptSource;
  status: ConceptPublishStatus;
  created_by: string | null;
  sem: number;
  domain: string;
  title: string;
  summary: string;
  payload: Partial<Concept> & Record<string, unknown>;
  updated_at: string;
}

export function slugifyTopic(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function rowToConcept(row: StoredConceptRow): Concept {
  const p = row.payload ?? {};
  return {
    id: row.id,
    sem: Math.min(7, Math.max(1, Number(row.sem) || 1)),
    col: typeof p.col === 'number' ? p.col : Math.min(6, Math.max(0, (Number(row.sem) || 1) - 1)),
    track: typeof p.track === 'string' && p.track ? p.track : `Sem ${row.sem} · ${row.domain}`,
    domain: (row.domain as Concept['domain']) || 'ML & Deep Learning',
    category: p.category === 'Core Math' ? 'Core Math' : 'AI & ML',
    title: row.title,
    summary: row.summary,
    whereUsed: typeof p.whereUsed === 'string' ? p.whereUsed : row.summary,
    whyUsed: typeof p.whyUsed === 'string' ? p.whyUsed : undefined,
    prereqs: Array.isArray(p.prereqs) ? p.prereqs.filter((x): x is string => typeof x === 'string') : [],
    vizType: (p.vizType as Concept['vizType']) || 'gd',
    coreConcepts: Array.isArray(p.coreConcepts) && p.coreConcepts.length > 0
      ? p.coreConcepts
      : [
          { title: 'Core Idea', desc: row.summary },
          { title: 'Key Constraint', desc: 'Check tensor shapes and domain bounds before applying.' },
        ],
    mathLatex: typeof p.mathLatex === 'string' && p.mathLatex ? p.mathLatex : 'f(x) = y',
    mlLatex: typeof p.mlLatex === 'string' && p.mlLatex ? p.mlLatex : '\\hat{y} = f_\\theta(x)',
    symbols: Array.isArray(p.symbols) ? p.symbols : undefined,
    explanations:
      p.explanations && typeof p.explanations === 'object'
        ? {
            intuition: String((p.explanations as Record<string, unknown>).intuition ?? row.summary),
            balanced: String((p.explanations as Record<string, unknown>).balanced ?? row.summary),
            exam: String((p.explanations as Record<string, unknown>).exam ?? row.summary),
          }
        : { intuition: row.summary, balanced: row.summary, exam: row.summary },
    code: typeof p.code === 'string' && p.code ? p.code : 'import numpy as np\n# Example implementation',
    codeNotes: typeof p.codeNotes === 'string' ? p.codeNotes : 'Vectorized NumPy implementation.',
    resources: Array.isArray(p.resources) ? p.resources : [],
    quiz: Array.isArray(p.quiz) ? p.quiz : undefined,
  };
}

export async function getConceptByIdOrSlug(id: string): Promise<Concept | null> {
  if (CONCEPT_MAP[id]) return CONCEPT_MAP[id];

  try {
    const { supabase } = await getVerifiedServerUser();
    if (!supabase) return null;

    const { data, error } = await supabase
      .from('concepts')
      .select('id, source, status, created_by, sem, domain, title, summary, payload, updated_at')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    return rowToConcept(data as StoredConceptRow);
  } catch {
    return null;
  }
}

export async function listPublishedConcepts(): Promise<Concept[]> {
  try {
    const { supabase } = await getVerifiedServerUser();
    if (!supabase) return CONCEPTS;

    const { data, error } = await supabase
      .from('concepts')
      .select('id, source, status, created_by, sem, domain, title, summary, payload, updated_at')
      .eq('status', 'published')
      .order('sem', { ascending: true });

    if (error || !data || data.length === 0) return CONCEPTS;
    return (data as StoredConceptRow[]).map(rowToConcept);
  } catch {
    return CONCEPTS;
  }
}
