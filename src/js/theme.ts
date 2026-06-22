/**
 * 企业模板设计规范
 * 来源：贸易一部 王卉.pptx（一等奖模板，主题名：自定义301）
 * 风格：冷白底 + 深红强调 + 海军蓝结构，商务报告风
 *
 * 将 CSS #RRGGBB 转为 WPS Office RGB 整数
 * Office 内部存储顺序：R + G*256 + B*65536
 */
export function toWpsRgb(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 0xff;
  const g = (n >> 8)  & 0xff;
  const b =  n        & 0xff;
  return r + g * 256 + b * 65536;
}

// ── 色彩系统 ─────────────────────────────────────────────
export const Colors = {
  // 背景
  pageBg:     toWpsRgb('#F0F0F0'), // 页面底色（scheme lt2，极浅灰）
  cardBg:     toWpsRgb('#F6F8F8'), // 卡片/装饰底色（略白带蓝，用于图表装饰格）

  // 强调色（红系）
  accent:     toWpsRgb('#C00000'), // 主红：KPI大数字、色块标记、分节强调
  accentAlt:  toWpsRgb('#BB0000'), // 红变体：与 accent 交替使用

  // 结构色（蓝系）
  navy:       toWpsRgb('#001D58'), // 深海军蓝：标题栏矩形、粗分隔线、一级标题文字
  navyDark:   toWpsRgb('#002060'), // 深蓝变体：左侧竖条装饰
  navyLight:  toWpsRgb('#005390'), // 辅助蓝：次级强调

  // 文字
  textMain:   toWpsRgb('#000000'), // 正文、标注（黑）
  textInvert: toWpsRgb('#FFFFFF'), // 深色背景上的文字（白）

  // 表格专用
  headerBg:   toWpsRgb('#001D58'), // 表头背景（深海军蓝）
  headerText: toWpsRgb('#FFFFFF'), // 表头文字（白）
  rowEven:    toWpsRgb('#F6F8F8'), // 偶数行底色
  rowOdd:     toWpsRgb('#FFFFFF'), // 奇数行底色（纯白）
  cellText:   toWpsRgb('#000000'), // 单元格文字

  // 线条
  borderThin:   toWpsRgb('#3399FF'), // 表格/数据框细线（0.25pt）
  borderNavy:   toWpsRgb('#001D58'), // 结构分隔线（1pt）
  borderAccent: toWpsRgb('#C00000'), // 红色强调线（0.75~1.5pt）
} as const;

// ── 字体系统 ─────────────────────────────────────────────
// 字体族：中文 思源黑体 CN Medium / 微软雅黑，英文/数字 Arial / Open Sans Light
export const FontSizes = {
  displayNum: 72,  // 大展示数字：KPI / 排名（红色加粗）
  slideTitle: 48,  // 幻灯片主标题（深色背景白字加粗）
  heading1:   40,  // 内容区一级标题（深蓝加粗）
  heading2:   36,  // 内容子标题 / 卡片标题（黑或红加粗）
  body:       28,  // 正文说明文字（黑色正常）
  label:      32,  // 辅助标注 / 地图标签（黑色加粗）
  // 以下为旧别名，保留兼容
  title:  40,
  header: 14,
  cell:   11,
} as const;

// ── 线条粗细（pt） ───────────────────────────────────────
export const BorderWidths = {
  decorative: 0.375, // 装饰形状自描边（同色，视觉无边框）
  thin:       0.25,  // 表格/数据框细线
  normal:     1,     // 结构分隔矩形
  accent:     1.5,   // 红色强调线
  heavy:      4.5,   // 左侧竖线装饰 / 重点强调条
} as const;

// ── 幻灯片尺寸（磅/pt，10" × 7.5"） ────────────────────
export const SlideSize = {
  width:   720,
  height:  540,
  marginH:  40,
  marginV:  40,
} as const;
