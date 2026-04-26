'use client';

import { useEffect } from 'react';
import { useAppStore, type Theme } from '@/lib/store';

const THEME_MAP: Record<Theme, string> = {
  light: 'light',
  sepia: 'sepia',
  dark: 'dark',
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;

    // Apply initial theme on mount (read from store snapshot, no re-render)
    const theme = useAppStore.getState().settings.theme;
    root.classList.remove('light', 'dark', 'sepia');
    root.classList.add(THEME_MAP[theme]);
    root.setAttribute('data-theme', theme);

    // Subscribe to theme changes imperatively so this component never re-renders
    const unsubscribe = useAppStore.subscribe((state, prevState) => {
      if (state.settings.theme !== prevState.settings.theme) {
        const newTheme = THEME_MAP[state.settings.theme];
        // Directly set the theme class, avoiding multiple DOM operations
        root.className = root.className.replace(/(light|dark|sepia)/g, newTheme);
        root.setAttribute('data-theme', state.settings.theme);
      }
    });

    return unsubscribe;
  }, []);

  return <>{children}</>;
}
