# AI PPT 插件 · 开发 Todo

> 设计规范来源：`design.md`（贸易一部 王卉 模板，冷白底 + 深红 + 海军蓝）  
> 核心链路：用户输入 → AI 解析 JSON intent → WPS JSAPI 渲染

---

## 流程一：生成新内容

> 触发词：「生成一个 xxx」  
> 路径：AI 输出 JSON intent → `dispatchIntent()` → 对应 renderer → 插入当前幻灯片

### 已完成
- [x] 聊天 UI（流式、Stop 按钮、intent 占位符）
- [x] `intentParser.ts` —— `tryParseIntent` / `looksLikeIntent`
- [x] `tableRenderer.ts` —— 原生 WPS 表格，深蓝表头 + 斑马纹，直接 `cell.Shape.Fill` 写色
- [x] `chartRenderer.ts` —— 折线图 / 柱状图 / 条形图，多系列支持
- [x] `timelineRenderer.ts` —— 横向（节点上下交错）+ 垂直，同心圆节点（渐变轴线暂降级为纯色，见 BUGS.md #001）

### 待实现

#### 1-A  补全缺失的渲染器
- [ ] `swotRenderer.ts` —— 2×2 四象限布局，用 `AddShape(矩形)` 拼色块
- [ ] `comparisonRenderer.ts` —— 左右两列对比，带彩色竖条装饰
- [ ] `gridRenderer.ts` —— 无边框卡片网格（Grid / Modular Layout），见 design.md「卡片网格规范」

#### 1-A+  共用 UI 组件
- [x] `addModuleTitle(slide, text, left, top, availWidth, number?)` —— 见 design.md「模块标题规范」
  - 底图：`public/titlebg.png`（`AddPicture`，URL 由 `window.location` 推算，固定 150×60 pt）
  - 节号：微软雅黑 40pt 白色加粗，叠放在底图上居中；`number` 为空时留空，底图仍显示
  - 标题文字：微软雅黑 40pt 深蓝加粗，底图右侧 12pt 处另起文字框
  - 供 swot / comparison / grid 等渲染器复用

#### 1-B  为每个生成内容加标题栏 ✅
- [x] `addSlideTitle(slide, text)` —— 深蓝矩形（56pt）+ 白字 48pt + 左侧红色 4.5pt 竖条
- [x] `tableRenderer` / `chartRenderer` 已接入（chart 内部 HasTitle 改为 false）
- [ ] `swotRenderer` / `comparisonRenderer` 待实现后一并接入

#### 1-C  系统提示词补全
- [x] `timelineRenderer` 的 JSON schema 已在 `systemPrompt.ts` 中补充
- [ ] `systemPrompt.ts` 补充 `swot` / `comparison` 的 JSON schema 示例（当前标注为「即将支持」）

---

## 流程二：调整选中元素样式

> 触发词：「统一样式」「调整样式」「套用模板」  
> 路径：用户先在 PPT 里选中元素 → 输入指令 → 插件读选区 → 应用 design.md 样式

### 已完成
- [x] 2-A `selectionUtils.ts` —— `getSelectedShape()` + `initSelectionListener()`（WindowSelectionChange 缓存，type=0 不清除）
- [x] 2-B `RestyleIntent` 类型 + `systemPrompt.ts` 触发词（「统一样式」「调整样式」「套用模板样式」）
- [x] 2-C `styleUtils.ts` —— `applyTableStyle()` + `applyChartStyle()`（直接 `cell.Shape.Fill.Solid()` 写色，已验证）
- [x] 2-D `restyleRenderer.ts` —— 按 HasTable / HasChart 分派，不支持类型给出友好提示

### 待验证
- [ ] 流程二整体测试（选中图表后输入「统一样式」，验证图表配色也正确）

### 待实现：时间轴 restyle（设计方案已定）

时间轴由多个散形状组成，无法像 table/chart 那样靠 `HasTable`/`HasChart` 识别，需要特殊处理。

**方案：AlternativeText 存元数据 + 触发词不依赖选中**

1. `renderTimeline` 结尾，把原始数据写入 Group 的 `AlternativeText`：
   ```json
   {"intent":"timeline","layout":"horizontal","events":[...]}
   ```

