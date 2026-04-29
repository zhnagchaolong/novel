# 小说阅读器项目 - 代码分析与修复报告

> 分析日期：2026-04-29
> 项目：https://github.com/zhnagchaolong/novel

---

## 一、Bug 修复摘要

### Bug 1: 书架/最近阅读的目录未绑定原书源（已修复）

**根因**：跳转 URL 未携带 `sourceId`，页面 `useEffect` 依赖数组错误（依赖 `activeSourceId` 而非 `sourceId`），导致切换书源后用新书源请求旧书源 URL，验证失败。

**修复文件**：
| 文件 | 修改 |
|------|------|
| `src/app/page.tsx` | 书架/历史点击跳转 URL 增加 `?source=` 参数 |
| `src/app/book/[id]/page.tsx` | 从 URL 读取 source；useEffect 依赖改为 `[bookUrl, sourceId]`；章节跳转带 source |
| `src/app/read/[chapter_id]/page.tsx` | 从 URL 读取 source；导航函数带 source 参数 |

---

### Bug 2: 思路客章节内容分页未合并（已修复）

**根因**：`chapterContentPages` 选择器 `.pages .pagination a` 不匹配思路客实际 DOM 结构。思路客的分页导航在 `.nav-bottom` 中。

**修复文件**：
| 文件 | 修改 |
|------|------|
| `src/lib/source.ts` | ciluke 的 `chapterContentPages` 改为 `.nav-bottom a` |
| `src/app/api/chapter/route.ts` | `detectPaginationFromLinks` 增强"下一章/下一页"文本检测 |

---

### Bug 3: 思路客源加载慢（已修复）

**根因**：章节内容分页完全串行获取（`for...await`），一章5页需5个串行请求。目录批量太小（batch=3）。

**修复文件**：
| 文件 | 修改 |
|------|------|
| `src/app/api/chapter/route.ts` | 内容分页改为并行批量获取（batch=3），增加 `MAX_CONTENT_PAGES=10` 上限 |
| `src/app/api/book/route.ts` | 目录批量从 3 增大到 5 |
| `src/lib/fetcher.ts` | `fetchHtml` 支持 `{ timeout }` 参数，子页使用 8 秒超时 |

**预期性能提升**：
- 单章5页：从 ~10秒 → ~3.5秒（串行→并行 + 超时缩短）
- 20页目录：从 ~18秒 → ~10秒（batch增大）

---

## 二、全面代码分析 & 优化建议

### P0 级（致命/严重）

| # | 问题 | 位置 | 修复状态 |
|---|------|------|---------|
| 1 | useEffect 依赖 `[bookUrl, activeSourceId]` 未包含 `sourceId`，导致书源切换后目录不可见 | `book/[id]/page.tsx:98` | ✅ 已修复 |
| 2 | 书架/历史跳转 URL 未携带 `sourceId`，导致回退到 `activeSourceId` 后 URL 验证失败 | `page.tsx:560` | ✅ 已修复 |
| 3 | 思路客 `chapterContentPages` 选择器不匹配实际 DOM | `source.ts:99` | ✅ 已修复 |
| 4 | 章节内容分页完全串行，性能极差 | `api/chapter/route.ts:217` | ✅ 已修复 |

### P1 级（严重）

| # | 问题 | 位置 | 建议修复 |
|---|------|------|---------|
| 5 | `useAppStore.getState()` 在 `useEffect` 中直接调用，可能获取到过期状态 | `read/[chapter_id]/page.tsx:264` | 通过 `useRef` 保存回调，或使用 Zustand selector |
| 6 | 阅读页 `useEffect`（章节获取）没有清理函数，快速切换章节可能导致竞态 | `read/[chapter_id]/page.tsx:209` | 已有 `activeChapterUrlRef` 但不够，需 AbortController |
| 7 | `getSource('ciluke')` 在 `useMemo` 外调用可能导致服务端/客户端不一致 | 多处 | 确保在 `useEffect` 或数据获取层统一调用 |
| 8 | 下载全书时 `batchSize=3` 固定，未根据网络状况动态调整 | `book/[id]/page.tsx:157` | 实现指数退避 + 自适应并发 |

### P2 级（一般）

