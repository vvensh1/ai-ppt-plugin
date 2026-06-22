import { getSelectedShape, getSelectionDebugInfo } from '../selectionUtils';
import { applyTableStyle, applyChartStyle } from './styleUtils';

function getActiveSlide(): Wpp.Slide {
  const app = window.Application;
  if (!app?.ActivePresentation) throw new Error('请先在 WPS 中打开一个演示文稿');
  let idx = 1;
  try { idx = app.ActiveWindow.View.Slide.SlideIndex; } catch {}
  return app.ActivePresentation.Slides.Item(idx);
}

export function restyleSelection(): void {
  const shape = getSelectedShape();

  if (!shape) {
    throw new Error(`未检测到选中元素（${getSelectionDebugInfo()}）`);
  }

  const hasTable = (shape.HasTable as unknown as number) === -1;
  const hasChart = (shape.HasChart as unknown as number) === -1;

  if (hasTable) {
    const slide = getActiveSlide();
    applyTableStyle(shape, slide);
  } else if (hasChart) {
    applyChartStyle(shape);
  } else {
    const typeHint = (shape.HasTextFrame as unknown as number) === -1
      ? '文本框'
      : '该类型元素';
    throw new Error(`${typeHint}暂不支持样式调整，请选中表格或图表后重试`);
  }
}
