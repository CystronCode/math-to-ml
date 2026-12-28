import React, { Suspense } from 'react';
import { getConceptByIdOrSlug } from '@/lib/curriculumServer';
import { TopicWorkspaceClient } from '@/components/TopicWorkspaceClient';

export default async function DynamicTopicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const existing = await getConceptByIdOrSlug(slug);

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="h-[520px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 skeleton-shimmer"
        />
      }
    >
      <TopicWorkspaceClient slug={slug} initialConcept={existing} />
    </Suspense>
  );
}
