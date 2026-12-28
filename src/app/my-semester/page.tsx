import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { MySemesterView } from '@/components/MySemesterView';

export const metadata: Metadata = {
  title: 'My Progress',
  description:
    'Track your Sem 1–7 Math-to-ML mastery, clear flagged math roots, and revisit study notes and outside-syllabus Bridge Cards.',
};

export default function MySemesterPage() {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="h-[420px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6"
        />
      }
    >
      <MySemesterView />
    </Suspense>
  );
}
