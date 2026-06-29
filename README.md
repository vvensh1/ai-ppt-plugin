# AI PPT Plugin — 项目交接文档

> WPS Office AI 演示文稿智能助手插件

---

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [架构设计](#3-架构设计)
4. [目录结构](#4-目录结构)
5. [核心功能模块](#5-核心功能模块)
6. [数据流与渲染管线](#6-数据流与渲染管线)
7. [企业视觉规范](#7-企业视觉规范)
8. [环境搭建与运行](#8-环境搭建与运行)
9. [构建与部署](#9-构建与部署)
10. [开发现状与待办](#10-开发现状与待办)
11. [已知问题](#11-已知问题)
12. [关键注意事项](#12-关键注意事项)

---

## 1. 项目概述

本项目是一款运行在 **WPS Office（金山演示）** 内的 AI 侧边栏插件。用户在 WPS 演示文稿中打开侧边栏，通过自然语言与 AI 对话，AI 直接在当前幻灯片上执行操作——生成表格、插入图表、创建时间线、统一全局样式等。

**核心价值**：让非设计人员也能快速生成符合企业视觉规范的专业幻灯片内容，减少重复性排版工作。

**AI 模型**：私有化部署的 DeepSeek（本地局域网），数据不出企业网络。

---

## 2. 技术栈

| 层级 | 技术 |
|------|------|
| UI 框架 | React 16 + TypeScript |
| 状态管理 | Redux 4 |
| 路由 | React Router 5 |
| 构建工具 | Vite 5.3 |
| 后端网关 | Node.js + Express |
| HTTP 客户端 | Axios |
| 宿主平台 | WPS Office JS 插件（仅 Windows） |
| AI 模型 | DeepSeek-V4-Flash（Ollama 本地部署） |

---

## 3. 架构设计

系统分为三层：

```
┌─────────────────────────────────────────────────────┐
│              WPS Office 宿主应用                     │
│  ┌─────────────┐  ┌────────────┐  ┌──────────────┐ │
│  │  Ribbon 页  │  │  Dialog 页 │  │ Taskpane 侧栏│ │
│  └─────────────┘  └────────────┘  └──────┬───────┘ │
│                                          │ WPS JS API │
│                                    [渲染到幻灯片]    │
└──────────────────────────────────────────┼──────────┘
                                           │
                              React UI (localhost:3889)
                                           │ HTTP Streaming
┌──────────────────────────────────────────▼──────────┐
│              本地 AI 网关（可选）                    │
│         Node.js/Express  port:3001                  │
│     JSON 校验 / 提示词模板 / 多轮对话管理           │
└──────────────────────────────────────────┬──────────┘
                                           │ OpenAI-compatible API
┌──────────────────────────────────────────▼──────────┐
│              本地 LLM 引擎                           │
│    Ollama + DeepSeek   192.168.191.153:8000         │
└─────────────────────────────────────────────────────┘
```

**说明**：
- 前端 React UI 直接调用 LLM 接口（流式输出）。Express 网关目前仅用于部分需要服务端校验的场景（如 SWOT），未来可扩展为统一代理。
- WPS API 只能在 WPS 宿主内调用，开发时可通过 WPS 开发者工具加载插件。

---

## 4. 目录结构

```
ai-ppt-plugin/
├── src/
│   ├── index.tsx                  # React 入口，挂载 Redux store + Router
│   ├── components/
│   │   └── taskpane.tsx           # 主聊天 UI（7000+ 行，核心组件）
│   ├── js/
│   │   ├── theme.ts               # 企业设计 Token（颜色、字号、尺寸）
│   │   ├── intentTypes.ts         # 所有 Intent 的 TypeScript 类型定义
│   │   ├── intentParser.ts        # 从 LLM 输出中提取 JSON Intent
│   │   ├── apiClient.ts           # 流式调用 LLM（chatStream）
│   │   ├── systemPrompt.ts        # 发给 LLM 的系统提示词
│   │   └── renderers/
│   │       ├── index.ts           # Intent 分发路由
│   │       ├── tableRenderer.ts   # 渲染原生 WPS 表格
│   │       ├── chartRenderer.ts   # 渲染图表（折线/柱状/条形）
│   │       ├── timelineRenderer.ts# 渲染时间线（横/纵布局）
│   │       ├── reformatAllRenderer.ts  # 全局样式统一（5步流程）
│   │       ├── reformatPreviewRenderer.ts # 幻灯片类型预检测
│   │       ├── restyleRenderer.ts # 对选中对象应用样式
│   │       └── styleUtils.ts      # 共享样式工具函数
│   ├── actions/                   # Redux Actions
│   └── reducers/                  # Redux Reducers
├── server/
│   ├── index.js                   # Express 网关入口
│   └── promptTemplates.js         # SWOT 等特殊提示词模板
├── public/
│   └── titlebg.png                # 模块标题背景图（梯形蓝色装饰）
├── dist/                          # 构建产物（WPS 加载此目录）
├── manifest.xml                   # WPS 插件声明文件
├── index.html                     # HTML 模板
├── vite.config.js                 # Vite 配置
├── tsconfig.json                  # TypeScript 配置
├── design.md                      # 企业视觉规范详细文档
├── projectPlan.md                 # 产品规划与架构说明
├── todo.md                        # 任务清单与完成状态
└── BUGS.md                        # 已知 Bug 记录
```

---

## 5. 核心功能模块

### 5.1 聊天 UI（`src/components/taskpane.tsx`）

侧边栏的主界面，包含：
- 消息历史列表（用户消息 + AI 回复，支持 Markdown 渲染）
- 流式输出显示（逐字回显，"⏳ 生成中…"占位符）
- 预设快捷按钮（统一PPT样式 / 生成表格 / 插入图表 / 时间线等）
- 发送 / 停止按钮（AbortController 取消正在生成的请求）
- 错误提示面板

### 5.2 Intent 系统（`src/js/intentTypes.ts` + `intentParser.ts`）

AI 与渲染器之间的"合同"。LLM 必须输出符合以下 JSON 结构的 Intent，渲染器不处理自由文本：

| Intent 类型 | 触发场景 | 关键字段 |
|------------|---------|---------|
| `table` | 生成数据表格 | `title`, `data.headers`, `data.rows` |
| `chart` | 插入图表 | `subtype`(line/column/bar), `title`, `series[]` |
| `timeline` | 创建时间线 | `events[]`, `layout`(horizontal/vertical) |
| `restyle` | 美化选中对象 | `target`(table/chart) |
| `reformat_preview` | 全局样式预检 | 返回每页类型分类 |
| `reformat_all` | 全局样式统一 | `assignments[]`（各页类型） |

**解析流程**：`tryParseIntent()` 严格校验 JSON；`looksLikeIntent()` 在流式传输中判断是否包含 Intent（决定是否显示"即将执行操作"提示）。

### 5.3 LLM 客户端（`src/js/apiClient.ts`）

```
chatStream(messages, onChunk, signal)
  → POST http://192.168.191.153:8000/v1/chat/completions
  → OpenAI-compatible streaming (Server-Sent Events)
  → 每个 delta 累积 fullText 后回调 onChunk(fullText)
```

- temperature: 0.7，max_tokens: 2048
- 支持 AbortController（用户点"停止"时终止请求）

### 5.4 渲染器（`src/js/renderers/`）

每个渲染器直接调用 WPS JS API 操作幻灯片：

**tableRenderer**
- `Shapes.AddTable(rows, cols, left, top, width, height)`
- 设置表头（navy 背景 + 白色文字 + 居中）
- 奇偶行斑马纹（#F6F8F8 / #FFFFFF）
- 所有单元格边框为 0.75pt 线

**chartRenderer**
- `Shapes.AddChart(subtype, left, top, width, height)`
- 绑定 Excel 数据（`ChartData.Activate()` + 写入 workbook）
- 按品牌色序列设置 Series 填充色

**timelineRenderer**
- 纯 Shape 绘制（圆形节点 + 连接线 + 文本框）
- 横向：节点等距横排，偶数标签在上/奇数在下
- 纵向：节点等距竖排，日期左对齐，事件右对齐
- 节点数据序列化到 `AlternativeText`（供 restyle 二次读取）

**reformatAllRenderer**（5步流程）
1. 遍历所有幻灯片，按 `assignments` 中的类型分类（封面/目录/内容/结束）
2. 删除原有背景装饰 Shape
3. 绘制左侧 navy 竖条 + 右侧 red 竖条（20pt 宽）
4. 统一字体（微软雅黑，按层级设置字号）
5. 封面/目录/结束页特殊处理（全幅色块、大号标题等）

**styleUtils**
- `addModuleTitle(slide, text, left, top, width, number?)` — 标准章节标题（梯形背景图 + 序号 + 文字）
- `setCellStyle(cell, options)` — 统一设置单元格填充/字体/边框
- `toWpsRgb(hex)` — CSS 十六进制转 WPS RGB 整数

### 5.5 设计 Token（`src/js/theme.ts`）

所有样式常量的唯一来源，禁止在渲染器中硬编码颜色/字号：

```typescript
Colors.accent      // #C00000（红）
Colors.navy        // #001D58（深蓝）
Colors.pageBg      // #F0F0F0（页面背景灰）
FontSize.slideTitle // 48pt
FontSize.body       // 28pt
FontSize.cell       // 11pt
SlideSize.width     // 720pt（10英寸）
SlideSize.height    // 540pt（7.5英寸，4:3）
toWpsRgb(hex)       // 工具函数
```

---

## 6. 数据流与渲染管线

以"生成销售数据表格"为例：

```
用户输入 "生成一个销售表，3列5行"
    │
    ▼
taskpane.tsx: sendText()
    │  构建 messages 数组（含 systemPrompt）
    ▼
apiClient.ts: chatStream()
    │  流式请求 LLM，逐块回调
    ▼
taskpane.tsx: onChunk(text)
    │  更新消息气泡显示
    │  looksLikeIntent(text) → 检测是否含 JSON
    ▼
intentParser.ts: tryParseIntent(text)
    │  JSON.parse + 类型校验
    │  返回 TableIntent | null
    ▼
renderers/index.ts: dispatchIntent(intent)
    │  switch(intent.type) → tableRenderer
    ▼
tableRenderer.ts: renderTable(data, slide, title)
    │  WPS API: Shapes.AddTable(...)
    │  逐单元格设置样式
    ▼
WPS 画布：表格出现在当前幻灯片
```

---

## 7. 企业视觉规范

详见 `design.md`，核心要点：

### 颜色

| 用途 | 色值 |
|------|------|
| 强调色（红） | `#C00000` |
| 结构色（深蓝） | `#001D58` |
| 页面背景 | `#F0F0F0` |
| 表头背景 | `#001D58`（白字） |
| 表格斑马纹 | `#F6F8F8` / `#FFFFFF` |

### 字体

- 中文：微软雅黑 / 思源黑体 SC
- 幻灯片标题：48pt
- 正文：28pt
- 表格单元格：11pt

### 幻灯片布局

```
┌────[20pt navy]────────────────[20pt red]────┐
│  ┌────────────────────────────────────────┐  │
│  │ 标题栏（top:25pt, height:60pt）        │  │
│  ├────────────────────────────────────────┤  │
│  │ 内容区（top:90pt, height=幻灯片高-110）│  │
│  └────────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

---

## 8. 环境搭建与运行

### 前置要求

- Node.js 18+
- WPS Office（Windows）已安装并配置开发者模式
- Ollama 服务运行在 `192.168.191.153:8000`，加载 DeepSeek-V4-Flash 模型

### 步骤

```bash
# 1. 安装依赖
npm install

# 2. 启动前端开发服务器（端口 3889）
npm run dev

# 3.（可选）启动 Express 网关（端口 3001）
npm run dev:server

# 4. 在 WPS 中加载插件
#    WPS 开发者工具 → 加载插件 → 指向 manifest.xml
#    或将 dist/ 产物部署到局域网，通过 jsplugins.xml 自动加载
```

### 环境变量（`.env`）

```
LLM_BASE_URL=http://192.168.191.153:8000
LLM_MODEL=deepseek-v4-flash
GATEWAY_PORT=3001
```

---

## 9. 构建与部署

```bash
# 构建前端产物
npm run build
# 输出到 dist/，vite.config.js 中 base 为 "./"（相对路径）
```

### 部署方式

**局域网热更新（推荐开发期）**：
- 将 `dist/` 发布到内网 Nginx/IIS，如 `http://192.168.x.x/ai-ppt/`
- 在 `jsplugins.xml` 中配置插件地址，WPS 启动时自动拉取最新版本

**离线安装包**：
- `wpsjs publish` → 生成 `.7z`
- Inno Setup 打包为 `.exe`
- 静默安装到 `%appdata%\Kingsoft\wps\addons\pool\`

---

## 10. 开发现状与待办

### 已完成 ✅

- [x] 聊天 UI（流式输出 + 停止按钮）
- [x] Intent 解析器（JSON 检测 + 类型校验）
- [x] 表格渲染（原生 WPS 表格，含样式）
- [x] 图表渲染（折线 / 柱状 / 条形，多 Series）
- [x] 时间线渲染（横向 / 纵向两种布局）
- [x] 全局样式预检（幻灯片类型分类）
- [x] 全局样式统一（背景、边框、字体全套）
- [x] 选中对象样式化（表格/图表）
- [x] 设计 Token 常量（theme.ts）

### 待开发 🚧

- [ ] SWOT 分析渲染器（2×2 象限卡片）
- [ ] 对比图渲染器（左右对比布局）
- [ ] 模块化网格布局渲染器（卡片马赛克）
- [ ] 时间线样式化（读取 AlternativeText 元数据后重渲染）
- [ ] 多模型支持（目前硬编码 DeepSeek）
- [ ] 错误边界与优雅降级

---

## 11. 已知问题

| 编号 | 文件 | 描述 | 状态 |
|------|------|------|------|
| BUG-001 | `timelineRenderer.ts` | 渐变填充（navy→red）无效，WPS JS API 不支持 `TwoColorGradient`，已降级为纯色 navy | 已绕过 |

详见 `BUGS.md`。

---

## 12. 关键注意事项

### WPS API 特殊性

1. **MsoTriState**：WPS JS API 中布尔值需用 `wps.Enum.msoTrue` / `wps.Enum.msoFalse`，不能直接用 `true/false`。
2. **TypedIDispatch 转型**：部分 API 返回通用对象，需要通过特定属性访问才能转成具体类型（如 Shape → Table）。
3. **Series 命名空间**：图表 Series 相关 API 路径与 Office VBA 有差异，需参考 WPS 开发文档。
4. **TaskPane URL**：插件 Taskpane URL 构建需注意相对路径，`vite.config.js` 的 `base: "./"` 至关重要。
5. **模板字符串**：WPS JS 插件环境对 ES6 模板字符串（反引号）支持良好，可正常使用。

### AI 输出约束

- 系统提示词（`systemPrompt.ts`）严格要求：普通对话返回 Markdown，功能操作**只**返回 JSON Intent，不得混合输出。
- `tryParseIntent()` 是严格解析，失败返回 `null`；`looksLikeIntent()` 是宽松检测，用于流式预判。

### 样式一致性

- **所有颜色和字号必须从 `theme.ts` 引用**，不得在渲染器中硬编码。
- 模块标题（章节头）统一用 `addModuleTitle()` 函数 + `titlebg.png` 背景图，不得自行绘制。

---

*文档生成于 2026-06-29*
