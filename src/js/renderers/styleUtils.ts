import { ChartSubtype } from '../intentTypes';
import { Colors, FontSizes, SlideSize, toWpsRgb } from '../theme';

// ── 底层工具 ──────────────────────────────────────────────

const msoRectType = 1 as unknown as Kso.MsoAutoShapeType;

function msoBool<T>(v: boolean): T {
  return (v ? -1 : 0) as unknown as T;
}

function setRgb(cf: Wpp.ColorFormat, rgb: number): void {
  cf.ObjectThemeColor = 0 as Kso.MsoThemeColorIndex;
  cf.RGB = rgb;
}

function hideLine(s: Wpp.Shape): void {
  try { s.Line.Visible = 0 as unknown as Kso.MsoTriState; } catch {}
}

// ── 图表系列配色（供 chartRenderer 和 applyChartStyle 共用） ──

export const SERIES_COLORS = [
  Colors.accent,
  Colors.navy,
  Colors.navyLight,
  Colors.accentAlt,
  toWpsRgb('#3399FF'),
  Colors.navyDark,
] as const;

type SeriesBorder   = { Color: number; Weight: number };
type SeriesInterior = { Color: number };

export function applySeriesColor(s: Wpp.Series, subtype: ChartSubtype, rgb: number): void {
  if (subtype === 'line') {
    const border = (s as unknown as { Border: SeriesBorder }).Border;
    if (!border) return;
    border.Color  = rgb;
    border.Weight = 2;
  } else {
    const interior = (s as unknown as { Interior: SeriesInterior }).Interior;
    if (!interior) return;
    interior.Color = rgb;
  }
}

// ── 表格单元格边框 ────────────────────────────────────────

function setCellBorders(cell: Wpp.Cell): void {
  for (const side of [1, 2, 3, 4] as const) {
    const line = cell.Borders.Item(side as Wpp.PpBorderType);
    line.Visible = -1 as unknown as typeof line.Visible;
    setRgb(line.ForeColor, Colors.borderThin);
    line.Weight = 0.25;
  }
}

// ── 表格单元格样式（export 供 tableRenderer 共用） ────────

export function styleCellHeader(cell: Wpp.Cell): void {
  const s = cell.Shape;

  try { s.Fill.Solid(); setRgb(s.Fill.ForeColor, Colors.headerBg); } catch {
    try { s.Fill.ForeColor.RGB = Colors.headerBg; } catch {}
  }

  const tr = s.TextFrame.TextRange;
  tr.Font.Size                 = FontSizes.header;
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(true);
  setRgb(tr.Font.Color, Colors.headerText);
  tr.ParagraphFormat.Alignment = 2; // ppAlignCenter

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3; // msoAnchorMiddle
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;

  try { s.TextFrame2.AutoSize = 2 as Kso.MsoAutoSize; } catch {}

  setCellBorders(cell);
}

// isEvenRow: true → Colors.rowEven（浅色），false → Colors.rowOdd（白）
export function styleCellData(cell: Wpp.Cell, isEvenRow: boolean): void {
  const s = cell.Shape;
  const fillColor = isEvenRow ? Colors.rowEven : Colors.rowOdd;

  try { s.Fill.Solid(); setRgb(s.Fill.ForeColor, fillColor); } catch {
    try { s.Fill.ForeColor.RGB = fillColor; } catch {}
  }

  const tr = s.TextFrame.TextRange;
  tr.Font.Size                 = FontSizes.cell;
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(false);
  setRgb(tr.Font.Color, Colors.cellText);
  tr.ParagraphFormat.Alignment = 2;

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3;
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;

  try { s.TextFrame2.AutoSize = 2 as Kso.MsoAutoSize; } catch {}

  setCellBorders(cell);
}

// ── applyTableStyle ───────────────────────────────────────

export function applyTableStyle(shape: Wpp.Shape): void {
  if ((shape.HasTable as unknown as number) !== -1) {
    throw new Error('所选元素不是表格');
  }

  const table   = shape.Table;
  const numRows = table.Rows.Count;
  const numCols = table.Columns.Count;

  table.FirstRow     = false;
  table.LastRow      = false;
  table.FirstCol     = false;
  table.LastCol      = false;
  table.HorizBanding = false;
  table.VertBanding  = false;

  try { table.Background.Fill.Visible = 0 as unknown as Kso.MsoTriState; } catch {}

  for (let r = 1; r <= numRows; r++) {
    for (let c = 1; c <= numCols; c++) {
      const cell = table.Cell(r, c);
      if (r === 1) styleCellHeader(cell);
      else         styleCellData(cell, (r - 2) % 2 === 0);
    }
  }
}

