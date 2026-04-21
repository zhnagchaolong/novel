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

export interface ShelfItem {
  bookUrl: string;
  bookTitle: string;
  author: string;
  latestChapter?: string;
  cover?: string;
  group: string;
  addedAt: number;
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
  shelf: ShelfItem[];
  shelfGroups: string[];
  setTheme: (theme: Theme) => void;
  setFontSize: (size: number) => void;
  setFontFamily: (family: FontFamily) => void;
  setLineHeight: (height: number) => void;
  addToHistory: (item: ReadingHistoryItem) => void;
  removeFromHistory: (bookUrl: string) => void;
  clearHistory: () => void;
  addToShelf: (item: Omit<ShelfItem, 'addedAt' | 'group'>) => void;
  removeFromShelf: (bookUrl: string) => void;
  updateShelfGroup: (bookUrl: string, group: string) => void;
  createGroup: (name: string) => void;
  deleteGroup: (name: string) => void;
  batchRemoveFromShelf: (bookUrls: string[]) => void;
  batchUpdateGroup: (bookUrls: string[], group: string) => void;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'light',
  fontSize: 18,
  fontFamily: 'serif',
  lineHeight: 1.8,
};

const DEFAULT_GROUPS = ['默认'];

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      history: [],
      shelf: [],
      shelfGroups: DEFAULT_GROUPS,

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
          return { history: [item, ...filtered].slice(0, 50) };
        }),
      removeFromHistory: (bookUrl) =>
        set((state) => ({
          history: state.history.filter((h) => h.bookUrl !== bookUrl),
        })),
      clearHistory: () => set({ history: [] }),

      addToShelf: (item) =>
        set((state) => {
          if (state.shelf.some((s) => s.bookUrl === item.bookUrl)) return state;
          return {
            shelf: [
              { ...item, group: '默认', addedAt: Date.now() },
              ...state.shelf,
            ].slice(0, 200),
          };
        }),
      removeFromShelf: (bookUrl) =>
        set((state) => ({
          shelf: state.shelf.filter((s) => s.bookUrl !== bookUrl),
        })),
      updateShelfGroup: (bookUrl, group) =>
        set((state) => ({
          shelf: state.shelf.map((s) =>
            s.bookUrl === bookUrl ? { ...s, group } : s
          ),
        })),
      createGroup: (name) =>
        set((state) => {
          if (state.shelfGroups.includes(name)) return state;
          return { shelfGroups: [...state.shelfGroups, name] };
        }),
      deleteGroup: (name) =>
        set((state) => {
          if (name === '默认') return state; // protect default group
          return {
            shelfGroups: state.shelfGroups.filter((g) => g !== name),
            shelf: state.shelf.map((s) =>
              s.group === name ? { ...s, group: '默认' } : s
            ),
          };
        }),
      batchRemoveFromShelf: (bookUrls) =>
        set((state) => ({
          shelf: state.shelf.filter((s) => !bookUrls.includes(s.bookUrl)),
        })),
      batchUpdateGroup: (bookUrls, group) =>
        set((state) => ({
          shelf: state.shelf.map((s) =>
            bookUrls.includes(s.bookUrl) ? { ...s, group } : s
          ),
        })),
    }),
    {
      name: 'minimal-reader-storage',
      partialize: (state) => ({
        settings: state.settings,
        history: state.history,
        shelf: state.shelf,
        shelfGroups: state.shelfGroups,
      }),
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Record<string, unknown>;
        if (version < 2) {
          // Force reset groups to clean up old default groups
          return {
            ...state,
            shelfGroups: DEFAULT_GROUPS,
          };
        }
        return state;
      },
    }
  )
);
