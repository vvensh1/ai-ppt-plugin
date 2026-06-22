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
- [x] `tableRenderer.ts` —— 原生 WPS 表格，深蓝表头 + 斑马纹，来自 `theme.ts`
- [x] `chartRenderer.ts` —— 折线图 / 柱状图 / 条形图，多系列支持

### 待实现

#### 1-A  补全缺失的渲染器
- [ ] `swotRenderer.ts` —— 2×2 四象限布局，用 `AddShape(矩形)` 拼色块，四色来自 `Colors`
- [ ] `timelineRenderer.ts` —— 横轴时间线，节点圆 + 连接线 + 事件标注
- [ ] `comparisonRenderer.ts` —— 左右两列对比，带彩色竖条装饰

#### 1-B  为每个生成内容加标题栏
- [ ] 封装 `addSlideTitle(slide, text)` 工具函数  
  - 深海军蓝矩形（`#001D58`）铺满顶部，高度 ~56 pt  
  - 白色加粗文字，48 pt，垂直居中  
  - 左侧红色竖线装饰（`#C00000`，4.5 pt）  
- [ ] 所有 renderer（table / chart / swot / timeline / comparison）调用该函数

#### 1-C  系统提示词补全
- [ ] 在 `systemPrompt.ts` 中补充 `swot` / `timeline` / `comparison` 的 JSON schema 示例

---

## 流程二：调整选中元素样式

> 触发词：「统一样式」「调整样式」「套用模板」（作用于当前选中的 shape）  
> 路径：用户先在 PPT 里选中元素 → 在 AI 输入框输入指令 → 插件读取选区 → 应用 design.md 样式

### 已完成
- [x] 无（全新流程）

### 待实现

#### 2-A  读取 WPS 当前选区
- [ ] 封装 `getSelectedShape(): Wpp.Shape | null`  
  - 读 `app.ActiveWindow.Selection.ShapeRange`  
  - 无选区时返回 `null` 并提示用户先选中元素

#### 2-B  新增 `restyle` intent 类型
- [ ] 在 `intentTypes.ts` 中添加 `RestyleIntent`  
  ```ts
  interface RestyleIntent {
    intent: 'restyle';
    target: 'selection'; // 固定，后续可扩展
  }
  ```
- [ ] 在 `systemPrompt.ts` 中说明何时输出该 intent

#### 2-C  实现样式应用工具函数（供流程二、三共用）
- [ ] `applyTableStyle(shape: Wpp.Shape)` —— 对已有表格应用 design.md 规范  
  - 关闭 WPS 内置主题特效（FirstRow / HorizBanding 等）  
  - 表头行 → 深蓝背景白字，14 pt 加粗  
  - 数据行 → 斑马纹，11 pt  
  - 所有单元格加细边框（`#3399FF`，0.25 pt）
- [ ] `applyChartStyle(shape: Wpp.Shape)` —— 对已有图表应用 design.md 配色  
  - 按顺序设置 series 颜色：`#C00000` → `#001D58` → `#005390` → …  
  - 折线图线宽 2.25 pt；柱/条形图设填充色  
  - 图表标题：36 pt 加粗，`#001D58`

#### 2-D  `restyleRenderer.ts`
- [ ] 读取选中 shape，判断类型（HasTable / HasChart / TextFrame）  
- [ ] 分派到对应的 `applyXxxStyle()` 函数  
- [ ] 不支持的类型给出友好提示

---

## 流程三：全局 PPT 套用模板样式

> 触发词：「将整个 PPT 调整成模板样式」「全部统一格式」  
> 路径：AI 输出 `reformat_all` intent → 遍历所有 Slide 所有 Shape → 逐一应用样式

### 已完成
- [x] 无（全新流程）

### 待实现

#### 3-A  新增 `reformat_all` intent 类型
- [ ] 在 `intentTypes.ts` 中添加 `ReformatAllIntent`  
  ```ts
  interface ReformatAllIntent {
    intent: 'reformat_all';
  }
  ```
- [ ] 在 `systemPrompt.ts` 中说明触发条件

#### 3-B  `reformatAllRenderer.ts`
- [ ] 遍历 `ActivePresentation.Slides`（共 N 页）
- [ ] 每页遍历 `slide.Shapes`，按类型分派：
  - 含 Table → `applyTableStyle(shape)`
  - 含 Chart → `applyChartStyle(shape)`
  - 标题文本框 → 字体 / 字号 / 颜色对齐 design.md 规范
  - 正文文本框 → 28 pt，`#000000`
- [ ] 进度反馈：每处理完一页更新 UI「✓ 第 x / N 页…」
- [ ] 完成后汇总：「已调整 N 页，修改了 M 处元素」

#### 3-C  共用工具（来自流程二）
- [ ] `applyTableStyle` 和 `applyChartStyle` 直接复用，无需重复实现

---

## 共用基础设施

| 任务 | 说明 | 被哪些流程用 |
|------|------|------------|
| `addSlideTitle(slide, text)` | 标题栏 shape | 流程一 |
| `applyTableStyle(shape)` | 表格样式刷新 | 流程二、三 |
| `applyChartStyle(shape)` | 图表配色刷新 | 流程二、三 |
| `getSelectedShape()` | 读取 WPS 选区 | 流程二 |
| `systemPrompt.ts` 更新 | 补充所有新 intent schema | 全部 |

---

## 开发顺序建议

```
流程一 1-C (提示词) → 1-A (swot/timeline/comparison renderer) → 1-B (标题栏)
    ↓
流程二 2-C (applyTableStyle / applyChartStyle) → 2-A (getSelectedShape) → 2-B/D
    ↓
流程三 3-A/B (直接复用 2-C 的工具函数，成本最低)
```

> 流程二的样式函数是整个项目的基石，建议优先做扎实，流程三几乎白送。
