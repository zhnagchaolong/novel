'use client';

import { useEffect } from 'react';
import { useAppStore, type Theme } from '@/lib/store';

const THEME_MAP: Record<Theme, string> = {
  light: 'light',
  sepia: 'sepia',
  dark: 'dark',
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useAppStore((state) => state.settings.theme);

  useEffect(() => {
    const root = document.documentElement;
    // Remove all theme classes first
    root.classList.remove('light', 'dark', 'sepia');
    root.classList.add(THEME_MAP[theme]);
    root.setAttribute('data-theme', theme);
  }, [theme]);

  return <>{children}</>;
}
