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

---

## 流程三：全局 PPT 套用模板样式

> 触发词：「将整个 PPT 调整成模板样式」「全部统一格式」  
> 路径：AI 输出 `reformat_all` intent → 遍历所有 Slide 所有 Shape → 逐一应用样式

### 已完成
- [x] 共用工具函数（`applyTableStyle` / `applyChartStyle`）已由流程二完成，直接复用

### 待实现

#### 3-A  新增 `reformat_all` intent 类型
- [ ] `intentTypes.ts` 中添加 `ReformatAllIntent { intent: 'reformat_all' }`
- [ ] `systemPrompt.ts` 中说明触发条件

#### 3-B  `reformatAllRenderer.ts`
- [ ] 遍历 `ActivePresentation.Slides`，每页遍历 `slide.Shapes`
- [ ] 按类型分派：HasTable → `applyTableStyle`，HasChart → `applyChartStyle`
- [ ] 进度反馈：每页处理完更新 UI「第 x / N 页…」
- [ ] 完成后汇总「已调整 N 页，修改了 M 处」

---

## 开发顺序

```
当前 → 1-A（swot / timeline / comparison renderer）
     → 1-C（systemPrompt 补充新 intent）
     → 3-A/B（Flow 3，成本低，复用 applyTableStyle/ChartStyle）
```
