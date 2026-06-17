import { TableData } from '../intentTypes';
import { Colors, FontSizes, SlideSize } from '../theme';

const HEADER_H = 42;
const ROW_H    = 36;

// WPS API 的布尔属性类型是 MsoTriState 枚举，不接受 boolean 直接赋值
function msoBool<T>(v: boolean): T {
  return (v ? -1 : 0) as unknown as T;
}

export function renderTable(data: TableData, slide: Wpp.Slide): void {
  const { headers, rows } = data;
  const numCols   = headers.length;
  const totalRows = 1 + rows.length; // 第1行为表头

  const tableW    = SlideSize.width  - SlideSize.marginH * 2;
  const colW      = tableW / numCols;
  const tableLeft = SlideSize.marginH;
  const tableTop  = SlideSize.marginV + 56;
  const tableH    = HEADER_H + rows.length * ROW_H;

  // ① 插入原生 WPS 表格（可直接编辑，支持 Tab 切换单元格）
  const tableShape = slide.Shapes.AddTable(
    totalRows, numCols,
    tableLeft, tableTop,
    tableW, tableH,
  );
  const table = tableShape.Table;

  // ② 设置等宽列
  for (let c = 1; c <= numCols; c++) {
    table.Columns.Item(c).Width = colW;
  }

  // ③ 表头行（第 1 行）
  headers.forEach((text, ci) => {
    styleCellHeader(table.Cell(1, ci + 1), text);
  });

  // ④ 数据行（从第 2 行开始，1-based）
  rows.forEach((row, ri) => {
    const bgColor = ri % 2 === 0 ? Colors.rowEven : Colors.rowOdd;
    row.forEach((text, ci) => {
      styleCellData(table.Cell(ri + 2, ci + 1), text, bgColor);
    });
  });
}

// ── 单元格样式工具 ───────────────────────────────────────

function styleCellHeader(cell: Wpp.Cell, text: string): void {
  const s = cell.Shape;
  s.Fill.Solid();
  s.Fill.ForeColor.RGB = Colors.headerBg;

  const tr = s.TextFrame.TextRange;
  tr.Text                      = text;
  tr.Font.Size                 = FontSizes.header;
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(true);
  tr.Font.Color.RGB            = Colors.headerText;
  tr.ParagraphFormat.Alignment = 2; // ppAlignCenter

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3; // msoAnchorMiddle
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;
}

function styleCellData(cell: Wpp.Cell, text: string, bgColor: number): void {
  const s = cell.Shape;
  s.Fill.Solid();
  s.Fill.ForeColor.RGB = bgColor;

  const tr = s.TextFrame.TextRange;
  tr.Text                      = text;
  tr.Font.Size                 = FontSizes.cell;
  tr.Font.Bold                 = msoBool<typeof tr.Font.Bold>(false);
  tr.Font.Color.RGB            = Colors.cellText;
  tr.ParagraphFormat.Alignment = 2; // ppAlignCenter

  const tf = s.TextFrame;
  tf.VerticalAnchor              = 3;
  tf.MarginLeft = tf.MarginRight = 6;
  tf.MarginTop  = tf.MarginBottom = 2;
}
