import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { BUILTIN_SOURCES, type SourceConfig } from './source';

export type Theme = 'light' | 'sepia' | 'dark';
export type FontFamily = 'sans' | 'serif' | 'kai' | 'fang';
export type TabKey = 'search' | 'history' | 'shelf';

export interface ReadingHistoryItem {
  bookUrl: string;
  bookTitle: string;
  author: string;
  chapterUrl: string;
  chapterTitle: string;
  cover?: string;
  timestamp: number;
  sourceId?: string;
}

export interface ShelfItem {
  bookUrl: string;
  bookTitle: string;
  author: string;
  latestChapter?: string;
  cover?: string;
  group: string;
  addedAt: number;
  totalChapters?: number;
  currentChapterUrl?: string;
  currentChapterTitle?: string;
  currentChapterIndex?: number;
  sourceId?: string;
}

export type BlockRule = {
  text: string;
  mode: 'keyword' | 'phrase';
};

export interface ReaderSettings {
  theme: Theme;
  fontSize: number;
  fontFamily: FontFamily;
  lineHeight: number;
  blockRules: BlockRule[];
}

interface AppState {
  settings: ReaderSettings;
  history: ReadingHistoryItem[];
  searchHistory: string[];
  shelf: ShelfItem[];
  shelfGroups: string[];
  lastActiveTab: TabKey;
  setTheme: (theme: Theme) => void;
  setFontSize: (size: number) => void;
  setFontFamily: (family: FontFamily) => void;
  setLineHeight: (height: number) => void;
  addBlockRule: (rule: BlockRule) => void;
  removeBlockRule: (text: string) => void;
  setBlockRules: (rules: BlockRule[]) => void;
  addToHistory: (item: ReadingHistoryItem) => void;
  removeFromHistory: (bookUrl: string) => void;
  clearHistory: () => void;
  addSearchHistory: (query: string) => void;
  removeSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  addToShelf: (item: Omit<ShelfItem, 'addedAt' | 'group'>) => void;
  removeFromShelf: (bookUrl: string) => void;
  updateShelfGroup: (bookUrl: string, group: string) => void;
  updateShelfProgress: (bookUrl: string, progress: Partial<Pick<ShelfItem, 'totalChapters' | 'currentChapterUrl' | 'currentChapterTitle' | 'currentChapterIndex' | 'author' | 'latestChapter'>>) => void;
  updateHistoryAuthor: (bookUrl: string, author: string) => void;
  createGroup: (name: string) => void;
  deleteGroup: (name: string) => void;
  batchRemoveFromShelf: (bookUrls: string[]) => void;
  batchUpdateGroup: (bookUrls: string[], group: string) => void;
  setLastActiveTab: (tab: TabKey) => void;
  readingPositions: Record<string, number>;
  setReadingPosition: (chapterUrl: string, scrollY: number) => void;
  readingStats: Record<string, { minutes: number; words: number }>;
  dailyCountedChapters: Record<string, string[]>;
  addReadingTime: (dateKey: string, minutes: number) => void;
  addReadingWords: (dateKey: string, chapterUrl: string, words: number) => void;
  activeSourceId: string;
  customSources: SourceConfig[];
  setActiveSource: (id: string) => void;
  addCustomSource: (source: SourceConfig) => void;
  removeCustomSource: (id: string) => void;
  updateCustomSource: (id: string, source: Partial<SourceConfig>) => void;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'light',
  fontSize: 18,
  fontFamily: 'serif',
  lineHeight: 1.8,
  blockRules: [],
};

const DEFAULT_GROUPS = ['默认'];

