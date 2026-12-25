import React from 'react';
import type { Metadata } from 'next';
import { MySemesterView } from '@/components/MySemesterView';

export const metadata: Metadata = {
  title: 'My Progress',
  description:
    'Track your Sem 1–7 Math-to-ML mastery, clear flagged math roots, and revisit study notes and outside-syllabus Bridge Cards.',
};

export default function MySemesterPage() {
  return <MySemesterView />;
}
