'use client';

import { useState, useCallback } from 'react';
import { RadioTower, Plus, Trash2, Check, Pencil, ChevronDown, ChevronUp } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { BUILTIN_SOURCES, type SourceConfig } from '@/lib/source';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function defaultSelectors(): SourceConfig['selectors'] {
  return {
    searchResultRow: 'table.grid tr',
    bookTitle: '#info h1',
    bookAuthor: '#info p',
    bookIntro: '#intro',
    bookCover: '#fmimg img',
    chapterList: '#list dd a',
    chapterFallbacks: ['#catalog a', '.catalog li a', '#mlist a', '.chapter-item a', 'dl dd a', '#list a'],
    chapterContent: '#content',
    chapterNav: '.bottem1 a, .bottem a, #footlink a, .link a',
  };
}

function emptySource(): SourceConfig {
  return {
    id: '',
    name: '',
    base: '',
    domainAliases: [],
    searchPath: '/modules/article/waps.php',
    selectors: defaultSelectors(),
  };
}

export function SourceSelector() {
  const [open, setOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const activeSourceId = useAppStore((state) => state.activeSourceId);
  const setActiveSource = useAppStore((state) => state.setActiveSource);
  const customSources = useAppStore((state) => state.customSources);

  const allSources = [...BUILTIN_SOURCES, ...customSources];
  const activeSource = allSources.find((s) => s.id === activeSourceId) || BUILTIN_SOURCES[0];

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-md hover:bg-accent"
        >
          <RadioTower className="w-3.5 h-3.5" />
          <span className="max-w-[80px] truncate">{activeSource.name}</span>
        </button>

        {open && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
            />
            <div className="absolute top-full right-0 mt-1 w-48 bg-popover border border-border rounded-md shadow-lg py-1 z-50">
              {allSources.map((source) => (
                <button
                  key={source.id}
                  onClick={() => {
                    setActiveSource(source.id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors ${
                    source.id === activeSourceId
                      ? 'bg-primary/10 text-primary'
                      : 'text-foreground hover:bg-accent'
                  }`}
                >
                  <span className="truncate">{source.name}</span>
                  {source.id === activeSourceId && <Check className="w-3 h-3 shrink-0" />}
                </button>
              ))}
              <div className="border-t border-border/40 mt-1 pt-1">
                <button
                  onClick={() => {
                    setOpen(false);
                    setManageOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                >
                  管理书源…
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <SourceManageDialog open={manageOpen} onOpenChange={setManageOpen} />
    </>
  );
}

function SourceManageDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const customSources = useAppStore((state) => state.customSources);
  const addCustomSource = useAppStore((state) => state.addCustomSource);
  const removeCustomSource = useAppStore((state) => state.removeCustomSource);
  const updateCustomSource = useAppStore((state) => state.updateCustomSource);
  const activeSourceId = useAppStore((state) => state.activeSourceId);
  const setActiveSource = useAppStore((state) => state.setActiveSource);

  const [editing, setEditing] = useState<SourceConfig | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleSave = useCallback(() => {
    if (!editing) return;
    const { id, name, base } = editing;
    if (!id.trim() || !name.trim() || !base.trim()) return;

    // Fill defaults for empty selector fields
    const defaults = defaultSelectors();
    const mergedSelectors = {
      searchResultRow: editing.selectors.searchResultRow || defaults.searchResultRow,
      bookTitle: editing.selectors.bookTitle || defaults.bookTitle,
      bookAuthor: editing.selectors.bookAuthor || defaults.bookAuthor,
      bookIntro: editing.selectors.bookIntro || defaults.bookIntro,
      bookCover: editing.selectors.bookCover || defaults.bookCover,
      chapterList: editing.selectors.chapterList || defaults.chapterList,
      chapterFallbacks: editing.selectors.chapterFallbacks.length > 0
        ? editing.selectors.chapterFallbacks
        : defaults.chapterFallbacks,
      chapterContent: editing.selectors.chapterContent || defaults.chapterContent,
      chapterNav: editing.selectors.chapterNav || defaults.chapterNav,
    };

    const payload: SourceConfig = {
      ...editing,
      id: id.trim(),
      name: name.trim(),
      base: base.trim(),
      domainAliases: editing.domainAliases.filter(Boolean),
      selectors: mergedSelectors,
    };

    if (isAdding) {
      const exists = customSources.some((s) => s.id === payload.id);
      if (exists) {
        alert('书源 ID 已存在，请更换一个唯一标识');
        return;
      }
      addCustomSource(payload);
    } else {
      updateCustomSource(editing.id, payload);
    }
    setEditing(null);
    setIsAdding(false);
    setShowAdvanced(false);
  }, [editing, isAdding, addCustomSource, updateCustomSource, customSources]);

  const startAdd = () => {
    setIsAdding(true);
    setEditing(emptySource());
    setShowAdvanced(false);
  };

  const startEdit = (source: SourceConfig) => {
    setIsAdding(false);
    setEditing({ ...source });
    setShowAdvanced(false);
  };

  const updateSelector = (key: keyof SourceConfig['selectors'], value: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      selectors: { ...editing.selectors, [key]: value },
    });
  };

  const updateFallbacks = (value: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      selectors: {
        ...editing.selectors,
        chapterFallbacks: value.split(',').map((s) => s.trim()).filter(Boolean),
      },
    });
  };

  const allSources = [...BUILTIN_SOURCES, ...customSources];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>书源管理</DialogTitle>
          <DialogDescription>切换、添加或编辑小说数据源</DialogDescription>
        </DialogHeader>

        {editing ? (
          <div className="space-y-3 py-2 overflow-y-auto">
            <div className="space-y-1">
              <Label className="text-xs">标识 ID</Label>
              <Input
                value={editing.id}
                onChange={(e) => setEditing({ ...editing, id: e.target.value })}
                disabled={!isAdding}
                placeholder="唯一标识，如 my-source"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">名称</Label>
              <Input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="显示名称"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">基础 URL</Label>
              <Input
                value={editing.base}
                onChange={(e) => setEditing({ ...editing, base: e.target.value })}
                placeholder="http://www.example.com"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">搜索路径</Label>
              <Input
                value={editing.searchPath}
                onChange={(e) => setEditing({ ...editing, searchPath: e.target.value })}
                placeholder="/modules/article/waps.php"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">域名别名（逗号分隔）</Label>
              <Input
                value={editing.domainAliases.join(', ')}
                onChange={(e) => setEditing({ ...editing, domainAliases: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                placeholder="www.example.com, example.com"
                className="h-8 text-xs"
              />
            </div>

            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
            >
              {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              高级选择器配置（留空用默认）
            </button>

            {showAdvanced && (
              <div className="space-y-2 pl-2 border-l-2 border-border/40">
                {([
                  ['searchResultRow', '搜索结果行'],
                  ['bookTitle', '书籍标题'],
                  ['bookAuthor', '书籍作者'],
                  ['bookIntro', '书籍简介'],
                  ['bookCover', '书籍封面'],
                  ['chapterList', '章节列表'],
                  ['chapterContent', '正文内容'],
                  ['chapterNav', '章节导航'],
                ] as [keyof SourceConfig['selectors'], string][]).map(([key, label]) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-xs">{label}</Label>
                    <Input
                      value={editing.selectors[key] as string}
                      onChange={(e) => updateSelector(key, e.target.value)}
                      placeholder={defaultSelectors()[key] as string}
                      className="h-7 text-xs"
                    />
                  </div>
                ))}
                <div className="space-y-1">
                  <Label className="text-xs">章节列表备选（逗号分隔）</Label>
                  <Input
                    value={editing.selectors.chapterFallbacks.join(', ')}
                    onChange={(e) => updateFallbacks(e.target.value)}
                    placeholder={defaultSelectors().chapterFallbacks.join(', ')}
                    className="h-7 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={handleSave}
                className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
              >
                保存
              </button>
              <button
                onClick={() => {
                  setEditing(null);
                  setIsAdding(false);
                  setShowAdvanced(false);
                }}
                className="text-xs px-3 py-1.5 rounded-md bg-muted text-muted-foreground hover:bg-border transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1 py-2 overflow-y-auto">
            {allSources.map((source) => {
              const isBuiltin = BUILTIN_SOURCES.some((s) => s.id === source.id);
              const isActive = source.id === activeSourceId;
              return (
                <div
                  key={source.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive ? 'bg-primary/10 text-primary' : 'hover:bg-accent'
                  }`}
                >
                  <button
                    onClick={() => setActiveSource(source.id)}
                    className="flex-1 text-left flex items-center gap-2 min-w-0"
                  >
                    <span className="truncate">{source.name}</span>
                    <span className="text-[10px] text-muted-foreground truncate">{source.base}</span>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    {!isBuiltin && (
                      <>
                        <button
                          onClick={() => startEdit(source)}
                          className="p-1 rounded hover:bg-accent text-muted-foreground"
                          aria-label="编辑书源"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => removeCustomSource(source.id)}
                          className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-destructive"
                          aria-label="删除书源"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                    {isActive && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                  </div>
                </div>
              );
            })}
            <button
              onClick={startAdd}
              className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground hover:text-foreground rounded-md border border-dashed border-border hover:border-foreground/30 transition-colors mt-2"
            >
              <Plus className="w-3.5 h-3.5" />
              添加自定义书源
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
