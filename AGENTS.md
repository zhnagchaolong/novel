<!-- From: E:\novel\AGENTS.md -->
<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# AGENTS.md — 极简小说阅读器

本文档面向 AI 编码助手。如果你正在阅读本文件，说明你需要在不了解项目背景的情况下快速理解并修改本代码库。以下内容均基于项目实际文件，请勿做假设。

---

## 项目概述

**极简小说阅读器**（项目名 `novel`）是一款基于 Next.js 的 Web 小说阅读应用。核心功能包括：

- 通过第三方笔趣阁类站点抓取小说内容（默认 `xbiqugu.la`，支持多书源管理与自定义书源）
- 提供搜索、书架、阅读历史三大主模块
- 阅读器支持浅色 / 护眼 / 深色主题、字号（12~32px）、字体（宋体/黑体/楷体/仿宋）、行高（1.6/1.8/2.0）调节
- 支持关键词/整句屏蔽规则、阅读时长与字数统计
- 支持章节离线缓存、整书下载、导出 TXT
- 支持 PWA（渐进式 Web 应用）离线访问
- 可通过 Capacitor 打包为 Android / iOS 原生应用
- 所有用户数据（书架、历史、设置、搜索记录、阅读进度、阅读统计、书源配置）均保存在浏览器端 IndexedDB 中

项目 UI 语言为简体中文。

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 框架 | Next.js 16.2.4 (App Router) |
| 前端 | React 19.2.4, TypeScript 5 |
| 样式 | Tailwind CSS v4, `tw-animate-css` |
| UI 组件 | shadcn/ui (style: `base-nova`), `@base-ui/react` 底层原语 |
| 图标 | `lucide-react` |
| 状态管理 | `zustand` + `idb-keyval`（IndexedDB 持久化） |
| 数据抓取 | `cheerio`（服务端 HTML 解析） |
| PWA | `@ducanh2912/next-pwa` |
| 移动端 | `@capacitor/core` / `android` / `ios` |
| 构建输出 | `output: 'standalone'`（用于 Docker 部署） |

---

## 项目结构

