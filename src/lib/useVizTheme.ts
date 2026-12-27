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
        canvasBg: '#0B1120',
        threeBg: '#090E1A',
        grid: '#1E293B',
        gridMajor: '#334155',
        axis: '#94A3B8',
        text: '#F1F5F9',
        textMuted: '#94A3B8',
        primary: '#818CF8',
        secondary: '#2DD4BF',
        accent: '#C084FC',
        danger: '#FB7185',
        neutralFill: '#475569',
      };
    }
    return {
      isDark: false,
      canvasBg: '#F8FAFF',
      threeBg: '#0D1324',
      grid: '#E2E8F0',
      gridMajor: '#CBD5E1',
      axis: '#64748B',
      text: '#0F172A',
      textMuted: '#475569',
      primary: '#4F46E5',
      secondary: '#0D9488',
      accent: '#7C3AED',
      danger: '#E11D48',
      neutralFill: '#94A3B8',
    };
  }, [resolvedTheme]);
}
