import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'sepia' | 'dark';
export type FontFamily = 'sans' | 'serif';

export interface ReadingHistoryItem {
  bookUrl: string;
  bookTitle: string;
  author: string;
  chapterUrl: string;
  chapterTitle: string;
  cover?: string;
  timestamp: number;
}

export interface ReaderSettings {
  theme: Theme;
  fontSize: number;
  fontFamily: FontFamily;
  lineHeight: number;
}

interface AppState {
  settings: ReaderSettings;
  history: ReadingHistoryItem[];
  setTheme: (theme: Theme) => void;
  setFontSize: (size: number) => void;
  setFontFamily: (family: FontFamily) => void;
  setLineHeight: (height: number) => void;
  addToHistory: (item: ReadingHistoryItem) => void;
  removeFromHistory: (bookUrl: string) => void;
  clearHistory: () => void;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'light',
  fontSize: 18,
  fontFamily: 'serif',
  lineHeight: 1.8,
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      history: [],
      setTheme: (theme) =>
        set((state) => ({
          settings: { ...state.settings, theme },
        })),
      setFontSize: (fontSize) =>
        set((state) => ({
          settings: { ...state.settings, fontSize },
        })),
      setFontFamily: (fontFamily) =>
        set((state) => ({
          settings: { ...state.settings, fontFamily },
        })),
      setLineHeight: (lineHeight) =>
        set((state) => ({
          settings: { ...state.settings, lineHeight },
        })),
      addToHistory: (item) =>
        set((state) => {
          const filtered = state.history.filter((h) => h.bookUrl !== item.bookUrl);
          return {
            history: [item, ...filtered].slice(0, 50),
          };
        }),
      removeFromHistory: (bookUrl) =>
        set((state) => ({
          history: state.history.filter((h) => h.bookUrl !== bookUrl),
        })),
      clearHistory: () => set({ history: [] }),
    }),
    {
      name: 'minimal-reader-storage',
      partialize: (state) => ({
        settings: state.settings,
        history: state.history,
      }),
    }
  )
);
