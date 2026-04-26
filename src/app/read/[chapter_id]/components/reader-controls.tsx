'use client';

import { useState, memo, useMemo } from 'react';
import {
  List,
  Type,
  Sun,
  Moon,
  Coffee,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Check,
  X,
  Shield,
  BarChart3,
  FileText,
  Play,
  Pause,
  FastForward,
  Rewind,
} from 'lucide-react';
import type { ChapterData, ChapterItem } from '@/types';
import { useAppStore, type Theme, type FontFamily } from '@/lib/store';

const ThemeButtons = memo(function ThemeButtons() {
  const theme = useAppStore((state) => state.settings.theme);
  const setTheme = useAppStore((state) => state.setTheme);
  
  // Memoize the theme buttons to avoid re-rendering when other state changes
  const themeConfig = useMemo(() => [
    { key: 'light' as Theme, icon: Sun, title: '浅色' },
    { key: 'sepia' as Theme, icon: Coffee, title: '护眼' },
    { key: 'dark' as Theme, icon: Moon, title: '深色' },
  ], []);
  
  return (
    <div className="flex items-center gap-1">
      {themeConfig.map(({ key, icon: Icon, title }) => (
        <button
          key={key}
          onClick={(e) => {
            e.stopPropagation();
            setTheme(key);
          }}
          className={`p-1.5 rounded-md transition-colors ${
            theme === key
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-accent'
          }`}
          title={title}
        >
          <Icon className="w-3.5 h-3.5" />
        </button>
      ))}
    </div>
  );
});

interface BookProgress {
  current: number;
  total: number;
  percent: number;
}

interface ReaderControlsProps {
  showControls: boolean;
  bookProgress: BookProgress | null;
  chapter: ChapterData | null;
  tocChapters: ChapterItem[];
  loading: boolean;
  downloadingCount: number;
  autoReading: boolean;
  autoReadingSpeed: number;
  onShowToc: () => void;
  onNavigateChapter: (url: string | null) => void;
  onCacheCurrent: () => void;
  onCacheNext: (count: number) => void;
  onCacheAll: () => void;
  onExportTxt: (range: 'all' | number) => void;
  onToggleAutoReading: () => void;
  onAdjustAutoReadingSpeed: (speed: number) => void;
}

