/**
 * 将 CSS #RRGGBB 转为 WPS Office RGB 整数
 * Office 内部存储顺序：R + G*256 + B*65536
 */
export function toWpsRgb(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 0xff;
  const g = (n >> 8)  & 0xff;
  const b =  n        & 0xff;
  return r + g * 256 + b * 65536;
}

export const Colors = {
  headerBg:   toWpsRgb('#1e1b4b'), // 深紫 - 表头背景
  headerText: toWpsRgb('#ffffff'), // 白   - 表头文字
  rowEven:    toWpsRgb('#f3f0ff'), // 浅紫 - 偶数行
  rowOdd:     toWpsRgb('#ffffff'), // 白   - 奇数行
  cellText:   toWpsRgb('#1e1b4b'), // 深紫 - 单元格文字
  border:     toWpsRgb('#a855f7'), // 紫   - 边框
  accent1:    toWpsRgb('#7c3aed'), // 主色
  accent2:    toWpsRgb('#3b82f6'), // 副色
  white:      toWpsRgb('#ffffff'),
  black:      toWpsRgb('#000000'),
} as const;

export const FontSizes = {
  title:  20,
  header: 11,
  cell:   10,
} as const;

// 标准 WPS 演示幻灯片尺寸（单位：磅/pt，10" × 7.5"）
export const SlideSize = {
  width:   720,
  height:  540,
  marginH:  40, // 左右安全边距
  marginV:  40, // 上下安全边距
} as const;
