import { Colors, SlideSize } from '../theme';
import { addModuleTitle, MODULE_TITLE_NAME } from './styleUtils';

const msoRectType = 1 as unknown as Kso.MsoAutoShapeType;

// ppPlaceholderTitle=1, ppPlaceholderCenterTitle=3
const TITLE_TYPES = new Set([1, 3]);

const FRAME_ALT_TEXT = 'rf_frame';
const BORDER = 20; // 四边色带统一宽度（pt）

function setRgb(cf: Wpp.ColorFormat, rgb: number): void {
  cf.ObjectThemeColor = 0 as Kso.MsoThemeColorIndex;
  cf.RGB = rgb;
}

function hideLine(s: Wpp.Shape): void {
  try { s.Line.Visible = 0 as unknown as Kso.MsoTriState; } catch {}
}

// ── ① 背景底色 ────────────────────────────────────────────

function applyBackground(slide: Wpp.Slide): void {
  slide.FollowMasterBackground = 0 as unknown as Kso.MsoTriState;
  const bg = slide.Background;
  bg.Fill.Solid();
  bg.Fill.ForeColor.RGB = Colors.pageBg;
}

// ── ② 装饰边框 ────────────────────────────────────────────

function frameExists(slide: Wpp.Slide): boolean {
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((shapes.Item(i) as any).AlternativeText === FRAME_ALT_TEXT) return true;
    } catch {}
  }
  return false;
}

function addSolidRect(
  slide: Wpp.Slide, left: number, top: number, w: number, h: number, rgb: number,
): Wpp.Shape {
  const s = slide.Shapes.AddShape(msoRectType, left, top, w, h);
  try { s.Fill.Solid(); setRgb(s.Fill.ForeColor, rgb); } catch {}
  hideLine(s);
  return s;
}

function applyFrame(slide: Wpp.Slide, W: number, H: number): void {
  if (frameExists(slide)) return;

  const midX = W / 2;
  const beforeCount = slide.Shapes.Count;

  // 左半 navy 矩形（全高）
  addSolidRect(slide, 0, 0, midX, H, Colors.navy);
  // 右半 red 矩形（全高）
  addSolidRect(slide, midX, 0, W - midX, H, Colors.accent);

  // 内容区矩形（浅灰，四边留 BORDER）
  const contentRect = addSolidRect(
    slide, BORDER, BORDER, W - 2 * BORDER, H - 2 * BORDER, Colors.pageBg,
  );

  // 对称外阴影（产生「悬浮面板」立体感）
  try {
    type ShadowObj = {
      Visible: number;
      OffsetX: number; OffsetY: number;
      Blur: number;
      ForeColor: { RGB: number };
      Transparency: number;
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const shadow = (contentRect as any).Shadow as ShadowObj;
    shadow.Visible      = -1;   // msoTrue
    shadow.OffsetX      = 0;    // 对称扩散，无方向偏移
    shadow.OffsetY      = 0;
    shadow.Blur         = 12;
    shadow.ForeColor.RGB = 0;   // 黑色
    shadow.Transparency = 0.55; // ~45% 不透明
  } catch {}

  // 打组，写 AlternativeText 用于幂等检查，整体 SendToBack
  try {
    const after = slide.Shapes.Count;
    const indices: number[] = [];
    for (let i = beforeCount + 1; i <= after; i++) indices.push(i);

    type SR = { Group(): Wpp.Shape };
    const group = (
      slide.Shapes.Range(indices as unknown as number) as unknown as SR
    ).Group();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (group as any).AlternativeText = FRAME_ALT_TEXT;
    group.ZOrder(1); // msoSendToBack = 1
  } catch {}
}

// ── ③ 标题样式 ────────────────────────────────────────────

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

/** 阶段②：遍历所有 Shape，在幻灯片上 25% 区域找字号最大的文本框 */
function findTitleInShapes(slide: Wpp.Slide, slideH: number): TitleMatch | null {
  const threshold = slideH * 0.25;
  let best: TitleMatch | null = null;
  let bestSize = 0;

  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try {
      const s = shapes.Item(i);
      if ((s.Top as number) > threshold) continue;
      const text = s.TextFrame?.TextRange?.Text?.trim();
      if (!text) continue;
      const size = (s.TextFrame.TextRange.Font.Size as number) ?? 0;
      if (size > bestSize) { bestSize = size; best = { shape: s, text }; }
    } catch {}
  }
  return best;
}

function moduleTitleExists(slide: Wpp.Slide): boolean {
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((shapes.Item(i) as any).Name === MODULE_TITLE_NAME) return true;
    } catch {}
  }
  return false;
}

function applyTitle(slide: Wpp.Slide, slideW: number, slideH: number): void {
  if (moduleTitleExists(slide)) return;

  const match =
    findTitleInPlaceholders(slide) ??
    findTitleInShapes(slide, slideH);
  if (!match) return;

  try { match.shape.Visible = 0 as unknown as Kso.MsoTriState; } catch {}

  // 模块标题置于内容区左上，BORDER(20) + 内边距(10)
  const INNER = 10;
  addModuleTitle(
    slide,
    match.text,
    BORDER + INNER,
    BORDER + INNER,
    slideW - 2 * (BORDER + INNER),
    // number 留空：reformatAll 场景无节号信息
  );
}

// ── ④ 正文字体统一 ────────────────────────────────────────

function applyFonts(slide: Wpp.Slide): void {
  const shapes = slide.Shapes;
  for (let i = 1; i <= shapes.Count; i++) {
    try {
      const s = shapes.Item(i);
      // 跳过边框 Group（无文字，但防御性跳过）
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((s as any).AlternativeText === FRAME_ALT_TEXT) continue;
      const tr = s.TextFrame?.TextRange;
      if (!tr) continue;
      tr.Font.Name = '微软雅黑';
    } catch {}
  }
}

// ── 主入口 ────────────────────────────────────────────────

export function reformatAll(): string {
  const app = window.Application;
  const pres = app?.ActivePresentation;
  if (!pres) throw new Error('请先在 WPS 中打开一个演示文稿');

  type PS = { PageSetup: { SlideWidth: number; SlideHeight: number } };
  const ps = (pres as unknown as PS).PageSetup;
  const slideW = ps?.SlideWidth  ?? SlideSize.width;
  const slideH = ps?.SlideHeight ?? SlideSize.height;

  const total = pres.Slides.Count;
  let done = 0;
  const failed: number[] = [];

  for (let i = 1; i <= total; i++) {
    try {
      const slide = pres.Slides.Item(i);
      applyBackground(slide);
      applyFrame(slide, slideW, slideH);
      applyTitle(slide, slideW, slideH);
      applyFonts(slide);
      done++;
    } catch {
      failed.push(i);
    }
  }

  const suffix = failed.length ? `（第 ${failed.join('、')} 页处理失败）` : '';
  return `✓ 已对 ${done} / ${total} 张幻灯片套用模板样式${suffix}`;
}
