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
        canvasBg: '#161A22',
        threeBg: '#12151C',
        grid: '#242A36',
        gridMajor: '#353D4D',
        axis: '#8C94A6',
        text: '#EEECE7',
        textMuted: '#9EA5B5',
        primary: '#6CA9D9',
        secondary: '#67B89B',
        accent: '#D68A66',
        danger: '#DF7B76',
        neutralFill: '#565F70',
      };
    }
    return {
      isDark: false,
      canvasBg: '#FAF8F4',
      threeBg: '#171B24',
      grid: '#E8E4DC',
      gridMajor: '#D4CFC4',
      axis: '#767C89',
      text: '#1C2029',
      textMuted: '#565C69',
      primary: '#235D88',
      secondary: '#2C735B',
      accent: '#9E4E2E',
      danger: '#A83834',
      neutralFill: '#989EA9',
    };
  }, [resolvedTheme]);
}
