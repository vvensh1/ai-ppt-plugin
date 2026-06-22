import { ChartData, ChartSubtype } from '../intentTypes';
import { Colors, FontSizes, SlideSize } from '../theme';
import { SERIES_COLORS, applySeriesColor } from './styleUtils';

const CHART_LEFT   = SlideSize.marginH;
const CHART_TOP    = SlideSize.marginV + 60;
const CHART_WIDTH  = SlideSize.width  - SlideSize.marginH * 2;
const CHART_HEIGHT = SlideSize.height - SlideSize.marginV * 2 - 60;

function toXlChartType(subtype: ChartSubtype): number {
  switch (subtype) {
    case 'line':   return 4;
    case 'column': return 51;
    case 'bar':    return 57;
  }
}

export function renderChart(
  subtype: ChartSubtype,
  title:   string | undefined,
  data:    ChartData,
  slide:   Wpp.Slide,
): void {
  const xlType = toXlChartType(subtype);

  // 用 Shapes.Count 判断 AddChart 是否真正生效
  const shapeBefore = slide.Shapes.Count;

  const shape = slide.Shapes.AddChart(
    xlType as Kso.XlChartType,
    CHART_LEFT,
    CHART_TOP,
    CHART_WIDTH,
    CHART_HEIGHT,
  );

  const shapeAfter = slide.Shapes.Count;
  if (shapeAfter <= shapeBefore) {
    throw new Error(
      `AddChart 未生效：shapes ${shapeBefore} → ${shapeAfter}，type=${xlType}`,
    );
  }

  const chart = shape.Chart;
  chart.ChartType = xlType as Kso.XlChartType;

  // 标题
  try {
    if (title) {
      chart.HasTitle = true;
      chart.ChartTitle.Text = title;
      const font = chart.ChartTitle.Font;
      font.Size  = FontSizes.heading2 as unknown as typeof font.Size;
      font.Bold  = true  as unknown as typeof font.Bold;
      font.Color = Colors.navy as unknown as typeof font.Color;
    } else {
      chart.HasTitle = false;
    }
  } catch {
    // 标题样式失败不影响图表主体
  }

  type SC = { Count: number; Item(n: number): Wpp.Series; NewSeries(): Wpp.Series };
  const sc = chart.SeriesCollection() as unknown as SC;

  const existingCount = sc.Count;
  const targetCount   = data.series.length;

  data.series.forEach((seriesData, idx) => {
    const s: Wpp.Series = idx < existingCount ? sc.Item(idx + 1) : sc.NewSeries();
    if (!s) return;

    s.Name   = seriesData.name;
    s.Values = seriesData.values;
    if (idx === 0) s.XValues = data.categories;

    try {
      applySeriesColor(s, subtype, SERIES_COLORS[idx % SERIES_COLORS.length]);
    } catch {
      // 染色失败不影响图表数据
    }
  });

  // 从后往前删多余的默认系列
  for (let i = existingCount; i > targetCount; i--) {
    try {
      (sc.Item(i) as unknown as { Delete(): void }).Delete();
    } catch {
      // 删除失败忽略
    }
  }

  chart.HasLegend = data.series.length > 1;
}