// IndexedDB storage engine for Zustand persist (bypasses 5MB localStorage limit)
const idbStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (typeof window === 'undefined') return null;
    const value = await get(name);
    return value ?? null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (typeof window === 'undefined') return;
    await set(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    if (typeof window === 'undefined') return;
    await del(name);
  },
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      history: [],
      shelf: [],
      shelfGroups: DEFAULT_GROUPS,
      searchHistory: [],
      lastActiveTab: 'search',
      readingPositions: {},
      readingStats: {},
      dailyCountedChapters: {},
      activeSourceId: BUILTIN_SOURCES[0].id,
      customSources: [],

      setReadingPosition: (chapterUrl, scrollY) =>
        set((state) => {
          const positions = { ...state.readingPositions, [chapterUrl]: scrollY };
          const keys = Object.keys(positions);
          if (keys.length > 200) {
            const toDelete = keys.slice(0, keys.length - 200);
            for (const k of toDelete) delete positions[k];
          }
          return { readingPositions: positions };
        }),
      addReadingTime: (dateKey, minutes) =>
        set((state) => {
          const prev = state.readingStats[dateKey] || { minutes: 0, words: 0 };
          const nextStats = {
            ...state.readingStats,
            [dateKey]: { ...prev, minutes: prev.minutes + minutes },
          };
          const keys = Object.keys(nextStats);
          if (keys.length > 365) {
            keys.sort();
            const toDelete = keys.slice(0, keys.length - 365);
            for (const k of toDelete) delete nextStats[k];
          }
          return { readingStats: nextStats };
        }),
      addReadingWords: (dateKey, chapterUrl, words) =>
        set((state) => {
          const counted = state.dailyCountedChapters[dateKey] || [];
          if (counted.includes(chapterUrl)) return state;

          const prev = state.readingStats[dateKey] || { minutes: 0, words: 0 };
          const nextStats = {
            ...state.readingStats,
            [dateKey]: { ...prev, words: prev.words + words },
          };

          const nextCounted = {
            ...state.dailyCountedChapters,
            [dateKey]: [...counted, chapterUrl],
          };

          // Keep only last 30 days of counted chapters to prevent unbounded growth
          const countedKeys = Object.keys(nextCounted);
          if (countedKeys.length > 30) {
            countedKeys.sort();
            const toDelete = countedKeys.slice(0, countedKeys.length - 30);
            for (const k of toDelete) delete nextCounted[k];
          }

          // Also limit readingStats to last 365 days
          const statsKeys = Object.keys(nextStats);
          if (statsKeys.length > 365) {
            statsKeys.sort();
            const toDelete = statsKeys.slice(0, statsKeys.length - 365);
            for (const k of toDelete) delete nextStats[k];
          }

          return { readingStats: nextStats, dailyCountedChapters: nextCounted };
        }),
      setActiveSource: (id) => set({ activeSourceId: id }),
      addCustomSource: (source) =>
        set((state) => {
          if (state.customSources.some((s) => s.id === source.id)) return state;
          return { customSources: [...state.customSources, source] };
        }),
      removeCustomSource: (id) =>
        set((state) => ({
          customSources: state.customSources.filter((s) => s.id !== id),
        })),
      updateCustomSource: (id, patch) =>
        set((state) => ({
          customSources: state.customSources.map((s) =>
            s.id === id ? { ...s, ...patch } : s
          ),
        })),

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
      addBlockRule: (rule) =>
        set((state) => {
          const trimmed = rule.text.trim();
          if (!trimmed || state.settings.blockRules.some((r) => r.text === trimmed)) return state;
          return {
            settings: {
              ...state.settings,
              blockRules: [...state.settings.blockRules, { ...rule, text: trimmed }],
            },
          };
        }),
      removeBlockRule: (text) =>
        set((state) => ({
          settings: {
            ...state.settings,
            blockRules: state.settings.blockRules.filter((r) => r.text !== text),
          },
        })),
      setBlockRules: (blockRules) =>
        set((state) => ({
          settings: { ...state.settings, blockRules },
        })),

      addToHistory: (item) =>
        set((state) => {
          const filtered = state.history.filter((h) => h.bookUrl !== item.bookUrl);
          const enriched = { ...item, sourceId: item.sourceId || state.activeSourceId };
          return { history: [enriched, ...filtered].slice(0, 50) };
        }),
      removeFromHistory: (bookUrl) =>
        set((state) => ({
          history: state.history.filter((h) => h.bookUrl !== bookUrl),
        })),
      clearHistory: () => set({ history: [] }),

      addSearchHistory: (query: string) =>
        set((state) => {
          const trimmed = query.trim();
          if (!trimmed) return state;
          const filtered = state.searchHistory.filter((h) => h !== trimmed);
          return { searchHistory: [trimmed, ...filtered].slice(0, 20) };
        }),
      removeSearchHistory: (query: string) =>
        set((state) => ({
          searchHistory: state.searchHistory.filter((h) => h !== query),
        })),
      clearSearchHistory: () => set({ searchHistory: [] }),

      addToShelf: (item) =>
        set((state) => {
          if (state.shelf.some((s) => s.bookUrl === item.bookUrl)) return state;
          return {
            shelf: [
              { ...item, group: '默认', addedAt: Date.now(), sourceId: item.sourceId || state.activeSourceId },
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
      updateShelfProgress: (bookUrl, progress) =>
        set((state) => ({
          shelf: state.shelf.map((s) =>
            s.bookUrl === bookUrl ? { ...s, ...progress } : s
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
      setLastActiveTab: (lastActiveTab) => set({ lastActiveTab }),
      updateHistoryAuthor: (bookUrl, author) =>
        set((state) => ({
          history: state.history.map((h) =>
            h.bookUrl === bookUrl ? { ...h, author } : h
          ),
        })),
    }),
    {
      name: 'minimal-reader-storage',
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({
        settings: state.settings,
        history: state.history,
        shelf: state.shelf,
        shelfGroups: state.shelfGroups,
        searchHistory: state.searchHistory,
        lastActiveTab: state.lastActiveTab,
        readingPositions: state.readingPositions,
        readingStats: state.readingStats,
        dailyCountedChapters: state.dailyCountedChapters,
        activeSourceId: state.activeSourceId,
        customSources: state.customSources,
      }),
      version: 8,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Record<string, unknown>;
        const merged: Record<string, unknown> = { ...state };
        const persistedSettings = (state.settings ?? {}) as Record<string, unknown>;

        if (version < 4) {
          const oldWords = (persistedSettings.blockedWords ?? []) as string[];
          if (oldWords.length > 0 || 'blockedWords' in persistedSettings) {
            merged.settings = {
              ...DEFAULT_SETTINGS,
              ...persistedSettings,
              blockRules: oldWords.map((w: string) => ({ text: w, mode: 'keyword' as const })),
            };
            delete (merged.settings as Record<string, unknown>).blockedWords;
          } else {
            merged.settings = { ...DEFAULT_SETTINGS, ...persistedSettings };
          }
        } else {
          merged.settings = { ...DEFAULT_SETTINGS, ...persistedSettings };
        }

        if (version < 2) {
          merged.shelfGroups = DEFAULT_GROUPS;
        }

        if (!merged.readingPositions) merged.readingPositions = {};
        if (!merged.readingStats) merged.readingStats = {};

        // v6: source management
        if (!merged.activeSourceId) merged.activeSourceId = BUILTIN_SOURCES[0].id;
        if (!merged.customSources) merged.customSources = [];

        // v7: daily counted chapters for deduplication
        if (!merged.dailyCountedChapters) merged.dailyCountedChapters = {};

        // v8: bind sourceId to shelf/history for multi-source support
        const defaultSourceId = BUILTIN_SOURCES[0].id;
        if (Array.isArray(merged.shelf)) {
          merged.shelf = (merged.shelf as ShelfItem[]).map((s) => ({
            ...s,
            sourceId: s.sourceId || defaultSourceId,
          }));
        }
        if (Array.isArray(merged.history)) {
          merged.history = (merged.history as ReadingHistoryItem[]).map((h) => ({
            ...h,
            sourceId: h.sourceId || defaultSourceId,
          }));
        }

        return merged;
      },
    }
  )
);
