import { TimelineEvent } from '../intentTypes';
import { Colors, SlideSize } from '../theme';
import { groupNewShapes } from './styleUtils';

// ── 类型扩展 ──────────────────────────────────────────────────
type GradientStopsEx = {
  Item(index: number): { Color: { RGB: number } };
  Insert(rgb: number, position: number): void;
};
type FillEx = {
  OneColorGradient(style: number, variant: number, degree: number): void;
  GradientStops: GradientStopsEx;
};

// ── 布局常量 ──────────────────────────────────────────────────
const msoRect     = 1 as unknown as Kso.MsoAutoShapeType;
const msoOval     = 9 as unknown as Kso.MsoAutoShapeType;
const msoTriangle = 7 as unknown as Kso.MsoAutoShapeType; // msoShapeIsoscelesTriangle

const CT = SlideSize.marginV;                           // 40
const CB = SlideSize.height - SlideSize.marginV - 20;  // 480
const CL = SlideSize.marginH;                           // 40
const CR = SlideSize.width - SlideSize.marginH;         // 680
const CW = CR - CL;                                     // 640
const CH = CB - CT;                                     // 440

const NODE_R  = 5;    // 外圆半径（直径 10pt）
const INNER_R = 2.5;  // 白色内圆半径（直径 5pt）
const ARROW_SZ = 12;  // 三角形箭头包围盒边长

// 渐变中点：#7B0066 深洋红，衔接海军蓝→红，避免过灰
// WPS RGB = 123 + 0*256 + 102*65536 = 6684795
const GRADIENT_MID = 6684795;

// ── 底层工具 ──────────────────────────────────────────────────

function setRgb(cf: Wpp.ColorFormat, c: number): void {
  cf.ObjectThemeColor = 0 as Kso.MsoThemeColorIndex;
  cf.RGB = c;
}

function msoB<T>(v: boolean): T {
  return (v ? -1 : 0) as unknown as T;
}

function hideLine(s: Wpp.Shape): void {
  try { s.Line.Visible = false as unknown as Kso.MsoTriState; } catch {}
}

/**
 * 渐变矩形轴线，使用 GradientStops API 实现三色平滑过渡。
 * gradientStyle: 1=水平（左→右），2=垂直（上→下）
 */
function addGradientAxis(
  slide: Wpp.Slide,
  left: number, top: number, width: number, height: number,
  gradientStyle: number,
): void {
  const s = slide.Shapes.AddShape(msoRect, left, top, width, height);
  hideLine(s);
  try {
    const fill = s.Fill as unknown as FillEx;
    fill.OneColorGradient(gradientStyle, 1, 0); // 初始化渐变结构
    const stops = fill.GradientStops;
    stops.Item(1).Color.RGB = Colors.navy;    // 起点：深海军蓝
    stops.Item(2).Color.RGB = Colors.accent;  // 终点：深红
    stops.Insert(GRADIENT_MID, 0.5);          // 中点：深洋红，使过渡更自然
  } catch {
    try { s.Fill.Solid(); setRgb(s.Fill.ForeColor, Colors.navy); } catch {}
  }
}

/** 三角形箭头（msoShapeIsoscelesTriangle + Rotation）
 *  rotation=90  → 尖端在右，tip=(tipX, tipY)
 *  rotation=180 → 尖端在下，tip=(tipX, tipY)
 *
 *  数学：旋转中心 = 包围盒中心 (cx, cy)
 *  90° CW：原始尖端 (cx, cy-S/2) → 新位置 (cx+S/2, cy) ⇒ cx = tipX - S/2
 *  180°：  原始尖端 (cx, cy-S/2) → 新位置 (cx, cy+S/2) ⇒ cy = tipY - S/2
 */
function addArrow(
  slide: Wpp.Slide,
  rotation: 90 | 180,
  tipX: number,
  tipY: number,
): void {
  const S = ARROW_SZ;
  const cx = rotation === 90 ? tipX - S / 2 : tipX;
  const cy = rotation === 90 ? tipY          : tipY - S / 2;
  try {
    const s = slide.Shapes.AddShape(msoTriangle, cx - S / 2, cy - S / 2, S, S);
    s.Rotation = rotation;
    try { s.Fill.Solid(); setRgb(s.Fill.ForeColor, Colors.accent); } catch {}
    hideLine(s);
  } catch {}
}

/** 同心圆节点：外圆红色 + 内圆白色，居中在轴线上 */
function addNode(slide: Wpp.Slide, cx: number, cy: number): void {
  const outer = slide.Shapes.AddShape(
    msoOval, cx - NODE_R, cy - NODE_R, NODE_R * 2, NODE_R * 2,
  );
  try { outer.Fill.Solid(); setRgb(outer.Fill.ForeColor, Colors.accent); } catch {}
  hideLine(outer);

  const inner = slide.Shapes.AddShape(
    msoOval, cx - INNER_R, cy - INNER_R, INNER_R * 2, INNER_R * 2,
  );
  try { inner.Fill.Solid(); setRgb(inner.Fill.ForeColor, Colors.textInvert); } catch {}
  hideLine(inner);
}

/** 透明背景文本框（AddShape + Fill.Visible=0）*/
function addTb(
  slide: Wpp.Slide,
  text:  string,
  left: number, top: number, width: number, height: number,
  size: number, bold: boolean, color: number,
  align = 2,  // 1=左 2=居中 3=右
): void {
  if (!text) return;
  try {
    const tb = slide.Shapes.AddShape(msoRect, left, top, width, height);
    try { tb.Fill.Visible = 0 as unknown as Kso.MsoTriState; } catch {}
    hideLine(tb);
    const tr = tb.TextFrame.TextRange;
    tr.Text = text;
    tr.Font.Size = size;
    tr.Font.Bold = msoB<typeof tr.Font.Bold>(bold);
    setRgb(tr.Font.Color, color);
    tr.ParagraphFormat.Alignment = align;
    tb.TextFrame.MarginLeft = tb.TextFrame.MarginRight = 0;
    tb.TextFrame.MarginTop  = tb.TextFrame.MarginBottom = 0;
  } catch {}
}

