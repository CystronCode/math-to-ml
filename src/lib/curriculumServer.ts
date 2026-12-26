import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { getVerifiedServerUser } from '@/lib/supabase/server';
import { rowToConcept, type StoredConceptRow } from '@/lib/curriculum';
import type { Concept } from '@/lib/types';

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
