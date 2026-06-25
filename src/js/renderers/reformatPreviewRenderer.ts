import { PageType } from '../intentTypes';
import { classifySlide } from './reformatAllRenderer';

const TYPE_LABELS: Record<PageType, string> = {
  cover:   '封面',
  toc:     '目录',
  end:     '结束页',
  content: '正文',
};

interface RunGroup {
  startIndex: number;
  endIndex:   number;
  type:       PageType;
  hint:       string;
}

export function reformatPreview(): string {
  const app  = window.Application;
  const pres = app?.ActivePresentation;
  if (!pres) throw new Error('请先在 WPS 中打开一个演示文稿');

  const total = pres.Slides.Count;
  if (total === 0) return '当前演示文稿没有幻灯片。';

  // 分类所有幻灯片
  const classified = Array.from({ length: total }, (_, k) => {
    const i = k + 1;
    try {
      const slide = pres.Slides.Item(i);
      const { type, hint } = classifySlide(slide, i, total);
      return { index: i, type, hint };
    } catch {
      return { index: i, type: 'content' as PageType, hint: '（读取失败）' };
    }
  });

  // 将连续同类型的正文页合并为一个区间，其他类型单独一行
  const groups: RunGroup[] = [];
  let j = 0;
  while (j < classified.length) {
    const cur = classified[j];
    if (cur.type === 'content') {
      let end = j;
      while (end + 1 < classified.length && classified[end + 1].type === 'content') end++;
      groups.push({ startIndex: cur.index, endIndex: classified[end].index, type: 'content', hint: '普通内容页' });
      j = end + 1;
    } else {
      groups.push({ startIndex: cur.index, endIndex: cur.index, type: cur.type, hint: cur.hint });
      j++;
    }
  }

  // 拼装文字
  const lines: string[] = [`已检测到 ${total} 张幻灯片的页面类型：`, ''];
  for (const g of groups) {
    const pageStr = g.startIndex === g.endIndex
      ? `第 ${g.startIndex} 页`
      : `第 ${g.startIndex}–${g.endIndex} 页`;
    lines.push(`• ${pageStr}（${TYPE_LABELS[g.type]}）：${g.hint}`);
  }
  lines.push('');
  lines.push('如有误判请告知（例如「第3页改为目录」），确认无误请回复「确认」。');

  return lines.join('\n');
}