// ── 横向时间轴 ─────────────────────────────────────────────────
//
//  节点全部居中在轴线上，标签交错上下：
//
//  y=237  ┄ 时间标签（偶数节点，标签在上）
//  y=260  ─ 轴线中心（节点圆心）
//  y=265  ┄ 时间标签（奇数节点，标签在下）
//
//  末端：三角形箭头（tip 在 CR，rotation=90 指向右）

const H_CY  = Math.round((CT + CB) / 2);  // 260  轴线中心 / 节点圆心 Y
const H_AX  = H_CY - 1;                   // 259  渐变矩形 top（3pt 高，中心≈H_CY）
const H_PAD = 50;                          // 首末节点到内容区边缘的距离

function renderHorizontalTimeline(events: TimelineEvent[], slide: Wpp.Slide): void {
  const n = events.length;
  if (n === 0) return;

  // 渐变轴线（留右侧 ARROW_SZ pt 给箭头三角形）
  addGradientAxis(slide, CL, H_AX, CW - ARROW_SZ, 3, 1);

  // 末端右向三角形箭头，尖端在 (CR, H_CY)
  addArrow(slide, 90, CR, H_CY);

  const xFirst = CL + H_PAD;
  const xLast  = CR - H_PAD;
  const step   = n > 1 ? (xLast - xFirst) / (n - 1) : 0;

  events.forEach((evt, i) => {
    const cx      = n === 1 ? CL + CW / 2 : xFirst + i * step;
    const isAbove = i % 2 === 0;

    addNode(slide, cx, H_CY);

    const tbW = Math.min(step > 0 ? step - 8 : 110, 120);
    const tbL = cx - tbW / 2;

    if (isAbove) {
      addTb(slide, evt.time,        tbL, H_CY - NODE_R - 18, tbW, 16, 11, true,  Colors.navy,     2);
      addTb(slide, evt.label,       tbL, H_CY - NODE_R - 36, tbW, 16, 11, true,  Colors.textMain, 2);
      if (evt.description)
        addTb(slide, evt.description, tbL, H_CY - NODE_R - 52, tbW, 14,  9, false, Colors.textMain, 2);
    } else {
      addTb(slide, evt.time,        tbL, H_CY + NODE_R + 2,  tbW, 16, 11, true,  Colors.navy,     2);
      addTb(slide, evt.label,       tbL, H_CY + NODE_R + 20, tbW, 16, 11, true,  Colors.textMain, 2);
      if (evt.description)
        addTb(slide, evt.description, tbL, H_CY + NODE_R + 38, tbW, 14,  9, false, Colors.textMain, 2);
    }
  });
}

// ── 垂直时间轴 ─────────────────────────────────────────────────
//
//  x=40      x=155      x=171
//  [时间]     [轴线]     [标题 / 描述]
//   右对齐 →   ●  →     标题（11pt 加粗）
//              │         描述（9pt）
//
//  末端：三角形箭头（tip 在 (V_AXIS_X, CB)，rotation=180 指向下）

const V_AXIS_X = 155;
const V_TIME_W = 106;
const V_CONT_L = V_AXIS_X + NODE_R + 8;
const V_CONT_W = CR - V_CONT_L - 8;
const V_PAD    = 24;

function renderVerticalTimeline(events: TimelineEvent[], slide: Wpp.Slide): void {
  const n = events.length;
  if (n === 0) return;

  // 渐变轴线（留底部 ARROW_SZ pt 给箭头三角形）
  addGradientAxis(slide, V_AXIS_X, CT, 3, CH - ARROW_SZ, 2);

  // 末端向下三角形箭头，尖端在 (V_AXIS_X, CB)
  addArrow(slide, 180, V_AXIS_X, CB);

  const rowH = (CH - V_PAD * 2) / n;

  events.forEach((evt, i) => {
    const cy = CT + V_PAD + i * rowH + rowH / 2;

    addNode(slide, V_AXIS_X, cy);

    // 节点 → 内容区 水平短连接（退化为细矩形）
    try {
      const ln = slide.Shapes.AddShape(
        msoRect, V_AXIS_X + NODE_R, cy - 0.5, V_CONT_L - V_AXIS_X - NODE_R - 2, 1,
      );
      try { ln.Fill.Solid(); setRgb(ln.Fill.ForeColor, Colors.navy); } catch {}
      hideLine(ln);
    } catch {}

    addTb(slide, evt.time,  CL, cy - 9, V_TIME_W - 12, 18, 11, true,  Colors.navy,     3);
    addTb(slide, evt.label, V_CONT_L, cy - 9, V_CONT_W, 18, 11, true,  Colors.textMain, 1);

    if (evt.description && rowH > 34) {
      addTb(slide, evt.description, V_CONT_L, cy + 11, V_CONT_W, rowH - 28, 9, false, Colors.textMain, 1);
    }
  });
}

// ── 对外入口 ───────────────────────────────────────────────────

export function renderTimeline(
  events: TimelineEvent[],
  slide:  Wpp.Slide,
  layout: 'horizontal' | 'vertical' = 'horizontal',
  title?: string,  // 保留参数供未来使用，当前不渲染
): void {
  void title;
  const groupStart = slide.Shapes.Count;

  if (layout === 'vertical') {
    renderVerticalTimeline(events, slide);
  } else {
    renderHorizontalTimeline(events, slide);
  }

  groupNewShapes(slide, groupStart);
}
