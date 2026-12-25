import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CONCEPT_MAP } from '@/data/concepts';
import { BridgeWorkspace } from '@/components/BridgeWorkspace';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const concept = CONCEPT_MAP[id];
  if (!concept) {
    return { title: 'Concept Not Found' };
  }
  return {
    title: `${concept.title} — ${concept.track}`,
    description: `${concept.summary} Explore interactive 2D/3D simulations, KaTeX derivations, NumPy code breakdowns, and a style-aware AI tutor.`,
  };
}

export default async function ConceptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const concept = CONCEPT_MAP[id];
  if (!concept) {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="h-[520px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 animate-pulse"
        />
      }
    >
      <BridgeWorkspace key={concept.id} concept={concept} />
    </Suspense>
  );
}
