import { Colors, SlideSize } from '../theme';
import { addModuleTitle, MODULE_TITLE_NAME, MODULE_H } from './styleUtils';
import { PageType } from '../intentTypes';

const msoRectType = 1 as unknown as Kso.MsoAutoShapeType;

// ppPlaceholderTitle=1, ppPlaceholderCenterTitle=3
const TITLE_TYPES = new Set([1, 3]);

const FRAME_ALT_TEXT    = 'rf_frame';
const SCALED_NAME       = 'scaled_content';
const BORDER            = 20; // 四边色带统一宽度（pt）

function setRgb(cf: Wpp.ColorFormat, rgb: number): void {
  cf.ObjectThemeColor = 0 as Kso.MsoThemeColorIndex;
  cf.RGB = rgb;
}

function hideLine(s: Wpp.Shape): void {
  try { s.Line.Visible = 0 as unknown as Kso.MsoTriState; } catch {}
}

function shapeIsHidden(s: Wpp.Shape): boolean {
  try { return (s.Visible as unknown as number) === 0; } catch { return false; }
}

function shapeName(s: Wpp.Shape): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  try { return (s as any).Name as string ?? ''; } catch { return ''; }
}

function shapeAltText(s: Wpp.Shape): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  try { return (s as any).AlternativeText as string ?? ''; } catch { return ''; }
}

const SYSTEM_SHAPE_NAMES = new Set([
  MODULE_TITLE_NAME, FRAME_ALT_TEXT, 'slide_title_bar', SCALED_NAME,
]);

function isSystemShape(s: Wpp.Shape): boolean {
  return SYSTEM_SHAPE_NAMES.has(shapeName(s)) || shapeAltText(s) === FRAME_ALT_TEXT;
}

function isPlaceholder(s: Wpp.Shape): boolean {
  try {
    const pf = s.PlaceholderFormat;
    return pf != null && (pf.Type as unknown as number) > 0;
  } catch { return false; }
}

function namedShapeExists(slide: Wpp.Slide, name: string): boolean {
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try { if (shapeName(shapes.Item(i)) === name) return true; } catch {}
  }
  return false;
}

// ── 页面类型识别 ──────────────────────────────────────────

const COVER_LAYOUT_KEYWORDS = ['封面', '标题幻灯片', 'title slide', 'cover'];
const TOC_KEYWORDS           = ['目录', 'contents', 'agenda', '议程'];
const END_KEYWORDS           = ['谢谢', 'thank you', 'thanks'];

export interface SlideClassification {
  type: PageType;
  hint: string;
}

export function getSlideText(slide: Wpp.Slide): string {
  const parts: string[] = [];
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try {
      const text = shapes.Item(i).TextFrame?.TextRange?.Text?.trim();
      if (text) parts.push(text);
    } catch {}
  }
  return parts.join(' ');
}

function getLayoutName(slide: Wpp.Slide): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ((slide as any).Layout?.Name as string) ?? '';
  } catch { return ''; }
}

function hasCenterTitlePlaceholder(slide: Wpp.Slide): boolean {
  try {
    const phs = slide.Shapes.Placeholders;
    for (let i = 1; i <= phs.Count; i++) {
      try {
        const t = phs.Item(i).PlaceholderFormat?.Type as unknown as number;
        if (t === 3) return true; // ppPlaceholderCenterTitle
      } catch {}
    }
  } catch {}
  return false;
}

export function classifySlide(slide: Wpp.Slide, index: number, total: number): SlideClassification {
  // ① Layout 名称（强信号）
  const layoutName = getLayoutName(slide).toLowerCase();
  if (COVER_LAYOUT_KEYWORDS.some(k => layoutName.includes(k))) {
    return { type: 'cover', hint: `版式「${getLayoutName(slide)}」` };
  }

  // ② 居中标题占位符 type=3（强信号，封面/节标题专用）
  if (hasCenterTitlePlaceholder(slide)) {
    return { type: 'cover', hint: '含居中标题占位符' };
  }

  // ③ 文字关键词（弱信号，只保留高置信度词）
  const text  = getSlideText(slide);
  const lower = text.toLowerCase();

  const tocKw = TOC_KEYWORDS.find(k => lower.includes(k));
  if (tocKw) return { type: 'toc', hint: `含「${tocKw}」关键词` };

  const endKw = END_KEYWORDS.find(k => lower.includes(k));
  if (endKw) return { type: 'end', hint: `含「${endKw}」关键词` };

  // ④ 兜底：一律归为正文，由用户在预览步骤修正
  void index; void total;
  return { type: 'content', hint: '普通内容页' };
}

