import { TableData } from '../intentTypes';
import { Colors, FontSizes, SlideSize } from '../theme';

function msoBool<T>(v: boolean): T {
  return (v ? -1 : 0) as unknown as T;
}

// ColorFormat → 固定 RGB（非主题色）
function setRgb(cf: Wpp.ColorFormat, rgb: number): void {
  cf.ObjectThemeColor = 0 as Kso.MsoThemeColorIndex;  // msoNotThemeColor
  cf.RGB = rgb;
}

const HEADER_H = 42;
const ROW_H    = 36;

// cell.Shape.Fill 映射的是 PPTX <p:sp> 容器层，不是 <a:tc><a:tcPr>，
// 因此无法通过 JSAPI 直接设置 table cell 的背景色。
// 解决方案：先在 slide 上画有颜色的矩形，再把透明的 table 叠在上面。
function addBgRect(
  slide:  Wpp.Slide,
  left:   number, top:    number,
  width:  number, height: number,
  color:  number,
): void {
  const s = slide.Shapes.AddShape(
    1 as Kso.MsoAutoShapeType,   // msoShapeRectangle = 1
    left, top, width, height,
  );
  s.Fill.Solid();
  setRgb(s.Fill.ForeColor, color);
  // 无边框
  s.Line.Visible = 0 as unknown as Kso.MsoTriState;
}

export function renderTable(
  data:   TableData,
  slide:  Wpp.Slide,
  title?: string,
): void {
  const { headers, rows } = data;
  const numCols   = headers.length;
  const totalRows = 1 + rows.length;

  const tableW    = SlideSize.width  - SlideSize.marginH * 2;
  const colW      = tableW / numCols;
  const tableLeft = SlideSize.marginH;
  const tableTop  = SlideSize.marginV + 56;
  const tableH    = HEADER_H + rows.length * ROW_H;

  // ① 先画背景色矩形（table 叠上去后 cell 透明，矩形颜色透出来）
  const groupStart = slide.Shapes.Count + 1;   // 记录本次新增 shape 的起始 index
  addBgRect(slide, tableLeft, tableTop, tableW, HEADER_H, Colors.headerBg);   // 深海军蓝表头
  rows.forEach((_, ri) => {
    const color = ri % 2 === 0 ? Colors.rowEven : Colors.rowOdd;
    addBgRect(slide, tableLeft, tableTop + HEADER_H + ri * ROW_H, tableW, ROW_H, color);
  });

  // ② 添加 table（自动在矩形上方）
  const shapeBefore = slide.Shapes.Count;
  const tableShape  = slide.Shapes.AddTable(
    totalRows, numCols,
    tableLeft, tableTop,
    tableW, tableH,
  );
  if (slide.Shapes.Count <= shapeBefore) {
    throw new Error(
      `AddTable 未生效：shapes ${shapeBefore}，rows=${totalRows} cols=${numCols}`,
    );
  }

  const table = tableShape.Table;

  // ③ 关闭所有 WPS 内置主题行列特效
  table.FirstRow     = false;
  table.LastRow      = false;
  table.FirstCol     = false;
  table.LastCol      = false;
  table.HorizBanding = false;
  table.VertBanding  = false;

  // ④ 让 table 自身背景也透明，矩形才能透出来
  try {
    table.Background.Fill.Visible = 0 as unknown as Kso.MsoTriState;  // msoFalse = 0
  } catch { /* 不影响主流程 */ }

  // ⑤ 列宽 & 行高
  for (let c = 1; c <= numCols; c++) {
    table.Columns.Item(c).Width = colW;
  }
  table.Rows.Item(1).Height = HEADER_H;
  for (let r = 2; r <= totalRows; r++) {
    table.Rows.Item(r).Height = ROW_H;
  }

  // ⑥ 单元格文字 / 字体 / 边框（背景由矩形提供，不再设 Fill）
  headers.forEach((text, ci) => {
    styleCellHeader(table.Cell(1, ci + 1), text);
  });
  rows.forEach((row, ri) => {
    row.forEach((text, ci) => {
      styleCellData(table.Cell(ri + 2, ci + 1), text);
    });
  });

  // ⑦ 把本次新增的所有 shape（矩形 + table）合并成一个组，方便整体移动
  try {
    const groupEnd = slide.Shapes.Count;
    if (groupEnd >= groupStart + 1) {            // 至少有 2 个 shape 才能 group
      const indices: number[] = [];
      for (let i = groupStart; i <= groupEnd; i++) indices.push(i);
      slide.Shapes.Range(indices as unknown as Wpp.TypedAny<number>).Group();
    }
  } catch { /* 分组失败不影响展示 */ }
}

// PpBorderType 运行时值：1=Top  2=Left  3=Bottom  4=Right
function setCellBorders(cell: Wpp.Cell): void {
  for (const side of [1, 2, 3, 4] as const) {
    const line = cell.Borders.Item(side as Wpp.PpBorderType);
    line.Visible = -1 as unknown as typeof line.Visible;
    setRgb(line.ForeColor, Colors.borderThin);
    line.Weight  = 0.25;
  }
}

function styleCellHeader(cell: Wpp.Cell, text: string): void {
  const s = cell.Shape;
  const tr = s.TextFrame.TextRange;
  tr.Text                      = text;
  tr.Font.Size                 = FontSizes.header;           // 14 pt
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(true);
  setRgb(tr.Font.Color, Colors.headerText);                  // #FFFFFF
  tr.ParagraphFormat.Alignment = 2;                          // ppAlignCenter

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3;                        // msoAnchorMiddle
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;

  setCellBorders(cell);
}

function styleCellData(cell: Wpp.Cell, text: string): void {
  const s = cell.Shape;
  const tr = s.TextFrame.TextRange;
  tr.Text                      = text;
  tr.Font.Size                 = FontSizes.cell;             // 11 pt
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(false);
  setRgb(tr.Font.Color, Colors.cellText);                    // #000000
  tr.ParagraphFormat.Alignment = 2;

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3;
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;

  setCellBorders(cell);
}
