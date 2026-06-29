import { IntentPayload, TableIntent, ChartIntent, TimelineIntent, ReformatAllIntent } from '../intentTypes';
import { renderTable }        from './tableRenderer';
import { renderChart }        from './chartRenderer';
import { renderTimeline }     from './timelineRenderer';
import { restyleSelection }   from './restyleRenderer';
import { reformatAll }        from './reformatAllRenderer';
import { reformatPreview }    from './reformatPreviewRenderer';

/** 获取当前激活的幻灯片 */
function getActiveSlide(): Wpp.Slide {
  const app = window.Application;
  if (!app?.ActivePresentation) {
    throw new Error('请先在 WPS 中打开一个演示文稿');
  }
  let idx = 1;
  try {
    idx = app.ActiveWindow.View.Slide.SlideIndex;
  } catch {
    // 部分 WPS 版本不支持此路径，降级到第一页
    idx = 1;
  }
  return app.ActivePresentation.Slides.Item(idx);
}

/** 根据 intent 类型调度到对应渲染器，返回自定义成功消息（可选） */
export async function dispatchIntent(
  payload: IntentPayload,
  onProgress?: (current: number, total: number) => void,
): Promise<string | void> {
  switch (payload.intent) {
    case 'reformat_preview':
      return reformatPreview();

    case 'reformat_all':
      return reformatAll((payload as ReformatAllIntent).assignments, onProgress);

    case 'restyle':
      restyleSelection();
      return;

    default:
      break;
  }

  const slide = getActiveSlide();

  switch (payload.intent) {
    case 'table': {
      const p = payload as TableIntent;
      renderTable(p.data, slide, p.title);
      break;
    }

    case 'chart': {
      const p = payload as ChartIntent;
      renderChart(p.chartType, p.title, p.data, slide);
      break;
    }

    case 'timeline': {
      const p = payload as TimelineIntent;
      renderTimeline(p.data.events, slide, p.layout ?? 'horizontal', p.title);
      break;
    }

    case 'swot':
    case 'comparison':
      throw new Error(
        `"${payload.intent}" 类型图表即将支持，敬请期待 🚧`,
      );

    default: {
      const _: never = payload;
      throw new Error(`未知图表类型: ${(_ as IntentPayload).intent}`);
    }
  }
}
