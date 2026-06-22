import { getSelectedShape, getSelectionDebugInfo } from '../selectionUtils';
import { applyTableStyle, applyChartStyle } from './styleUtils';

export function restyleSelection(): void {
  const shape = getSelectedShape();

  if (!shape) {
    throw new Error(`未检测到选中元素（${getSelectionDebugInfo()}）`);
  }

  const hasTable = (shape.HasTable as unknown as number) === -1;
  const hasChart = (shape.HasChart as unknown as number) === -1;

  if (hasTable) {
    applyTableStyle(shape);
  } else if (hasChart) {
    applyChartStyle(shape);
  } else {
    const typeHint = (shape.HasTextFrame as unknown as number) === -1
      ? '文本框'
      : '该类型元素';
    throw new Error(`${typeHint}暂不支持样式调整，请选中表格或图表后重试`);
  }
}