// ── ① 背景底色 ────────────────────────────────────────────

function applyBackground(slide: Wpp.Slide): void {
  slide.FollowMasterBackground = 0 as unknown as Kso.MsoTriState;
  const bg = slide.Background;
  bg.Fill.Solid();
  bg.Fill.ForeColor.RGB = Colors.pageBg;
}

// ── ② 标题样式 ────────────────────────────────────────────

interface TitleMatch { shape: Wpp.Shape; text: string; }

function findTitleInPlaceholders(slide: Wpp.Slide): TitleMatch | null {
  try {
    const phs = slide.Shapes.Placeholders;
    for (let i = 1; i <= phs.Count; i++) {
      try {
        const ph = phs.Item(i);
        const t = (ph.PlaceholderFormat?.Type as unknown as number);
        if (!TITLE_TYPES.has(t)) continue;
        const text = ph.TextFrame?.TextRange?.Text?.trim();
        if (text) return { shape: ph, text };
      } catch {}
    }
  } catch {}
  return null;
}

function findTitleInShapes(slide: Wpp.Slide, slideH: number): TitleMatch | null {
  const threshold = slideH * 0.25;
  let best: TitleMatch | null = null;
  let bestSize = 0;
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try {
      const s = shapes.Item(i);
      if ((s.Top as number) > threshold) continue;
      if (isSystemShape(s)) continue;
      const text = s.TextFrame?.TextRange?.Text?.trim();
      if (!text) continue;
      const size = (s.TextFrame.TextRange.Font.Size as number) ?? 0;
      if (size > bestSize) { bestSize = size; best = { shape: s, text }; }
    } catch {}
  }
  return best;
}

function applyTitle(slide: Wpp.Slide, slideW: number, slideH: number): void {
  if (namedShapeExists(slide, MODULE_TITLE_NAME)) return;

  const match =
    findTitleInPlaceholders(slide) ??
    findTitleInShapes(slide, slideH);
  if (!match) return;

  try { match.shape.Visible = 0 as unknown as Kso.MsoTriState; } catch {}

  addModuleTitle(
    slide,
    match.text,
    BORDER + 10,       // left：内容区左侧留 10pt
    BORDER + 5,        // top：紧贴上方色带，留 5pt 间隙
    slideW - 2 * (BORDER + 10),
  );
}

// ── ③ 原有内容整体缩放 ────────────────────────────────────

function scaleContent(slide: Wpp.Slide, W: number, H: number): void {
  if (namedShapeExists(slide, SCALED_NAME)) return;

  const shapes  = slide.Shapes;
  const indices: number[] = [];

  for (let i = 1; i <= shapes.Count; i++) {
    try {
      const s = shapes.Item(i);
      if (shapeIsHidden(s))  continue; // 已隐藏（如被 applyTitle 处理过的 Placeholder）
      if (isSystemShape(s))  continue; // module_title 等系统形状
      if (isPlaceholder(s))  continue; // Placeholder 无法入组
      indices.push(i);
    } catch {}
  }

  if (indices.length === 0) return;

  const TITLE_GAP = 10; // 标题底部与内容区之间的间距
  const safeL = BORDER;
  const safeT = BORDER + MODULE_H + TITLE_GAP; // 标题下方开始
  const safeW = W - 2 * BORDER;
  const safeH = H - safeT - BORDER;            // 留出下方色带

  try {
    if (indices.length === 1) {
      const s = shapes.Item(indices[0]);
      s.Left   = safeL as unknown as typeof s.Left;
      s.Top    = safeT as unknown as typeof s.Top;
      s.Width  = safeW as unknown as typeof s.Width;
      s.Height = safeH as unknown as typeof s.Height;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (s as any).Name = SCALED_NAME;
    } else {
      type SR = { Group(): Wpp.Shape };
      const group = (
        shapes.Range(indices as unknown as number) as unknown as SR
      ).Group();
      group.Left   = safeL as unknown as typeof group.Left;
      group.Top    = safeT as unknown as typeof group.Top;
      group.Width  = safeW as unknown as typeof group.Width;
      group.Height = safeH as unknown as typeof group.Height;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (group as any).Name = SCALED_NAME;
    }
  } catch {}
}

// ── ④ 装饰边框 ────────────────────────────────────────────