2. 新增触发词（`systemPrompt.ts`）：「重新排列时间轴」「刷新时间轴样式」→ AI 输出
   `{ "intent": "restyle", "target": "timeline" }`

3. `restyleRenderer.ts` 处理 `target: 'timeline'` 时：
   - 遍历当前幻灯片所有 Shapes，找 `AlternativeText` 能解析为 timeline JSON 的 Group
   - 删掉该 Group，用原始数据重调 `renderTimeline`（样式和布局一步到位）
   - 不依赖用户手动选中，更可靠

**优点**：覆盖样式修改和内容修改；不需维护子形状遍历；用户体验自然。

---

## 流程三：全局 PPT 套用模板样式

> 触发词：「将整个 PPT 调整成模板样式」「全部统一格式」  
> 路径：AI 输出 `reformat_all` intent → 遍历所有 Slide → 按页面类型套用对应模板

### 已完成（正文页）
- [x] `reformatAllRenderer.ts` 正文页五步流程：背景底色、标题处理、内容缩放、装饰边框（SendToBack）、字体统一
- [x] `intentTypes.ts` 添加 `ReformatAllIntent`
- [x] `systemPrompt.ts` 补充触发词和 JSON schema

### 待实现：3-C  多页面类型模板 + 用户确认流程

**背景**：当前对所有幻灯片套用同一套正文模板，封面/结束页/目录页有专属设计需求。  
**核心设计**：先检测 → 用户确认/修正 → 再执行，LLM 负责解析修正意见并生成最终分配方案。

#### 交互流程

```
用户："帮我统一 PPT 样式"
  ↓
LLM → {"intent": "reformat_preview"}
  ↓
系统扫描所有幻灯片，关键词分类，输出到对话框：

  "检测到以下页面类型：
   • 第1页（封面）：「2024年度报告」
   • 第2页（目录）：含「目录」关键词
   • 第3-8页（正文）：普通内容页
   • 第9页（结束页）：含「谢谢」
   如有误判请告诉我，或直接回复「确认」开始套用。"
  ↓
用户："确认" 或 "第3页也是目录"
  ↓
LLM 结合上下文 → {"intent": "reformat_all", "assignments": {
  "1":"cover", "2":"toc", "3":"toc",
  "4-8":"content", "9":"content"
}}
  ↓
执行渲染
```

#### 页面类型识别策略（位置启发式 + 关键词）

| 优先级 | 条件 | 判定为 |
|--------|------|--------|
| 1 | 第 1 页 | cover |
| 2 | 最后 1 页 | end |
| 3 | 文字含「目录」/「CONTENTS」 | toc |
| 4 | 文字含「谢谢」/「Thank You」/「THANKS」 | end |
| 5 | 其余 | content |

#### 各页面类型的模板差异

| | 封面 cover | 目录 toc | 结束页 end | 正文 content |
|---|---|---|---|---|
| 背景色带 | 左右各半（同正文） | 左窄条约 1/4 宽 | 左右各半 | 左右各半 |
| module_title 条 | 不加 | 可选 | 不加 | 加 |
| 内容缩放 | 不做 | 右侧 3/4 区域 | 不做 | 做 |
| 字体统一 | 做 | 做 | 做 | 做 |

#### 需要新增/修改的内容

- [x] `intentTypes.ts`：新增 `ReformatPreviewIntent`、`PageType`；`ReformatAllIntent` 增加可选 `assignments?: Record<string, PageType>`
- [x] `reformatAllRenderer.ts`：导出 `classifySlide()`（位置+关键词）、`getSlideText()`；`reformatAll()` 按 assignments 分派 cover/end（只套框+字体）或 content/toc（完整五步）
- [x] 新增 `reformatPreviewRenderer.ts`：扫描分类、连续正文页合并区间、返回确认文字（不修改 PPT）
- [x] `systemPrompt.ts`：两步流程——触发词→`reformat_preview`，用户确认→`reformat_all`（含 assignments 说明）
- [x] `renderers/index.ts`：注册 `reformat_preview` 分派，`reformat_all` 传递 assignments

---

## 开发顺序

```
当前 → 3-C（多页面类型模板 + 确认流程）
     → 1-A（swot / comparison renderer）
     → 1-C（systemPrompt 补充新 intent schema）
     → 2-E（时间轴 restyle）
```
