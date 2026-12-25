'use client';

import { useMemo } from 'react';
import { usePortal } from '@/components/PortalProvider';

export interface VizPalette {
  isDark: boolean;
  canvasBg: string;
  threeBg: string;
  grid: string;
  gridMajor: string;
  axis: string;
  text: string;
  textMuted: string;
  primary: string;
  secondary: string;
  accent: string;
  danger: string;
  neutralFill: string;
}

export function useVizTheme(): VizPalette {
  const { resolvedTheme } = usePortal();

  return useMemo<VizPalette>(() => {
    if (resolvedTheme === 'dark') {
      return {
        isDark: true,
        canvasBg: '#0B1526',
        threeBg: '#08101E',
        grid: '#1E293B',
        gridMajor: '#334155',
        axis: '#94A3B8',
        text: '#F1F5F9',
        textMuted: '#94A3B8',
        primary: '#60A5FA',
        secondary: '#34D399',
        accent: '#FBBF24',
        danger: '#F87171',
        neutralFill: '#475569',
      };
    }
    return {
      isDark: false,
      canvasBg: '#FFFFFF',
      threeBg: '#0F172A',
      grid: '#E2E8F0',
      gridMajor: '#CBD5E1',
      axis: '#64748B',
      text: '#0F172A',
      textMuted: '#475569',
      primary: '#2563EB',
      secondary: '#059669',
      accent: '#D97706',
      danger: '#DC2626',
      neutralFill: '#94A3B8',
    };
  }, [resolvedTheme]);
}