// ── 幻灯片标题栏 ─────────────────────────────────────────

const TITLE_H        = 56;   // 标题栏高度 pt
const TITLE_ACCENT_W = 4.5;  // 左侧红色装饰条宽度 pt
const TITLE_BAR_NAME = 'slide_title_bar';

/**
 * 在幻灯片顶部添加深蓝标题栏（幂等：已存在则跳过）。
 * slideW 传入实际幻灯片宽度（16:9 时为 960pt）。
 */
export function addSlideTitle(slide: Wpp.Slide, text: string, slideW: number): void {
  // 幂等检查：已有标题栏则跳过
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try { if (shapes.Item(i).Name === TITLE_BAR_NAME) return; } catch {}
  }

  // 1. 深蓝背景矩形
  const bar = shapes.AddShape(msoRectType, 0, 0, slideW, TITLE_H);
  bar.Name = TITLE_BAR_NAME;
  try { bar.Fill.Solid(); setRgb(bar.Fill.ForeColor, Colors.navy); } catch {}
  hideLine(bar);

  // 2. 左侧红色装饰条（垂直居中留 10pt 上下内边距）
  const accent = shapes.AddShape(
    msoRectType, SlideSize.marginH, 10, TITLE_ACCENT_W, TITLE_H - 20,
  );
  try { accent.Fill.Solid(); setRgb(accent.Fill.ForeColor, Colors.accent); } catch {}
  hideLine(accent);

  // 3. 白色标题文字
  const textX = SlideSize.marginH + TITLE_ACCENT_W + 10;
  const tb = shapes.AddShape(msoRectType, textX, 0, slideW - textX - SlideSize.marginH, TITLE_H);
  try { tb.Fill.Visible = 0 as unknown as Kso.MsoTriState; } catch {}
  hideLine(tb);
  const tr = tb.TextFrame.TextRange;
  tr.Text = text;
  tr.Font.Size = FontSizes.slideTitle;
  tr.Font.Bold = msoBool<typeof tr.Font.Bold>(true);
  setRgb(tr.Font.Color, Colors.textInvert);
  tr.ParagraphFormat.Alignment = 1; // ppAlignLeft
  try { tb.TextFrame.VerticalAnchor = 3; } catch {} // msoAnchorMiddle
}

// ── groupNewShapes ────────────────────────────────────

/** 将本次渲染新增的所有 shape 打组（beforeCount 是渲染前的 Shapes.Count）。
 *  少于 2 个 shape 时跳过（单个 shape 不能成组）。
 */
export function groupNewShapes(slide: Wpp.Slide, beforeCount: number): void {
  try {
    const after = slide.Shapes.Count;
    if (after - beforeCount < 2) return;
    const indices: number[] = [];
    for (let i = beforeCount + 1; i <= after; i++) indices.push(i);
    type SR = { Group(): void };
    (slide.Shapes.Range(indices as unknown as number) as unknown as SR).Group();
  } catch {}
}

// ── applyChartStyle ───────────────────────────────────────

export function applyChartStyle(shape: Wpp.Shape): void {
  if ((shape.HasChart as unknown as number) !== -1) {
    throw new Error('所选元素不是图表');
  }

  const chart = shape.Chart;

  try {
    if (chart.HasTitle) {
      const font = chart.ChartTitle.Font;
      font.Size  = FontSizes.heading2 as unknown as typeof font.Size;
      font.Bold  = true              as unknown as typeof font.Bold;
      font.Color = Colors.navy       as unknown as typeof font.Color;
    }
  } catch {}

  const xlType   = chart.ChartType as unknown as number;
  const subtype: ChartSubtype =
    xlType === 4  ? 'line'
    : xlType === 57 ? 'bar'
    : 'column';

  type SC = { Count: number; Item(n: number): Wpp.Series };
  const sc = chart.SeriesCollection() as unknown as SC;

  for (let i = 1; i <= sc.Count; i++) {
    try {
      applySeriesColor(sc.Item(i), subtype, SERIES_COLORS[(i - 1) % SERIES_COLORS.length]);
    } catch {}
  }

  chart.HasLegend = sc.Count > 1;
}
