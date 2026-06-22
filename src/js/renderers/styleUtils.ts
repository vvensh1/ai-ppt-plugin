import { ChartSubtype } from '../intentTypes';
import { Colors, FontSizes, toWpsRgb } from '../theme';

// ── 底层工具 ──────────────────────────────────────────────

function msoBool<T>(v: boolean): T {
  return (v ? -1 : 0) as unknown as T;
}

function setRgb(cf: Wpp.ColorFormat, rgb: number): void {
  cf.ObjectThemeColor = 0 as Kso.MsoThemeColorIndex; // msoNotThemeColor
  cf.RGB = rgb;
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
    border.Weight = 2; // xlThin
  } else {
    const interior = (s as unknown as { Interior: SeriesInterior }).Interior;
    if (!interior) return;
    interior.Color = rgb;
  }
}

// ── 表格单元格样式 ────────────────────────────────────────

function setCellBorders(cell: Wpp.Cell): void {
  for (const side of [1, 2, 3, 4] as const) {
    const line = cell.Borders.Item(side as Wpp.PpBorderType);
    line.Visible = -1 as unknown as typeof line.Visible;
    setRgb(line.ForeColor, Colors.borderThin);
    line.Weight = 0.25;
  }
}

function styleCellHeader(cell: Wpp.Cell): void {
  const s  = cell.Shape;
  const tr = s.TextFrame.TextRange;
  tr.Font.Size                 = FontSizes.header;
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(true);
  setRgb(tr.Font.Color, Colors.headerText);
  tr.ParagraphFormat.Alignment = 2; // ppAlignCenter

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3; // msoAnchorMiddle
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;

  // 文字超出时自动缩小，避免换行（msoAutoSizeTextToFitShape = 2）
  try { s.TextFrame2.AutoSize = 2 as Kso.MsoAutoSize; } catch {}

  setCellBorders(cell);
}

function styleCellData(cell: Wpp.Cell): void {
  const s  = cell.Shape;
  const tr = s.TextFrame.TextRange;
  tr.Font.Size                 = FontSizes.cell;
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(false);
  setRgb(tr.Font.Color, Colors.cellText);
  tr.ParagraphFormat.Alignment = 2;

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3;
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;

  // 文字超出时自动缩小（msoAutoSizeTextToFitShape = 2）
  try { s.TextFrame2.AutoSize = 2 as Kso.MsoAutoSize; } catch {}

  setCellBorders(cell);
}

// ── applyTableStyle ───────────────────────────────────────

// slide 由调用方传入，避免 shape.Parent 在 WPS 里返回 Shapes 集合而非 Slide
export function applyTableStyle(shape: Wpp.Shape, slide: Wpp.Slide): void {
  if ((shape.HasTable as unknown as number) !== -1) {
    throw new Error('所选元素不是表格');
  }

  const table   = shape.Table;
  const numRows = table.Rows.Count;
  const numCols = table.Columns.Count;

  // 关闭 WPS 内置主题行列特效，自定义填色才能生效
  table.FirstRow     = false;
  table.LastRow      = false;
  table.FirstCol     = false;
  table.LastCol      = false;
  table.HorizBanding = false;
  table.VertBanding  = false;

  try { table.Background.Fill.Visible = 0 as unknown as Kso.MsoTriState; } catch {}

  // 先让每个单元格自身的 Fill 透明，背景矩形才能透出来
  for (let r = 1; r <= numRows; r++) {
    for (let c = 1; c <= numCols; c++) {
      try {
        table.Cell(r, c).Shape.Fill.Visible = 0 as unknown as Kso.MsoTriState;
      } catch {}
    }
  }

  // 应用单元格文字 / 边框样式
  for (let r = 1; r <= numRows; r++) {
    for (let c = 1; c <= numCols; c++) {
      const cell = table.Cell(r, c);
      if (r === 1) styleCellHeader(cell);
      else         styleCellData(cell);
    }
  }

  // 按实际行高添加背景矩形
  const tableLeft = shape.Left;
  const tableW    = shape.Width;
  let   top       = shape.Top;

  for (let r = 1; r <= numRows; r++) {
    const rowH  = table.Rows.Item(r).Height;
    const color = r === 1            ? Colors.headerBg
                : (r - 2) % 2 === 0 ? Colors.rowEven
                : Colors.rowOdd;

    const rect = slide.Shapes.AddShape(
      1 as Kso.MsoAutoShapeType, // msoShapeRectangle
      tableLeft, top, tableW, rowH,
    );
    rect.Fill.Solid();
    setRgb(rect.Fill.ForeColor, color);
    rect.Line.Visible = 0 as unknown as Kso.MsoTriState;

    top += rowH;
  }

  // 把原表格拉回最上层（在刚添加的矩形之上）
  try { shape.ZOrder(0 as Kso.MsoZOrderCmd); } catch {} // msoBringToFront = 0
}

// ── applyChartStyle ───────────────────────────────────────

export function applyChartStyle(shape: Wpp.Shape): void {
  if ((shape.HasChart as unknown as number) !== -1) {
    throw new Error('所选元素不是图表');
  }

  const chart = shape.Chart;

  // 图表标题样式
  try {
    if (chart.HasTitle) {
      const font = chart.ChartTitle.Font;
      font.Size  = FontSizes.heading2 as unknown as typeof font.Size;
      font.Bold  = true              as unknown as typeof font.Bold;
      font.Color = Colors.navy       as unknown as typeof font.Color;
    }
  } catch {}

  // 根据 XlChartType 值推断子类型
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