| # | 问题 | 位置 | 建议修复 |
|---|------|------|---------|
| 9 | `requestIdleCallback` 回调中调用 `getCachedChapter` 和 `api.chapter`，可能阻塞空闲回调 | `read/[chapter_id]/page.tsx:283` | 使用 `setTimeout(..., 0)` 分片 |
| 10 | IndexedDB 操作在大量章节下载时可能产生性能瓶颈 | `lib/book-cache.ts` | 实现批量写入 + 写入队列 |
| 11 | `searchResultAuthor` 和 `searchResultLatest` 共用同一选择器 `.book_other`，无法正确区分 | `source.ts:92-93` | 为 ciluke 添加更精确的选择器 |
| 12 | 章节内容预取无优先级策略，可能预取用户不会看的章节 | `read/[chapter_id]/page.tsx:283` | 只预取下一章，后续章节在用户滚动时触发 |
| 13 | `autoReading` 使用 `requestAnimationFrame` 但 scroll 操作可能触发重排 | `read/[chapter_id]/page.tsx:598` | 使用 `scrollTo` + `behavior: 'smooth'` 替代 |

### P3 级（建议）

| # | 问题 | 建议 |
|---|------|------|
| 14 | 无错误边界（Error Boundary） | 添加 React Error Boundary 包裹主要路由 |
| 15 | 无单元测试/集成测试 | 为核心数据流（书架、阅读进度）添加测试 |
| 16 | 书源配置硬编码，不支持运行时热更新 | 实现远程书源配置 + 本地缓存 |
| 17 | 无 Service Worker 离线支持（虽有缓存但无 SW） | 添加 PWA Service Worker |
| 18 | 阅读统计 `addReadingWords` 每章只记录一次，但 `setReadingPosition` 每次滚动都触发 | 使用 `useRef` 做节流 |
| 19 | `nextChapter` 预取在 `requestIdleCallback` 中，但 iOS Safari 不支持 | 添加 `polyfill` 或降级到 `setTimeout` |
| 20 | `GLOBAL_AD_PATTERNS` 硬编码，无法按书源定制 | 改为配置驱动 |

---

## 三、架构优化建议

### 3.1 数据流优化

当前数据流：
```
用户点击 → router.push → 页面 mount → useEffect → api.xxx → fetchHtml → 服务端
```

问题：页面组件同时承担数据获取、状态管理和 UI 渲染。

建议引入 **React Query (TanStack Query)**：
- 自动管理缓存、重试、失效
- 消除手动 `useEffect` 数据获取
- 支持乐观更新

```typescript
// 优化后
const { data: bookData } = useBookData(bookUrl, sourceId);
const { data: chapter } = useChapterData(chapterUrl, sourceId);
```

### 3.2 请求层优化

当前问题：
- 每个 API 请求独立建连，无连接复用
- 无请求去重（同时请求同一章节会发两次）
- 无缓存层共享

建议：
1. **请求去重**：相同 URL 的请求共享 Promise
2. **连接池**：HTTP/2 keep-alive 复用连接
3. **内存缓存**：章节内容 LRU 缓存（已有 L1 缓存，可扩展为应用级）

### 3.3 书源管理优化

当前：书源配置硬编码在 `source.ts` 中。

建议：
1. 书源配置 JSON 化，支持远程更新
2. 书源健康检查（自动检测可用性）
3. 用户可自定义书源（已有 `registerCustomSource`，但无 UI）

### 3.4 离线体验优化

当前：IndexedDB 缓存 + 手动下载。

建议：
1. 添加 Service Worker 实现离线访问
2. 智能预取（根据阅读进度自动缓存后续 N 章）
3. 缓存空间管理（LRU 淘汰策略）

---

## 四、修改文件清单

| 文件 | 修改类型 | 说明 |
|------|---------|------|
| `src/app/page.tsx` | 修改 | 跳转增加 source 参数 |
| `src/app/book/[id]/page.tsx` | 修改 | URL读取source，修复useEffect依赖 |
| `src/app/read/[chapter_id]/page.tsx` | 修改 | URL读取source，导航带source参数 |
| `src/lib/source.ts` | 修改 | 修复ciluke分页选择器 |
| `src/app/api/chapter/route.ts` | 修改 | 分页并行化 + 上限保护 |
| `src/app/api/book/route.ts` | 修改 | 目录batch增大到5 |
| `src/lib/fetcher.ts` | 修改 | 支持timeout选项 |

---

## 五、验证清单

- [x] Bug 1: 书架/历史跳转携带 sourceId
- [x] Bug 1: book/[id] 页面从 URL 读取 source
- [x] Bug 1: useEffect 依赖修复为 [bookUrl, sourceId]
- [x] Bug 1: read/[chapter_id] 页面从 URL 读取 source
- [x] Bug 2: 思路客 chapterContentPages 选择器修复
- [x] Bug 2: detectPaginationFromLinks 增强检测
- [x] Bug 3: 章节内容分页并行化
- [x] Bug 3: MAX_CONTENT_PAGES 上限保护
- [x] Bug 3: LIST_PAGE_BATCH 增大到 5
- [x] Bug 3: fetchHtml 支持超时参数
- [ ] 集成测试（环境限制无法运行）
- [ ] 端到端测试（环境限制无法运行）
