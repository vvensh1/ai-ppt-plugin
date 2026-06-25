// ── 表格 ──────────────────────────────────────────────
export interface TableData {
  headers: string[];
  rows:    string[][];
}
export interface TableIntent {
  intent: 'table';
  title?: string;
  data:   TableData;
}

// ── SWOT ──────────────────────────────────────────────
export interface SwotData {
  strengths:     string[];
  weaknesses:    string[];
  opportunities: string[];
  threats:       string[];
}
export interface SwotIntent {
  intent: 'swot';
  title?: string;
  data:   SwotData;
}

// ── 时间轴 ────────────────────────────────────────────
export interface TimelineEvent {
  time:         string;
  label:        string;
  description?: string;
}
export interface TimelineIntent {
  intent:  'timeline';
  title?:  string;
  layout?: 'horizontal' | 'vertical';
  data:    { events: TimelineEvent[] };
}

// ── 前后对比 ──────────────────────────────────────────
export interface ComparisonSide {
  label: string;
  items: string[];
}
export interface ComparisonIntent {
  intent: 'comparison';
  title?: string;
  data:   { left: ComparisonSide; right: ComparisonSide };
}

// ── 折线图 / 柱状图 ───────────────────────────────────
export type ChartSubtype = 'line' | 'bar' | 'column';
export interface ChartSeries {
  name:   string;
  values: number[];
}
export interface ChartData {
  categories: string[];
  series:     ChartSeries[];
}
export interface ChartIntent {
  intent:    'chart';
  chartType: ChartSubtype;
  title?:    string;
  data:      ChartData;
}

// ── 调整选中元素样式 ──────────────────────────────────
export interface RestyleIntent {
  intent: 'restyle';
  target: 'selection';
}

// ── 页面类型 ──────────────────────────────────────────
export type PageType = 'cover' | 'toc' | 'end' | 'content';

// ── 全局套用模板样式（预览） ──────────────────────────
export interface ReformatPreviewIntent {
  intent: 'reformat_preview';
}

// ── 全局套用模板样式（执行） ──────────────────────────
export interface ReformatAllIntent {
  intent: 'reformat_all';
  // 仅包含需要覆盖默认检测结果的页面，key 为幻灯片序号（字符串）
  assignments?: Record<string, PageType>;
}

// ── 联合类型 ──────────────────────────────────────────
export type IntentPayload =
  | TableIntent
  | SwotIntent
  | TimelineIntent
  | ComparisonIntent
  | ChartIntent
  | RestyleIntent
  | ReformatPreviewIntent
  | ReformatAllIntent;

export type IntentType = IntentPayload['intent'];

export const INTENT_LABELS: Record<IntentType, string> = {
  table:            '数据表格',
  swot:             'SWOT 分析图',
  timeline:         '时间轴',
  comparison:       '前后对比图',
  chart:            '图表',
  restyle:          '样式调整',
  reformat_preview: '页面类型检测',
  reformat_all:     '全局模板样式',
};
