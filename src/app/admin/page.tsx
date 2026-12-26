import React from 'react';
import type { Metadata } from 'next';
import { AdminConsoleView } from '@/components/AdminConsoleView';

export const metadata: Metadata = {
  title: 'Admin Authoring',
  description: 'Create, review, and publish Math → AI curriculum concepts.',
};

export default function AdminPage() {
  return <AdminConsoleView />;
}
