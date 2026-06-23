# 已知问题记录

---

## [BUG-001] 时间轴渐变轴线不生效，显示为纯色

**状态**：待解决  
**文件**：`src/js/renderers/timelineRenderer.ts` → `addGradientAxis()`

### 现象

时间轴渲染成功，节点、文字、箭头都正常出现，但轴线应为「深蓝 → 红色」的渐变效果，实际渲染出来是纯蓝/海军蓝色，无渐变。

### 已确认的事实

- WPS 桌面端 JS API 类型声明（`wpp-jsapi-declare/lib.wpp.d.ts`）中存在 `FillFormat.TwoColorGradient(Style, Variant)`，说明 API 本身有定义。
- WPS WebOffice 在线文档（solution.wps.cn）的 `FillFormat` 只记录了 `BackColor`、`ForeColor`、`Transparency`、`Type`、`Visible`，**没有记录任何渐变方法**。
- VBA 官方文档示例顺序：先设 `ForeColor.RGB` / `BackColor.RGB`，再调 `TwoColorGradient`。已按此顺序修改，仍无效。
- `GradientStops.Insert()` 在 `TwoColorGradient` 之后调用会抛异常（两色渐变不支持追加停止点），触发 catch 降级为纯色——已移除此调用，但渐变仍不生效。

### 已尝试的方案（均无效）

1. `TwoColorGradient` 先调、再设颜色（原始顺序）
2. 先设颜色、再调 `TwoColorGradient`（VBA 文档顺序，当前代码状态）
3. 在 `TwoColorGradient` 之后额外用 `GradientStops.Insert` 追加中间色（会抛异常）
4. 设置 `fill.Visible = true`（已移除，无用）

### 当前代码（`addGradientAxis` 核心部分）

```typescript
try {
  // 按 VBA 文档顺序：先设颜色，再调 TwoColorGradient
  s.Fill.ForeColor.RGB = Colors.navy;
  s.Fill.BackColor.RGB = Colors.accent;
  s.Fill.TwoColorGradient(gradientStyle as unknown as Kso.MsoGradientStyle, 1);
} catch {
  // 降级：纯色海军蓝（当前实际结果）
  try { s.Fill.Solid(); s.Fill.ForeColor.RGB = Colors.navy; } catch {}
}
```

### 可能的方向（待验证）

- `TwoColorGradient` 在 WPS 桌面 JS API 中是否实际可用（类型有定义不等于运行时有效）。
- 改用 `OneColorGradient` 尝试单色渐变效果。
- 用多个透明度渐变的矩形叠加来模拟渐变（纯 `Solid()` 方案）。
- 查阅 WPS 桌面端 JS 插件开发社区/论坛是否有渐变填充的实际可用案例。
- WPS JS API 中是否需要先调 `PresetGradient` 或 `UserDefinedGradient` 初始化渐变类型。

### 临时处理

目前 catch 块保底显示纯色海军蓝，时间轴功能本身可正常使用，只是视觉效果打折。