function addSolidRect(
  slide: Wpp.Slide, left: number, top: number, w: number, h: number, rgb: number,
): Wpp.Shape {
  const s = slide.Shapes.AddShape(msoRectType, left, top, w, h);
  try { s.Fill.Solid(); setRgb(s.Fill.ForeColor, rgb); } catch {}
  hideLine(s);
  return s;
}

function applyFrame(slide: Wpp.Slide, W: number, H: number): void {
  if (shapeAltText(slide.Shapes.Item(1)) === FRAME_ALT_TEXT) return; // fast path
  // full scan fallback
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try { if (shapeAltText(shapes.Item(i)) === FRAME_ALT_TEXT) return; } catch {}
  }

  const midX        = W / 2;
  const beforeCount = shapes.Count;

  addSolidRect(slide, 0,    0, midX,        H, Colors.navy);
  addSolidRect(slide, midX, 0, W - midX,    H, Colors.accent);

  const contentRect = addSolidRect(
    slide, BORDER, BORDER, W - 2 * BORDER, H - 2 * BORDER, Colors.pageBg,
  );

  try {
    type GlowObj = { Color: { RGB: number }; Radius: number; Transparency: number };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const glow = (contentRect as any).Glow as GlowObj;
    glow.Color.RGB    = 0;    // 黑色发光
    glow.Radius       = 20;   // 发光半径 20pt
    glow.Transparency = 0.8;  // 80% 透明，效果柔和
  } catch {}

  try {
    const after   = slide.Shapes.Count;
    const idxs    = Array.from({ length: after - beforeCount }, (_, k) => beforeCount + 1 + k);
    type SR = { Group(): Wpp.Shape };
    const group = (shapes.Range(idxs as unknown as number) as unknown as SR).Group();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (group as any).AlternativeText = FRAME_ALT_TEXT;
    group.ZOrder(1); // msoSendToBack
  } catch {}
}

// ── ⑤ 正文字体统一 ────────────────────────────────────────

function applyFonts(slide: Wpp.Slide): void {
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try {
      const s = shapes.Item(i);
      if (isSystemShape(s)) continue;
      const tr = s.TextFrame?.TextRange;
      if (!tr) continue;
      tr.Font.Name = '微软雅黑';
    } catch {}
  }
}

const tick = (): Promise<void> => new Promise(r => setTimeout(r, 0));

// ── 封面 / 结束页 layout（保留原有内容布局，只套外框和字体） ──

async function applyCoverEndLayout(slide: Wpp.Slide, W: number, H: number): Promise<void> {
  applyBackground(slide); await tick();
  applyFrame(slide, W, H); await tick();
  applyFonts(slide);
}

// ── 正文 / 目录 layout（完整五步） ───────────────────────

async function applyContentLayout(slide: Wpp.Slide, W: number, H: number): Promise<void> {
  applyBackground(slide);    await tick();
  applyTitle(slide, W, H);   await tick();
  scaleContent(slide, W, H); await tick();
  applyFrame(slide, W, H);   await tick();
  applyFonts(slide);
}

// ── 主入口 ────────────────────────────────────────────────

export async function reformatAll(
  assignments?: Record<string, PageType>,
  onProgress?: (current: number, total: number) => void,
): Promise<string> {
  const app  = window.Application;
  const pres = app?.ActivePresentation;
  if (!pres) throw new Error('请先在 WPS 中打开一个演示文稿');

  type PS = { PageSetup: { SlideWidth: number; SlideHeight: number } };
  const ps     = (pres as unknown as PS).PageSetup;
  const slideW = ps?.SlideWidth  ?? SlideSize.width;
  const slideH = ps?.SlideHeight ?? SlideSize.height;

  const total  = pres.Slides.Count;
  let   done   = 0;
  const failed: number[] = [];

  for (let i = 1; i <= total; i++) {
    try {
      const slide    = pres.Slides.Item(i);
      const pageType = assignments?.[String(i)] ?? classifySlide(slide, i, total).type;

      if (pageType === 'cover' || pageType === 'end') {
        await applyCoverEndLayout(slide, slideW, slideH);
      } else {
        await applyContentLayout(slide, slideW, slideH);
      }
      done++;
    } catch {
      failed.push(i);
    }

    onProgress?.(i, total);
  }

  const suffix = failed.length ? `（第 ${failed.join('、')} 页处理失败）` : '';
  return `✓ 已对 ${done} / ${total} 张幻灯片套用模板样式${suffix}`;
}
