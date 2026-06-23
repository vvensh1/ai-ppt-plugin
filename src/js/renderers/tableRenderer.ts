import { TableData } from '../intentTypes';
import { SlideSize } from '../theme';
import { styleCellHeader, styleCellData, groupNewShapes } from './styleUtils';

const HEADER_H = 42;
const ROW_H    = 36;

export function renderTable(
  data:   TableData,
  slide:  Wpp.Slide,
  title?: string,
): void {
  const { headers, rows } = data;
  const numCols   = headers.length;
  const totalRows = 1 + rows.length;

  const tableW    = SlideSize.width  - SlideSize.marginH * 2;
  const tableLeft = SlideSize.marginH;
  const tableTop  = SlideSize.marginV;
  const tableH    = HEADER_H + rows.length * ROW_H;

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

  table.FirstRow     = false;
  table.LastRow      = false;
  table.FirstCol     = false;
  table.LastCol      = false;
  table.HorizBanding = false;
  table.VertBanding  = false;

  try { table.Background.Fill.Visible = 0 as unknown as Kso.MsoTriState; } catch {}

  for (let c = 1; c <= numCols; c++) {
    table.Columns.Item(c).Width = tableW / numCols;
  }
  table.Rows.Item(1).Height = HEADER_H;
  for (let r = 2; r <= totalRows; r++) {
    table.Rows.Item(r).Height = ROW_H;
  }

  headers.forEach((text, ci) => {
    const cell = table.Cell(1, ci + 1);
    cell.Shape.TextFrame.TextRange.Text = text;
    styleCellHeader(cell);
  });

  rows.forEach((row, ri) => {
    row.forEach((text, ci) => {
      const cell = table.Cell(ri + 2, ci + 1);
      cell.Shape.TextFrame.TextRange.Text = text;
      styleCellData(cell, ri % 2 === 0);
    });
  });

  groupNewShapes(slide, shapeBefore);
}
