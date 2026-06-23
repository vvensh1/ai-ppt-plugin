import { Colors, SlideSize } from '../theme';
import { addSlideTitle } from './styleUtils';

// ppPlaceholderTitle=1, ppPlaceholderCenterTitle=3
const TITLE_TYPES = new Set([1, 3]);

function applyBackground(slide: Wpp.Slide): void {
  slide.FollowMasterBackground = 0 as unknown as Kso.MsoTriState;
  const bg = slide.Background;
  bg.Fill.Solid();
  bg.Fill.ForeColor.RGB = Colors.pageBg;
}

interface TitleMatch { shape: Wpp.Shape; text: string; }

/** 阶段①：从 PPT 内置 Placeholder 找标题（type=1 Title / type=3 CenterTitle） */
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
      // 只看上四分之一区域内的形状
      if ((s.Top as number) > threshold) continue;
      const text = s.TextFrame?.TextRange?.Text?.trim();
      if (!text) continue;
      const size = (s.TextFrame.TextRange.Font.Size as number) ?? 0;
      if (size > bestSize) { bestSize = size; best = { shape: s, text }; }
    } catch {}
  }
  return best;
}

function applyTitle(slide: Wpp.Slide, slideW: number, slideH: number): void {
  const match =
    findTitleInPlaceholders(slide) ??
    findTitleInShapes(slide, slideH);
  if (!match) return;

  // 隐藏原始标题形状（不删，保留文字备查）
  try { match.shape.Visible = 0 as unknown as Kso.MsoTriState; } catch {}
  addSlideTitle(slide, match.text, slideW);
}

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

  for (let i = 1; i <= total; i++) {
    try {
      const slide = pres.Slides.Item(i);
      applyBackground(slide);
      applyTitle(slide, slideW, slideH);
      done++;
    } catch {}
  }

  return `✓ 已对 ${done} / ${total} 张幻灯片套用背景与标题样式`;
}
