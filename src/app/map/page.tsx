import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { ConceptMapView } from '@/components/ConceptMapView';

export const metadata: Metadata = {
  title: 'Sem 1–7 Learning Map & Pathway',
  description:
    'Interactive Sem 1–7 Math-to-ML prerequisite map with 28 concepts, guided pathways, and outside-syllabus Bridge Cards.',
};

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="h-[540px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 animate-pulse"
        />
      }
    >
      <ConceptMapView />
    </Suspense>
  );
}