export const ReaderControls = memo(function ReaderControls({
  showControls,
  bookProgress,
  chapter,
  tocChapters,
  loading,
  downloadingCount,
  autoReading,
  autoReadingSpeed,
  onShowToc,
  onNavigateChapter,
  onCacheCurrent,
  onCacheNext,
  onCacheAll,
  onExportTxt,
  onToggleAutoReading,
  onAdjustAutoReadingSpeed,
}: ReaderControlsProps) {
  const [showBlockPanel, setShowBlockPanel] = useState(false);
  const [showStatsPanel, setShowStatsPanel] = useState(false);
  const [blockInput, setBlockInput] = useState('');
  const [blockMode, setBlockMode] = useState<'keyword' | 'phrase'>('keyword');

  const fontSize = useAppStore((state) => state.settings.fontSize);
  const fontFamily = useAppStore((state) => state.settings.fontFamily);
  const lineHeight = useAppStore((state) => state.settings.lineHeight);
  const blockRules = useAppStore((state) => state.settings.blockRules);
  const readingStats = useAppStore((state) => state.readingStats);

  const setFontSize = useAppStore((state) => state.setFontSize);
  const setFontFamily = useAppStore((state) => state.setFontFamily);
  const setLineHeight = useAppStore((state) => state.setLineHeight);
  const addBlockRule = useAppStore((state) => state.addBlockRule);
  const removeBlockRule = useAppStore((state) => state.removeBlockRule);

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayStats = readingStats[todayKey] || { minutes: 0, words: 0 };

  const handleAddBlock = () => {
    const trimmed = blockInput.trim();
    if (!trimmed) return;
    addBlockRule({ text: trimmed, mode: blockMode });
    setBlockInput('');
  };

  return (
    <footer
      className={`fixed bottom-0 left-0 right-0 z-40 bg-background/95 border-t border-border/40 transition-transform duration-300 ease-out safe-area-bottom ${
        showControls ? 'translate-y-0' : 'translate-y-full'
      }`}
    >
      <div className="max-w-[800px] mx-auto px-4 py-3 space-y-3">
        {/* Progress bar */}
        {bookProgress && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="tabular-nums">第 {bookProgress.current} / {bookProgress.total} 章</span>
              <span className="tabular-nums">{Math.round(bookProgress.percent * 100)}%</span>
            </div>
            <div
              className="h-2 bg-border/30 rounded-full overflow-hidden relative cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                if (!bookProgress || tocChapters.length === 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const targetIndex = Math.min(
                  Math.floor(percent * tocChapters.length),
                  tocChapters.length - 1
                );
                onNavigateChapter(tocChapters[targetIndex]?.url ?? null);
              }}
            >
              <div
                className="absolute inset-y-0 left-0 bg-primary/70 rounded-full transition-all duration-300 pointer-events-none"
                style={{ width: `${bookProgress.percent * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Top row: TOC + Chapter nav */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onShowToc();
              }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 rounded-md hover:bg-accent"
            >
              <List className="w-4 h-4" />
              目录
            </button>

            {/* Cache hover menu */}
            <div className="relative group">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                }}
                disabled={downloadingCount > 0}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 rounded-md hover:bg-accent disabled:opacity-50"
              >
                {downloadingCount > 0 ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {downloadingCount > 0 ? `缓存中 ${downloadingCount}` : '缓存'}
              </button>
              <div className="absolute bottom-full left-0 mb-1 w-36 bg-popover border border-border rounded-md shadow-lg py-1 z-50 opacity-0 invisible translate-x-2 group-hover:opacity-100 group-hover:visible group-hover:translate-x-0 transition-all duration-200">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCacheCurrent();
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-accent transition-colors flex items-center gap-2"
                >
                  <Check className="w-3 h-3 text-muted-foreground" />
                  缓存本章
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCacheNext(20);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-accent transition-colors flex items-center gap-2"
                >
                  <Check className="w-3 h-3 text-muted-foreground" />
                  缓存后续 20 章
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCacheAll();
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-accent transition-colors flex items-center gap-2"
                >
                  <Check className="w-3 h-3 text-muted-foreground" />
                  缓存全书
                </button>
              </div>
            </div>

            {/* Export hover menu */}
            <div className="relative group">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                }}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 rounded-md hover:bg-accent"
              >
                <FileText className="w-3.5 h-3.5" />
                导出
              </button>
              <div className="absolute bottom-full left-0 mb-1 w-36 bg-popover border border-border rounded-md shadow-lg py-1 z-50 opacity-0 invisible translate-x-2 group-hover:opacity-100 group-hover:visible group-hover:translate-x-0 transition-all duration-200">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onExportTxt('all');
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-accent transition-colors flex items-center gap-2"
                >
                  <FileText className="w-3 h-3 text-muted-foreground" />
                  导出全部缓存
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onExportTxt(20);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-accent transition-colors flex items-center gap-2"
                >
                  <FileText className="w-3 h-3 text-muted-foreground" />
                  导出后续 20 章
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onExportTxt(50);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-accent transition-colors flex items-center gap-2"
                >
                  <FileText className="w-3 h-3 text-muted-foreground" />
                  导出后续 50 章
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNavigateChapter(chapter?.prevUrl ?? null);
              }}
              disabled={!chapter?.prevUrl || loading}
              className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-border disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              上一章
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNavigateChapter(chapter?.nextUrl ?? null);
              }}
              disabled={!chapter?.nextUrl || loading}
              className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-border disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              下一章
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom row: Font + Theme controls */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Type className="w-3.5 h-3.5 text-muted-foreground" />
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFontSize(Math.max(12, fontSize - 2));
              }}
              className="p-1.5 rounded-md bg-muted hover:bg-border transition-colors"
              aria-label="减小字号"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-xs text-muted-foreground w-6 text-center">{fontSize}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFontSize(Math.min(32, fontSize + 2));
              }}
              className="p-1.5 rounded-md bg-muted hover:bg-border transition-colors"
              aria-label="增大字号"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            {[
              { key: 'serif' as FontFamily, label: '宋' },
              { key: 'sans' as FontFamily, label: '黑' },
              { key: 'kai' as FontFamily, label: '楷' },
              { key: 'fang' as FontFamily, label: '仿' },
            ].map((f) => (
              <button
                key={f.key}
                onClick={(e) => {
                  e.stopPropagation();
                  setFontFamily(f.key);
                }}
                className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
                  fontFamily === f.key
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-border'
                }`}
                title={f.key === 'serif' ? '宋体' : f.key === 'sans' ? '黑体' : f.key === 'kai' ? '楷体' : '仿宋'}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">行高</span>
            {[1.6, 1.8, 2.0].map((h) => (
              <button
                key={h}
                onClick={(e) => {
                  e.stopPropagation();
                  setLineHeight(h);
                }}
                className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
                  lineHeight === h
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-border'
                }`}
              >
                {h}
              </button>
            ))}
          </div>

          <ThemeButtons />

          {/* Auto Reading Controls */}
          <div className="flex items-center gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleAutoReading();
              }}
              className={`p-1.5 rounded-md transition-colors ${
                autoReading
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-accent'
              }`}
              title={autoReading ? '暂停自动阅读' : '开始自动阅读'}
            >
              {autoReading ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onAdjustAutoReadingSpeed(Math.max(0.5, autoReadingSpeed - 0.5));
                }}
                className="p-1 rounded-md bg-muted hover:bg-border transition-colors"
                title="减慢速度"
              >
                <Rewind className="w-3 h-3" />
              </button>
              <span className="text-[10px] text-muted-foreground w-8 text-center">
                {autoReadingSpeed.toFixed(1)}x
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onAdjustAutoReadingSpeed(Math.min(3, autoReadingSpeed + 0.5));
                }}
                className="p-1 rounded-md bg-muted hover:bg-border transition-colors"
                title="加快速度"
              >
                <FastForward className="w-3 h-3" />
              </button>
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowBlockPanel(!showBlockPanel);
            }}
            className={`p-1.5 rounded-md transition-colors ${
              showBlockPanel || (blockRules?.length ?? 0) > 0
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-accent'
            }`}
            title={`屏蔽 (${blockRules?.length ?? 0})`}
          >
            <Shield className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowStatsPanel(!showStatsPanel);
            }}
            className={`p-1.5 rounded-md transition-colors ${
              showStatsPanel ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'
            }`}
            title="阅读统计"
          >
            <BarChart3 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Block words panel */}
        {showBlockPanel && (
          <div className="border-t border-border/40 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Shield className="w-3 h-3" />
                屏蔽管理
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowBlockPanel(false);
                }}
                className="p-1 rounded-md hover:bg-accent text-muted-foreground"
                aria-label="关闭屏蔽面板"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setBlockMode('keyword');
                  }}
                  className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
                    blockMode === 'keyword'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground'
                  }`}
                >
                  关键词
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setBlockMode('phrase');
                  }}
                  className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
                    blockMode === 'phrase'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground'
                  }`}
                >
                  整句
                </button>
              </div>
              <input
                type="text"
                value={blockInput}
                onChange={(e) => setBlockInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddBlock();
                }}
                onClick={(e) => e.stopPropagation()}
                placeholder={blockMode === 'keyword' ? '输入要屏蔽的词' : '输入要屏蔽的整句话'}
                className="flex-1 h-7 text-xs px-2 rounded-md bg-background border border-border/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleAddBlock();
                }}
                disabled={!blockInput.trim()}
                className="text-xs px-2 py-1 rounded-md bg-primary text-primary-foreground disabled:opacity-40 hover:opacity-90 transition-opacity"
              >
                添加
              </button>
            </div>
            {(blockRules?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {(blockRules ?? []).map((rule) => (
                  <span
                    key={rule.text}
                    className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                    title={rule.mode === 'phrase' ? '整句匹配' : '关键词匹配'}
                  >
                    <span className={rule.mode === 'phrase' ? 'text-primary' : ''}>
                      {rule.mode === 'phrase' ? '「' : ''}{rule.text}{rule.mode === 'phrase' ? '」' : ''}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeBlockRule(rule.text);
                      }}
                      className="hover:text-destructive transition-colors"
                      aria-label="删除"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Reading stats panel */}
        {showStatsPanel && (
          <div className="border-t border-border/40 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <BarChart3 className="w-3 h-3" />
                阅读统计
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowStatsPanel(false);
                }}
                className="p-1 rounded-md hover:bg-accent text-muted-foreground"
                aria-label="关闭阅读统计"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-muted rounded-md p-2 text-center">
                <div className="text-lg font-medium text-foreground">{todayStats.minutes}</div>
                <div className="text-[10px] text-muted-foreground">今日分钟</div>
              </div>
              <div className="bg-muted rounded-md p-2 text-center">
                <div className="text-lg font-medium text-foreground">
                  {todayStats.words > 10000 ? `${(todayStats.words / 10000).toFixed(1)}万` : todayStats.words}
                </div>
                <div className="text-[10px] text-muted-foreground">今日字数</div>
              </div>
            </div>
            {Object.keys(readingStats).length > 1 && (
              <div className="text-[10px] text-muted-foreground text-center">
                累计 {Object.values(readingStats).reduce((sum, s) => sum + s.minutes, 0)} 分钟 / {' '}
                {Object.values(readingStats).reduce((sum, s) => sum + s.words, 0)} 字
              </div>
            )}
          </div>
        )}
      </div>
    </footer>
  );
});
