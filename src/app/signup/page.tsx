import React from 'react';
import type { Metadata } from 'next';
import { AuthSplitScreen } from '@/components/AuthSplitScreen';

export const metadata: Metadata = {
  title: 'Create Account',
  description:
    'Create a free Math → AI account to sync Sem 1–7 concept progress, weak math roots, notes, and AI tutor style memory.',
};

export default function SignupPage() {
  return <AuthSplitScreen initialMode="signup" />;
}
