import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In',
  description:
    'Set your Sem 1–7 study stage and preferred explanation style locally or sign in to sync progress, notes, and tutor memory across devices.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
