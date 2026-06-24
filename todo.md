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

### 待实现

#### 1-A  补全缺失的渲染器
- [x] `timelineRenderer.ts` —— 横向（节点上下交错）+ 垂直，同心圆节点（渐变轴线暂降级为纯色，见 BUGS.md #001）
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
- [ ] `swotRenderer` / `timelineRenderer` / `comparisonRenderer` 待实现后一并接入

#### 1-C  系统提示词补全
- [ ] 在 `systemPrompt.ts` 中补充 `swot` / `timeline` / `comparison` 的 JSON schema 示例

#### 1-D  ✅ 已验证
- [x] Flow 1 生成表格后 UI 正常显示「✓ 数据表格 已插入当前幻灯片」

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
> 路径：AI 输出 `reformat_all` intent → 遍历所有 Slide 所有 Shape → 逐一应用样式

### 已完成
- [x] 共用工具函数（`applyTableStyle` / `applyChartStyle`）已由流程二完成，直接复用

### 待实现

#### 3-A  新增 intent 类型
- [x] `intentTypes.ts` 添加 `ReformatAllIntent { intent: 'reformat_all' }`
- [ ] `systemPrompt.ts` 补充触发词（「将整个 PPT 调整成模板样式」「全部统一格式」）

#### 3-B  `reformatAllRenderer.ts` — 设计方案

参考图：bg.png（海军蓝 + 红色分栏边框，浅灰内容区，内容区带立体阴影）

每张幻灯片依次执行以下四步：

**① 背景底色**
```
slide.Background.Fill.Solid()
slide.Background.Fill.ForeColor.RGB = Colors.pageBg  // #F0F0F0，浅灰底
```

**② 装饰边框（3 个矩形，SendToBack）**

读取实际尺寸（用户是 16:9，不能硬编码）：
```
W = app.ActivePresentation.PageSetup.SlideWidth   // 运行时读，如 960pt
H = app.ActivePresentation.PageSetup.SlideHeight  // 540pt
midX   = W / 2
BORDER = 20   // 四边色带统一宽度（pt），上下左右保持一致
```

原理：左半 navy 矩形 + 右半 red 矩形铺满全幅，再将浅灰内容矩形叠于其上，形成四边等宽色带；内容矩形与背景同色，阴影是唯一的视觉分隔。

| 形状 | 说明 | left | top | width | height |
|------|------|------|-----|-------|--------|
| 左半 navy | 左侧深蓝底 | 0 | 0 | midX | H |
| 右半 red | 右侧红色底 | midX | 0 | W−midX | H |
| 内容区矩形 | 浅灰面板，四边留 BORDER | BORDER | BORDER | W−2×BORDER | H−2×BORDER |

全部 `hideLine` + `Fill.Solid()` + 颜色 + `ZOrder(ppSendToBack=1)`

**内容区矩形阴影（立体效果）**：

内容区矩形与幻灯片背景同为浅灰（`#F0F0F0`），但作为独立形状可附加阴影。阴影四周对称扩散，在浅灰面板与彩色色带之间形成自然过渡，产生「悬浮面板」立体感。
```
rect.Fill.ForeColor.RGB = Colors.pageBg  // #F0F0F0，与背景同色
rect.Shadow.Visible = msoTrue
rect.Shadow.OffsetX = 0           // 对称扩散，无方向偏移
rect.Shadow.OffsetY = 0
rect.Shadow.Blur = 12             // 扩散半径 ~12 pt
rect.Shadow.ForeColor.RGB = 0x000000
rect.Shadow.Transparency = 0.55  // ~45% 不透明黑色
```

幂等处理：将 3 个矩形 Group 后，在 Group 的 `AlternativeText` 写 `"rf_frame"`，跑前先检查是否已存在，避免重复叠加。

**③ 标题样式**

优先读 `slide.Shapes.Placeholders` 中 type=1（ppPlaceholderTitle）的文字；若无 Placeholder，取上半区最大字号文本框。

处理：
- 取出标题文字
- 将原 Placeholder 设为 `Visible=0`（隐藏，不删）
- 用 `addSlideTitle(slide, text)` 在原位添加深蓝矩形+白字标题栏（复用流程一已实现的函数）

**④ 正文字体统一**

遍历所有可见 TextFrame，仅统一字体族（不改字号，避免破坏用户排版）：
```
tr.Font.Name = '微软雅黑'
```
英文数字部分通过 PPT 主题字体自动映射 Arial，无需单独设置。

**进度与反馈**

每处理完一页调用传入的 `onProgress(i, total)` 回调，由 UI 显示「第 x / N 页…」。
处理完成后汇总返回「已套用 N 页模板样式」。

**异常策略**：每页用 try-catch 包裹，单页失败不中断全局，失败页号汇总到结尾提示。

---

## 开发顺序

```
当前 → 1-A（swot / timeline / comparison renderer）
     → 1-C（systemPrompt 补充新 intent）
     → 3-A/B（Flow 3，成本低，复用 applyTableStyle/ChartStyle）
```
