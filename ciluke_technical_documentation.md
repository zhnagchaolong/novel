# 思路客 (ciluke.com) 网站结构全面技术分析报告

> **分析目标**: https://www.ciluke.com/  
> **参考代码**: source.ts（新笔趣阁 xbiqugu.la 爬虫配置）  
> **分析时间**: 2026-04-28  
> **分析范围**: 全站页面结构、URL路由、DOM选择器、技术栈、SEO架构  

---

## 目录

1. [执行摘要](#一执行摘要)
2. [网站概述](#二网站概述)
3. [前端技术栈分析](#三前端技术栈分析)
4. [网站架构与URL路由](#四网站架构与url路由)
5. [DOM结构与CSS选择器映射](#五dom结构与css选择器映射)
6. [参考代码对比与适配方案](#六参考代码对比与适配方案)
7. [风险与注意事项](#七风险与注意事项)
8. [附录：可直接使用的SourceConfig配置](#八附录可直接使用的sourceconfig配置)

---

## 一、执行摘要

**思路客 (www.ciluke.com)** 是一个典型的中文免费小说阅读聚合平台，采用传统但成熟稳定的 **PHP + Bootstrap + jQuery** 技术架构。网站拥有约 **50,000+ 本小说**，涵盖玄幻、武侠、都市、历史、网游、科幻、言情、其他共8大分类。

| 维度 | 结论 |
|------|------|
| **技术架构** | PHP后端渲染 (SSR) + Bootstrap 4.6.1 + jQuery 1.11.1 |
| **URL体系** | 三级结构：`/{categoryId}/{bookId}/` → `/{categoryId}/{bookId}/{chapterId}.html` |
| **SEO水平** | 高 — 完整OG Novel协议、SitemapIndex分级、百度移动SEO优化 |
| **响应式** | 是 — 基于Bootstrap 4断点，PC/移动端双端适配 |
| **反爬强度** | 低 — 无验证码、无JS动态渲染、纯服务端渲染HTML |
| **数据抓取友好度** | **极高** — 静态HTML输出，CSS选择器清晰稳定 |

---

## 二、网站概述

### 2.1 网站定位
思路客是面向中文网络小说读者的免费在线阅读平台，提供小说搜索、分类浏览、排行榜、完本推荐、章节在线阅读等核心功能。网站内容主要通过聚合互联网上的小说资源，为读者提供统一的阅读入口。

### 2.2 核心功能模块

| 功能模块 | 说明 | 对应URL |
|----------|------|---------|
| 首页 | 流量分发入口，聚合推荐内容 | `/` |
| 分类浏览 | 8大分类小说列表 | `/list1/` ~ `/list8/` |
| 排行榜 | 周榜/月榜/总榜，支持分类筛选 | `/top/` |
| 完本推荐 | 已完结小说聚合 | `/full/` |
| 最新更新 | 按更新时间倒序排列 | `/lastupdate/` |
| 全文搜索 | 支持书名/作者/拼音搜索 | `/search.php` |
| 小说详情 | 元信息、简介、章节列表 | `/{cid}/{bid}/` |
| 章节阅读 | 在线阅读，支持字体/灯光/翻页 | `/{cid}/{bid}/{chid}.html` |
| 用户系统 | 登录、书架管理（轻量级） | `/login.php` |
| APP推广 | 安卓客户端下载 | `pfsk.cc` 外部域名 |

### 2.3 内容规模估算

| 指标 | 估算值 | 依据 |
|------|--------|------|
| 总小说数 | ~50,000+ | 7个sitemap子文件 |
| 玄幻小说数 | ~12,500+ | list1共837页 x ~15本/页 |
| 排行榜页数 | ~690页 | top/all_0_1.html 分页显示 |
| 单小说最大章节数 | 数千章 | 从详情页数据推断 |
| 章节内容分页 | 1~3页/章 | `第(1/3)页` 标记 |

---

## 三、前端技术栈分析

### 3.1 技术栈清单

| 层级 | 技术/工具 | 版本/说明 |
|------|----------|----------|
| **渲染模式** | 传统服务端渲染 (SSR) | PHP后端渲染完整HTML |
| **CSS框架** | Bootstrap | **v4.6.1** (2021年发布) |
| **JS库** | jQuery | **v1.11.1** (2014年旧版) |
| **UI组件** | Layui | 通过 `document.write()` 动态加载 |
| **图标字体** | 阿里巴巴 Iconfont | 项目ID: 2996936 (2021年生成) |
| **后端推断** | PHP | search.php / login.php / hit.php |
| **架构模式** | 经典多页应用 (MPA) | 无前后端分离 |

### 3.2 HTML基础结构

所有页面使用**统一的 `<head>` 模板**，特征如下：

```html
<!doctype html>
<html lang="zh-CN">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
    <meta name="applicable-device" content="pc,mobile">
    <link rel="stylesheet" href="/css/bootstrap.min.css">
    <link rel="stylesheet" href="/css/main.css?v=5">
    <link rel="stylesheet" href="/font/iconfont.css">
    <script src="/js/addons.js"></script>
    <!-- 页面专属标题和meta -->
</head>
```

### 3.3 CSS架构

#### Bootstrap 4.6.1 使用特征
- **Flexbox栅格系统**: `col-*`、`col-md-*`、`col-sm-*`
- **表单组件**: `form-control`、`input-group`、`btn`
- **分页组件**: `pagination`、`page-item`、`page-link`
- **响应式工具**: `d-none`、`d-md-block`、`d-md-none`

#### 自定义CSS (main.css?v=5)
- **青绿色主题**: `#07B1A6`(header)、`#168C84`(nav)、`#C8EEEB`(body背景)
- **阅读字体类**: `.font_max`(20px)、`.font_middle`(16px)、`.font_min`(12px)
- **栅格重置**: 所有 `col-*` 的padding被覆盖为0

### 3.4 JavaScript功能分析

| JS文件 | 全局加载 | 章节页专属 | 功能说明 |
|--------|:-------:|:---------:|---------|
| `jquery-1.11.1.min.js` | ✅ | ✅ | jQuery核心库 |
| `bootstrap.bundle.min.js` | ✅ | ✅ | Bootstrap 4 JS组件 |
| `main.js` | ✅ | ✅ | 工具函数、分页插件、手势插件 |
| `addons.js` | ✅ | ✅ | 广告注入、混淆脚本 |
| `user.js` | ❌ | ✅ | Layui加载、加入书架AJAX、点击统计 |
| `reader.js` | ❌ | ✅ | 阅读器核心（字体/灯光/换手/全屏） |
| `0x1a2b3c4d.js` | ❌ | ✅ | 未知混淆脚本 |

#### 阅读器核心功能 (reader.js)

| 功能 | 实现方式 | 持久化存储 |
|------|---------|-----------|
| 字体大小切换（大/中/小） | 切换 `article` 元素的class | `localStorage.font_size` |
| 关灯/开灯模式 | 切换 `.gd` 暗色背景类 | `localStorage.light_mode` |
| 左右手切换（换手） | 交换上一章/下一章按钮 | `localStorage.lr_change` |
| 全屏阅读 | 克隆内容到 `#outer` 遮罩层 | 无 |
| 键盘翻页 | `ArrowLeft` → 上一章，`ArrowRight` → 下一章 | 无 |

#### 用户交互功能 (user.js)

| 功能 | 后端接口 | 说明 |
|------|---------|------|
| 加入书架 | `POST /bookcaseadd.php` | AJAX，返回JSON，Layui提示 |
| 点击统计 | `GET /hit.php?id={bookId}` | Cookie控制24小时内只计1次 |

### 3.5 响应式设计策略

| 类名 | 效果 | 典型场景 |
|------|------|---------|
| `col-12 col-md-6` | 手机全宽，PC两列 | 小说列表卡片、搜索结果 |
| `col-4` | 手机3列 | 首页推荐位 |
| `d-none d-md-block` | 手机隐藏，PC显示 | 作者列、更新时间列 |
| `d-md-none` | PC隐藏，手机显示 | 移动端简介展开按钮 |

### 3.6 SEO实现

#### 基础Meta标签
所有页面均包含 `meta keywords` 和 `meta description`。详情页和章节页额外包含：
```html
<meta name="robots" content="all">
<meta name="googlebot" content="all">
<meta name="baiduspider" content="all">
```

#### Open Graph Novel协议（仅详情页）
完整实现OG小说协议：
```html
<meta property="og:type" content="novel" />
<meta property="og:novel:category" content="言情小说" />
<meta property="og:novel:author" content="女王不在家" />
<meta property="og:novel:book_name" content="八零之偏执大佬的白月光重生了" />
<meta property="og:novel:status" content="完本" />
<meta property="og:novel:update_time" content="2025-10-24 19:39:31" />
<meta property="og:novel:latest_chapter_name" content="..." />
<meta property="og:novel:latest_chapter_url" content="..." />
```

#### 标题模板
| 页面 | Title格式 |
|------|-----------|
| 首页 | `思路客_书友最值得收藏的免费小说阅读网` |
| 详情页 | `{书名}目录最新章节_{书名}全文免费阅读_思路客` |
| 章节页 | `{书名}_{作者}_{章节名}_思路客` |
| 搜索页 | `{关键词}-搜索结果(共N条记录)-思路客` |
| 分类页 | `{分类}小说_好看的{分类}小说_{分类}小说排行榜_思路客` |

---

## 四、网站架构与URL路由

### 4.1 URL路由总表（含正则表达式）

| 优先级 | 页面类型 | URL模式 | 正则表达式 | 示例 |
|--------|----------|---------|-----------|------|
| 1 | 首页 | `/` | `^/$` | `/` |
| 2 | 分类列表 | `/list{N}/` | `^/list([1-8])/$` | `/list1/` (玄幻) |
| 3 | 分类分页 | `/list{N}/{P}.html` | `^/list([1-8])/(\d+)\.html$` | `/list1/2.html` |
| 4 | 排行榜 | `/top/{T}_{C}_{P}.html` | `^/top/(week\|month\|all)_(\d)_(\d+)\.html$` | `/top/all_0_1.html` |
| 5 | 完本 | `/full/{C}_{P}.html` | `^/full/(\d)_(\d+)\.html$` | `/full/0_1.html` |
| 6 | 最新更新 | `/lastupdate/{P}.html` | `^/lastupdate/(\d+)\.html$` | `/lastupdate/1.html` |
| 7 | 搜索 | `/search.php` | `^/search\.php$` | `?q=关键词&p=1` |
| 8 | 小说详情 | `/{CID}/{BID}/` | `^/(\d+)/(\d+)/$` | `/84/84604/` |
| 9 | 章节阅读 | `/{CID}/{BID}/{CHID}.html` | `^/(\d+)/(\d+)/(\d+)\.html$` | `/84/84604/179260.html` |
| 10 | 章节分页 | `/{CID}/{BID}/{CHID}_{SP}.html` | `^/(\d+)/(\d+)/(\d+)_(\d+)\.html$` | `/84/84604/179260_2.html` |
| 11 | 章节列表分页 | `/{CID}/{BID}/index_{P}.html` | `^/(\d+)/(\d+)/index_(\d+)\.html$` | `/84/84604/index_2.html` |
| 12 | 登录 | `/login.php` | `^/login\.php$` | `/login.php` |
| 13 | Sitemap | `/sitemap.xml` | `^/sitemap\.xml$` | `/sitemap.xml` |

### 4.2 分类ID映射表

| 分类ID | 分类名称 | URL |
|--------|----------|-----|
| 1 | 玄幻 | `/list1/` |
| 2 | 武侠 | `/list2/` |
| 3 | 都市 | `/list3/` |
| 4 | 历史 | `/list4/` |
| 5 | 网游 | `/list5/` |
| 6 | 科幻 | `/list6/` |
| 7 | 言情 | `/list7/` |
| 8 | 其他 | `/list8/` |

### 4.3 页面类型体系

```
思路客页面类型体系
├── L1: 入口页面
│   ├── 首页 (/)
│   ├── 分类列表 (/list{N}/, /list{N}/{P}.html)
│   ├── 排行榜 (/top/{T}_{C}_{P}.html)
│   ├── 完本 (/full/{C}_{P}.html)
│   ├── 最新更新 (/lastupdate/{P}.html)
│   └── 搜索 (/search.php)
│
├── L2: 内容页面
│   ├── 小说详情 (/{CID}/{BID}/)
│   │   ├── 面包屑、封面、元信息
│   │   ├── 最新12章节
│   │   ├── 完整章节列表(分页/倒序)
│   │   └── 作者其他作品、新书推荐
│   └── 章节阅读 (/{CID}/{BID}/{CHID}.html)
│       ├── 字体/灯光/换手
│       ├── 章节导航
│       └── 章节内分页
│
├── L3: 功能页面
│   ├── 登录 (/login.php)
│   └── APP下载 (外部域名)
│
└── L4: SEO/机器页面
    ├── Sitemap索引 (/sitemap.xml)
    └── Sitemap子文件 (/book{N}.xml)
```

### 4.4 用户访问路径（数据流转）

```
【路径A】分类浏览
首页 → 分类导航 → 分类列表页 → 小说详情页 → 章节阅读页

【路径B】搜索直达
首页 → 搜索框 → 搜索结果页 → 小说详情页 → 章节阅读页

【路径C】排行榜发现
首页 → 排行入口 → 排行榜页 → 小说详情页 → 章节阅读页

【路径D】追更
首页/最新更新 → 小说详情页 → 最新章节阅读页

【路径E】作者聚合
小说详情页 → 作者名链接 → 作者搜索结果页 → 该作者其他作品

【路径F】深度阅读（章节内）
章节页 → 章节分页 → 下一章
```

### 4.5 后端技术推断

| 证据 | 推断 |
|------|------|
| `*.php` 文件 | PHP作为服务端语言 |
| URL重写规则 | Apache mod_rewrite 或 Nginx rewrite |
| 页面模板一致性 | PHP模板引擎或原生PHP include |
| 静态文件组织 | 传统Apache/Nginx + PHP-FPM部署 |

**推断的数据模型**：
```sql
books (小说表)
├── id INT PK          -- 小说ID
├── category_id INT FK -- 分类ID
├── title VARCHAR      -- 书名
├── author VARCHAR     -- 作者
├── status TINYINT     -- 状态(连载/完本)
├── intro TEXT         -- 简介
├── update_time DATETIME -- 更新时间
└── last_chapter_id INT -- 最新章节ID

chapters (章节表)
├── id INT PK          -- 章节ID
├── book_id INT FK     -- 小说ID
├── title VARCHAR      -- 章节标题
├── content LONGTEXT   -- 章节内容
└── sort_order INT     -- 排序
```

---

## 五、DOM结构与CSS选择器映射

### 5.1 公共组件（所有页面共享）

| 数据字段 | CSS选择器 | 备注 |
|---------|----------|------|
| Logo链接 | `header a.logo` | 文本"思路客" |
| 搜索表单 | `header form[action="/search.php"]` | method="get" |
| 搜索输入框 | `header input[name="q"]` | placeholder="书名、作者、拼音" |
| 搜索按钮 | `header button[type="submit"]` | |
| 导航容器 | `nav .container.nav` | |
| 当前激活项 | `nav .nav a.act` | class="act" |
| Footer | `#footer` | |
| 网站地图链接 | `#footer a[href="/sitemap.xml"]` | |

### 5.2 首页特有组件

| 数据字段 | CSS选择器 | 备注 |
|---------|----------|------|
| 推荐书籍容器 | `.recommend` | class="col-4 recommend" |
| 封面图 | `.recommend .pic img` | src: `/images/{cid}/{bid}/{bid}s.jpg` |
| 书名 | `.recommend h3 a` | |
| 作者 | `.recommend .info span:contains("作者：")` | |
| 状态 | `.recommend .info span:contains("状态：")` | |
| 最新章节 | `.recommend .info span a` | |
| 热门书籍行 | `.hot .col-12.col-md-6 dl` | dl > dt + dd结构 |

### 5.3 小说详情页特有组件

| 数据字段 | CSS选择器 | 备注 |
|---------|----------|------|
| 面包屑 | `.box > .title` | `思路客 > 分类 > 书名` |
| 封面图 | `.book_info img.img-thumbnail` | src: `/images/{cid}/{bid}/{bid}s.jpg` |
| 书名 | `.book_info h1` 或 `.info h1` | |
| 作者 | `.options li:contains("作者：") a` | 第一个li |
| 更新时间 | `.options li:contains("更新时间：")` | |
| 状态 | `.options li:contains("状态：")` | |
| 最新章节 | `.options li:contains("最新章节：") a` | |
| 加入书架 | `a[onclick^="addMark"]` | |
| 点击阅读 | `a[onclick="readbook()"]` | |
| 简介(PC端) | `#intro_pc` | 含"简介："前缀 |
| 简介(移动端) | `#intro_m .in` | JS从#intro_pc复制 |
| 作者其他作品 | `.info_other a` | |
| 最新12章节 | `.book_list:not(.book_list2) ul li a` | |
| 完整章节列表 | `.book_list2 ul li a` | 100章/页 |
| 章节分页容器 | `.pages .pagination` | |

### 5.4 搜索页/分类列表页特有组件

> **搜索页和分类列表页DOM结构完全一致**

| 数据字段 | CSS选择器 | 备注 |
|---------|----------|------|
| 搜索结果行 | `.hot .col-12.col-md-6 dl` | 每个dl一本书 |
| 封面图 | `.hot dl dt a img` | |
| 书名 | `.hot dl dd h3 a` | 搜索页带`[分类]`前缀 |
| 作者 | `.hot dl dd.book_other:contains("作者：") span` | |
| 状态 | `.hot dl dd.book_other:contains("状态：")` | |
| 更新时间 | `.hot dl dd.book_other:contains("更新时间：")` | |
| 最新章节 | `.hot dl dd.book_other:contains("最新章节：") a` | |
| 分页 | `.pages .pagination` | |

### 5.5 章节阅读页特有组件

| 数据字段 | CSS选择器 | 备注 |
|---------|----------|------|
| 章节标题 | `.box.single > h1` | 格式: `书名 第N节-《书名》` |
| 章节正文 | `article` 或 `article.font_max` | HTML5 article标签 |
| 上方导航 | `.box.single .nav-bottom:first-of-type` | |
| 上一章(上) | `a#prev1` | data属性含href |
| 下一章(上) | `a#next1` | data属性含href |
| 目录(上) | `.nav-bottom:first-of-type a[href$="/"]` | |
| 存书签(上) | `.nav-bottom:first-of-type a[onclick*="addMark"]` | |
| 下方导航 | `.box.single .nav-bottom:last-of-type` | |
| 上一章(下) | `a#prev` | |
| 下一章(下) | `a#next` | |
| 字体大 | `#font_max` | |
| 字体中 | `#font_middle` | |
| 字体小 | `#font_min` | |
| 关灯模式 | `#light` | |

---

## 六、参考代码对比与适配方案

### 6.1 结构差异对比表

| 配置字段 | 新笔趣阁 (xbiqugu.la) | 思路客 (ciluke.com) | 差异说明 |
|---------|----------------------|-------------------|---------|
| **base** | `http://www.xbiqugu.la` | `https://www.ciluke.com` | HTTPS协议 |
| **searchPath** | `/modules/article/waps.php` | `/search.php` | 路径更简洁 |
| **searchKeyName** | 默认 | `q` | 参数名为`q` |
| **searchMethod** | 默认GET | `get` | 均为GET |
| **searchResultRow** | `table.grid tr` | `.col-12.col-md-6 dl` | 表格→Bootstrap网格+定义列表 |
| **bookTitle** | `#info h1` | `.info h1` | ID选择器→类选择器 |
| **bookAuthor** | `#info p` | `.options li:first-child a` | p标签→li列表 |
| **bookIntro** | `#intro` | `#intro_pc` | 移动端/PC端双版本 |
| **bookCover** | `#fmimg img` | `.img-thumbnail` | Bootstrap缩略图类 |
| **chapterList** | `#list dd a` | `.book_list2 li a` | dl/dd→ul/li结构 |
| **chapterContent** | `#content` | `article` | HTML5 article标签 |
| **chapterNav** | `.bottem1 a, .bottem a, #footlink a, .link a` | `.nav-bottom a` | 多选择器→统一nav-bottom |

### 6.2 高风险适配项

| 风险项 | 等级 | 说明 |
|--------|------|------|
| **章节列表分页** | 🔴 高 | 完整章节列表分散在 `index_1.html`, `index_2.html`... 每页约100章，需遍历合并 |
| **正文分页** | 🟡 中 | 单章内容可能分多页（`179260.html` → `179260_2.html`），需递归抓取合并 |
| **书名含分类前缀** | 🟡 中 | 搜索结果书名格式为 `[网游]穿越斗破苍穹`，需正则提取 `^\[(.+?)\](.+)$` |
| **简介文本清洗** | 🟡 中 | `#intro_pc` 含"简介："前缀和底部推广文本，需清洗 |
| **移动端隐藏元素** | 🟢 低 | `d-none d-md-block` 在移动端隐藏，不影响PC端抓取 |

### 6.3 URL模式速查

```javascript
// 小说详情页
const bookUrl = `/${categoryId}/${bookId}/`;

// 章节阅读页
const chapterUrl = `/${categoryId}/${bookId}/${chapterId}.html`;

// 章节内容分页
const chapterSubUrl = `/${categoryId}/${bookId}/${chapterId}_${subPage}.html`;

// 章节列表分页
const chapterListUrl = `/${categoryId}/${bookId}/index_${page}.html`;

// 搜索
const searchUrl = `/search.php?q=${encodeURIComponent(keyword)}&p=${page}`;

// 封面图
const coverUrl = `/images/${categoryId}/${bookId}/${bookId}s.jpg`;
```

---

## 七、风险与注意事项

### 7.1 数据抓取注意事项

1. **搜索页书名带分类前缀**：搜索结果中的书名格式为 `[分类]书名`，需用正则 `^\[(.+?)\](.+)$` 提取纯书名
2. **简介清理**：`#intro_pc` 包含 `<strong>简介：</strong>` 前缀和底部推广文本（"您要是觉得《书名》还不错的话..."），需截断清洗
3. **章节分页**：部分章节过长会分页显示，URL格式为 `{chapterId}_{subPage}.html`（如 `179260_2.html`）
4. **章节导航边界**：上一章/下一章链接在首章/末章时可能指向书籍目录页（href以`/`结尾），需特殊处理
5. **章节列表双容器**：详情页存在两个 `.book_list` 容器：`.book_list`（最新12章）和 `.book_list.book_list2`（完整列表），需精确区分
6. **作者搜索链接**：作者名包含 `<a>` 链接到搜索页，需提取 `textContent` 而非 `href`

### 7.2 安全观察

| 风险点 | 描述 |
|--------|------|
| jQuery 1.11.1 | 存在已知XSS漏洞（CVE-2015-9251） |
| `document.write()` | user.js中使用，页面加载完成后调用可能导致内容清空 |
| 混淆广告脚本 | `addons.js` 和 `0x1a2b3c4d.js` 包含混淆代码，行为不透明 |
| 动态脚本注入 | `main.js` 动态注入 `/js/j1s2r3u4n5n6e7r.js`，文件名疑似伪装 |

### 7.3 性能观察

| 方面 | 评价 |
|------|------|
| 图片懒加载 | **无** — 首页和列表页大量图片同时加载 |
| CSS/JS缓存 | `main.css?v=5` 使用查询字符串控制缓存 |
| 冗余加载 | 所有页面都加载 `addons.js`（广告脚本） |

---

## 八、附录：可直接使用的SourceConfig配置

```typescript
{
  id: 'ciluke',
  name: '思路客',
  base: 'https://www.ciluke.com',
  domainAliases: ['www.ciluke.com', 'ciluke.com'],
  searchPath: '/search.php',
  searchKeyName: 'q',         // 搜索参数名: /search.php?q=关键词&p=页码
  searchMethod: 'get',
  selectors: {
    // 搜索结果行：Bootstrap网格 .col-12.col-md-6 内的 dl 结构
    // <dl>
    //   <dt><a><img src="/images/{cid}/{bid}/{bid}s.jpg"></a></dt>
    //   <dd><h3><a>[分类]书名</a></h3></dd>
    //   <dd class="book_other">作者：<span>作者名</span></dd>
    //   <dd class="book_other">状态：连载/完本</dd>
    //   <dd class="book_other">更新时间：MM-DD HH:MM:SS</dd>
    //   <dd class="book_other">最新章节：<a>章节名</a></dd>
    // </dl>
    searchResultRow: '.col-12.col-md-6 dl',

    // 书名：在 .info 容器内的 h1
    bookTitle: '.info h1',

    // 作者：.options 的第一个 li 中的 a 标签
    // <div class="options"><ul>
    //   <li>作者：<a href="/search.php?q=...">作者名</a></li>
    //   <li>更新时间：...</li>
    //   <li>状态：...</li>
    //   <li>最新章节：<a>...</a></li>
    // </ul></div>
    bookAuthor: '.options li:first-child a',

    // 简介：PC端使用 #intro_pc
    // <div id="intro_pc" class="intro d-none d-md-block">
    //   <strong>简介：</strong><br>内容...
    // </div>
    bookIntro: '#intro_pc',

    // 封面图：Bootstrap 的 img-thumbnail 类
    // 封面路径格式: /images/{categoryId}/{bookId}/{bookId}s.jpg
    bookCover: '.img-thumbnail',

    // 完整章节列表：在 .book_list.book_list2 内的 li > a
    // <div class="book_list book_list2"><ul class="row">
    //   <li class="col-md-3"><a href="/{cid}/{bid}/{chid}.html">章节名</a></li>
    // </ul></div>
    // 注意：章节列表有分页，每页约100章，URL格式: /{cid}/{bid}/index_{n}.html
    chapterList: '.book_list2 li a',

    // 章节列表备选选择器（降级方案）
    chapterFallbacks: [
      '.book_list li a',      // 最新12章节也用这个容器
      '.book_info a',         // 整个book_info区域内的所有链接
      '#list a',              // 传统列表ID（备用）
      '.catalog a',           // 目录类（备用）
      'ul.row li a',          // Bootstrap行列表中的链接
    ],

    // 正文内容：HTML5 <article> 标签
    // <article class="font_max">
    //   <br>&nbsp;&nbsp;&nbsp;&nbsp;第(1/3)页<br><br>&nbsp;&nbsp;&nbsp;&nbsp;
    //   正文内容...
    // </article>
    // 注意：正文中包含分页标记 "第(X/Y)页"，以及 &nbsp; 缩进，需要清理
    chapterContent: 'article',

    // 章节导航：nav-bottom 类内的 a 标签
    // 页面中有两个 .nav-bottom（顶部和底部），结构相同:
    // <div class="row nav-bottom">
    //   <div class="col-3"><a id="prev1">上一章</a></div>
    //   <div class="col-3"><a>目录</a></div>
    //   <div class="col-3"><a onclick="addMark(...)">存书签</a></div>
    //   <div class="col-3"><a id="next1">下一章</a></div>
    // </div>
    chapterNav: '.nav-bottom a',
  },
}
```

### 配套工具函数建议

```typescript
// 提取搜索书名中的分类前缀
function extractCategoryAndTitle(rawTitle: string): { category: string; title: string } {
  const match = rawTitle.match(/^\[(.+?)\](.+)$/);
  if (match) {
    return { category: match[1], title: match[2].trim() };
  }
  return { category: '', title: rawTitle.trim() };
}

// 清洗简介文本
function cleanIntro(introHtml: string): string {
  return introHtml
    .replace(/<strong>简介：<\/strong>/, '')
    .replace(/<br>您要是觉得《.+》还不错的话请不要忘记向您QQ群和微博微信里的朋友推荐哦！/, '')
    .trim();
}

// 生成章节列表分页URL
function getChapterListPageUrl(bookUrl: string, page: number): string {
  return page === 1 ? bookUrl : `${bookUrl}index_${page}.html`;
}

// 生成章节内容分页URL
function getChapterSubPageUrl(chapterUrl: string, subPage: number): string {
  return subPage === 1 ? chapterUrl : chapterUrl.replace('.html', `_${subPage}.html`);
}

// 判断是否为目录页链接（首章/末章时导航可能指向目录）
function isDirectoryUrl(href: string): boolean {
  return href.endsWith('/');
}
```

---

## 总结

思路客 (ciluke.com) 是一个技术架构清晰、SEO完善、数据抓取友好的传统小说阅读网站。与参考代码中的新笔趣阁相比，其主要差异在于：

1. **前端框架差异**：新笔趣阁使用自定义CSS，思路客使用Bootstrap 4.6.1标准化布局
2. **DOM结构差异**：新笔趣阁多用ID选择器（`#info`、`#list`），思路客多用类选择器（`.info`、`.book_list2`）
3. **搜索接口差异**：新笔趣阁搜索路径复杂（`/modules/article/waps.php`），思路客简洁（`/search.php?q=`）
4. **章节容器差异**：新笔趣阁用`dl > dd`，思路客用`ul > li`，更符合现代HTML语义

整体而言，思路客的**数据抓取友好度极高**，无反爬机制，纯服务端渲染HTML，CSS选择器稳定，非常适合作为小说数据源进行适配开发。

---

*本报告基于2026年4月28日的网站实际结构分析生成*