```
├── src/
│   ├── app/                     # Next.js App Router
│   │   ├── page.tsx             # 首页（搜索 / 历史 / 书架 Tab）
│   │   ├── layout.tsx           # 根布局（ThemeProvider、ErrorBoundary、viewport 配置）
│   │   ├── globals.css          # Tailwind 入口 + 主题变量 + 阅读器排版样式
│   │   ├── manifest.ts          # PWA manifest
│   │   ├── api/                 # 服务端 API 路由（数据抓取代理）
│   │   │   ├── search/route.ts  # 小说搜索
│   │   │   ├── book/route.ts    # 书籍详情 + 章节目录
│   │   │   ├── chapter/route.ts # 单章正文抓取 + 清洗
│   │   │   └── image/route.ts   # 图片代理（绕过 Referer/DNS 限制，带域名白名单）
│   │   ├── book/[id]/page.tsx   # 书籍详情页（id 为 base64url 编码的书 URL）
│   │   └── read/[chapter_id]/   # 阅读器页（chapter_id 为 base64url 编码的章节 URL）
│   │       ├── page.tsx         # 阅读器主页面（L1/L2 缓存、预取、进度保存）
│   │       └── components/      # 阅读器子组件
│   │           ├── reader-header.tsx   # 顶部标题栏
│   │           ├── reader-content.tsx  # 正文渲染（含屏蔽规则过滤）
│   │           ├── reader-controls.tsx # 底部控制栏（主题/字体/缓存/导出/统计/屏蔽）
│   │           └── toc-drawer.tsx      # 章节目录抽屉（支持已缓存章节搜索）
│   ├── components/              # React 组件
│   │   ├── ui/                  # shadcn/ui 组件（Button, Dialog, Input, ScrollArea, Skeleton...）
│   │   ├── theme-provider.tsx   # 主题上下文（light/sepia/dark，命令式订阅避免重渲染）
│   │   ├── theme-toggle.tsx     # 主题切换按钮组
│   │   ├── search-bar.tsx       # 搜索栏（带历史记录下拉）
│   │   ├── book-card.tsx        # 搜索结果书籍卡片
│   │   ├── cover-card.tsx       # 书架/历史封面卡片
│   │   ├── chapter-list.tsx     # 可折叠 + 分页的章节目录（每页 100 章）
│   │   ├── group-manager.tsx    # 书架分组管理弹窗
│   │   ├── source-manager.tsx   # 书源管理（切换/添加/编辑自定义书源）
│   │   └── error-boundary.tsx   # 全局错误边界
│   ├── lib/                     # 工具与业务逻辑
│   │   ├── store.ts             # Zustand 全局状态（设置、书架、历史、搜索记录、阅读统计、书源）
│   │   ├── source.ts            # 数据源配置（内置书源 + 自定义书源注册表）
│   │   ├── fetcher.ts           # HTTP 抓取工具（UA 轮换、15秒超时、Cheerio 加载、广告清洗）
│   │   ├── api-client.ts        # 前端 API 调用封装（含重试、超时）
│   │   ├── codec.ts             # 浏览器兼容的 base64url 编解码（替代 Node Buffer）
│   │   ├── image-proxy.ts       # 外部图片转本地代理 URL
│   │   ├── cover.ts             # 根据书 URL 推导封面图地址
│   │   ├── reader-utils.ts      # 阅读器工具（屏蔽规则过滤、字数统计）
│   │   ├── book-cache.ts        # 书籍缓存元数据管理（IndexedDB）
│   │   ├── chapter-cache.ts     # 单章缓存管理（IndexedDB，7 天 TTL）
│   │   └── utils.ts             # `cn()` 工具（clsx + tailwind-merge）
│   └── types/
│       └── index.ts             # TypeScript 类型定义（SearchResult, BookData, ChapterData...）
├── public/                      # 静态资源（PWA 图标、manifest 相关）
├── scripts/                     # 辅助脚本
│   ├── check-source.mjs         # 检测数据源站点可用性
│   └── generate-icons.js        # 使用 sharp 生成 PWA 图标 PNG
├── Dockerfile                   # 多阶段构建（node:20-alpine → standalone）
├── docker-compose.yml           # 容器编排（端口 3000）
├── capacitor.config.ts          # Capacitor 配置（appId, server.url 等）
├── next.config.ts               # Next.js 配置（PWA、standalone、图片不优化、CORS headers）
├── components.json              # shadcn/ui 配置（base-nova 风格、别名映射）
├── tsconfig.json                # TypeScript 配置（严格模式、路径别名 `@/*`）
└── eslint.config.mjs            # ESLint 配置（next/core-web-vitals + next/typescript）
```

---

## 构建与运行命令

```bash
# 开发（默认 Turbopack）
npm run dev

# 构建生产包
npm run build

# 启动生产服务（需先 build）
npm run start

# 代码检查
npm run lint
```

### Docker 部署

```bash
docker-compose up -d
```
- 构建镜像名：`minimal_reader_image:1.0`
- 容器名：`minimal_reader_web`
- 暴露端口：`3000:3000`
- 使用 `output: 'standalone'` 产物，最终镜像基于 `node:20-alpine`

### Capacitor 移动端

```bash
# 添加平台（已安装依赖）
npx cap add android
npx cap add ios

# 同步 web 资源到原生项目
npx cap sync

# 打开原生 IDE
npx cap open android
npx cap open ios
```

> 注意：`capacitor.config.ts` 中的 `server.url` 指向外网服务器地址（`http://85.137.245.78:3001`），本地真机调试时可改为局域网 IP。

---

## 代码风格与开发约定

### TypeScript
- 启用 `strict: true`，目标 `ES2017`，模块解析 `bundler`
- 路径别名：`@/*` 映射到 `./src/*`
- 客户端组件必须显式标注 `'use client'`
- API 路由使用 `NextRequest / NextResponse`
- 页面参数类型为 `Promise<{ id: string }>`（Next.js 15+ 的异步 params）

### React
- 使用函数组件 + Hooks
- 路由跳转使用 `next/navigation` 的 `useRouter`
- 布局使用 `layout.tsx`，元数据使用 `metadata` / `viewport` export
- ThemeProvider 使用命令式 `subscribe` 而非 selector，避免自身重渲染

### 样式
- 全部使用 Tailwind CSS 工具类
- 主题通过 CSS 变量切换（`light` / `sepia` / `dark` class 作用于 `html`）
- 组件样式优先使用 `bg-background`, `text-foreground` 等语义化变量
- 阅读器专属排版在 `globals.css` 中通过 `.reader-text`、`.reader-container` 控制
- 全局禁用文本选择（`user-select: none`），仅阅读器正文区域恢复（`.reader-text`）
- 安全区适配类：`.safe-area-top`、`.safe-area-bottom`

### 状态管理
- 全局状态集中放在 `src/lib/store.ts`（Zustand）
- 持久化使用 `idb-keyval` 实现的自定义 `StateStorage`，替代 localStorage（绕过 5MB 限制）
- 存储 key：`minimal-reader-storage`，当前版本 `version: 6`，带 migrate 逻辑
- migrate 需处理以下历史变更：
  - v2: 添加默认分组 `shelfGroups`
  - v4: `blockedWords` 字符串数组迁移为 `blockRules` 对象数组（`keyword` / `phrase` 模式）
  - v6: 添加 `activeSourceId` 与 `customSources`

### URL 编码约定
- 所有外部小说/章节 URL 在路由中均使用 **base64url 编码**（`encodeBase64Url` / `decodeBase64Url`）
- 实现位于 `src/lib/codec.ts`，使用 `TextEncoder` + `btoa`，**不依赖 Node.js Buffer**

### 数据源与抓取
- 数据源配置在 `src/lib/source.ts`
- 内置书源：`xbiqugu.la`（id: `xbiqugu`）
- 支持环境变量 `NOVEL_SOURCE_BASE` 覆盖基础地址
- 支持用户添加自定义书源（通过 UI 配置选择器 CSS 路径）
- API 路由中使用 `cheerio` 解析 HTML，使用 `fetcher.ts` 中的 `fetchHtml`（15秒超时、UA轮换）
- 章节内容会经过广告文本清洗（`cleanAdText` / `sanitizeParagraphs`）
- 图片通过 `/api/image?url=` 代理，带域名白名单限制（`ALLOWED_IMAGE_DOMAINS`）

### 缓存架构
- **L1 运行时缓存**：`read/[chapter_id]/page.tsx` 中的 `l1ChapterCache`（Map），页面刷新即失效，命中 0ms
- **L2 IndexedDB 缓存**：`chapter-cache.ts` 实现，TTL 7 天，key 为 `minimal-reader-chapter::<base64url(url)>`
- **书籍缓存元数据**：`book-cache.ts` 记录每本书已缓存的章节 URL 列表、总章节数、更新时间
- 阅读页自动预取下一章（`requestIdleCallback` 或 `setTimeout`）
- 书籍详情页支持「下载全书」（批量 3 并发）和「清除缓存」

---

## 测试说明

**本项目当前没有任何自动化测试。** 代码库中不存在 `*.test.*` 或 `*.spec.*` 文件（除 `node_modules` 外）。

如需添加测试，建议：
- 单元测试：使用 Vitest 或 Jest 测试 `codec.ts`、`cover.ts`、`fetcher.ts`、`reader-utils.ts` 中的纯函数
- 组件测试：使用 React Testing Library 测试交互组件（如 `SearchBar`、`ChapterList`）
- E2E 测试：使用 Playwright 测试关键用户流（搜索 → 进入书籍 → 阅读章节）

---

## 安全与合规注意事项

1. **内容来源合法性**：本项目通过爬虫抓取第三方小说站点内容。数据来源站点的可用性和合法性会随时间变化，且可能受反爬机制影响。
2. **CORS 与代理**：`next.config.ts` 中 `/api/*` 已配置 `Access-Control-Allow-Origin: *`。图片代理路由 `/api/image` 仅允许白名单域名，注意不要在生产环境暴露为开放代理。
3. **用户数据隐私**：所有用户数据（书架、历史、设置、阅读统计、书源配置）仅存储在客户端 IndexedDB 中，不上传至服务器。
4. **Capacitor 安全**：`cleartext: true` 允许明文 HTTP 通信（用于内网/非 HTTPS 服务器调试），生产环境部署建议使用 HTTPS。
5. **环境变量**：敏感配置（如自定义源地址）可通过 `NOVEL_SOURCE_BASE` 注入。项目使用 `.env*` 文件，但已被 `.gitignore` 忽略，请勿意外提交密钥。

---

## 关键文件速查

| 需求 | 文件 |
|------|------|
| 修改数据源站点/书源配置 | `src/lib/source.ts` |
| 修改搜索/书籍/章节抓取逻辑 | `src/app/api/search/route.ts`, `src/app/api/book/route.ts`, `src/app/api/chapter/route.ts` |
| 修改全局状态/持久化逻辑 | `src/lib/store.ts` |
| 修改主题/配色 | `src/app/globals.css`（`:root`/`.sepia`/`.dark` 变量） |
| 修改阅读器界面 | `src/app/read/[chapter_id]/page.tsx` 及其 `components/` |
| 修改首页布局 | `src/app/page.tsx` |
| 新增 shadcn/ui 组件 | `npx shadcn add <组件名>`（配置见 `components.json`） |
| 修改 Docker 部署配置 | `Dockerfile`, `docker-compose.yml` |
| 修改 PWA/应用图标 | `scripts/generate-icons.js`, `public/manifest` 相关 |
| 修改缓存策略 | `src/lib/chapter-cache.ts`, `src/lib/book-cache.ts` |
| 修改书源管理 UI | `src/components/source-manager.tsx` |
| 修改屏蔽规则/阅读统计 | `src/lib/reader-utils.ts`, `src/components/read/*/reader-controls.tsx` |

---

## 常见问题

**Q: 本地开发时图片加载失败？**
A: 确保外部图片域名在 `/api/image` 代理白名单中可访问。如果源站屏蔽了当前 IP，图片会 502。

**Q: 搜索或章节抓取返回 502？**
A: 数据源站点可能被墙或开启了反爬。先运行 `node scripts/check-source.mjs` 检测可用性。

**Q: 修改了 store 结构后用户数据异常？**
A: 在 `store.ts` 的 `persist` 配置中提升 `version` 并编写 `migrate` 函数处理旧数据。

**Q: 如何在真机上调试 Capacitor？**
A: 将 `capacitor.config.ts` 中的 `server.url` 改为本机局域网 IP（如 `http://192.168.x.x:3000`），执行 `npx cap sync` 后重新构建原生项目。

**Q: 书架上的书显示「有更新」是什么意思？**
A: 点击「检查更新」后，系统会抓取每本书的最新目录，对比已记录的 `totalChapters` / `latestChapter`，若不一致则标记为更新。
