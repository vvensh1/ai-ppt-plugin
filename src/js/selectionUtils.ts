const SHAPE_SELECTION_TYPES = new Set([2, 3]);

let cachedShape: Wpp.Shape | null = null;

// 最近 8 条事件日志，诊断用
const eventLog: string[] = [];
function log(msg: string) {
  eventLog.push(msg);
  if (eventLog.length > 8) eventLog.shift();
}

/** 在 TaskPane 挂载时调用一次，监听 WPS 画布选区变化。 */
export function initSelectionListener(): void {
  try {
    window.Application.ApiEvent.AddApiEventListener(
      'WindowSelectionChange',
      (sel: Wpp.Selection) => {
        const t = sel.Type as unknown as number;
        log(`evt type=${t}`);

        if (!SHAPE_SELECTION_TYPES.has(t)) return;

        // 先尝试用事件回调里的 sel 对象
        let shape = tryGetShape(sel);

        // type=3 时 sel.ShapeRange 常抛异常，fallback 到直接读 ActiveWindow
        if (!shape && t === 3) {
          try {
            const liveSel = window.Application.ActiveWindow.Selection;
            shape = tryGetShape(liveSel);
            log(`fallback liveType=${liveSel.Type as unknown as number} shape=${shape ? 'ok' : 'null'}`);
          } catch (e) {
            log(`fallback err:${e}`);
          }
        }

        if (shape) {
          cachedShape = shape;
          log(`cached ok`);
        } else {
          log(`shape null`);
        }
      },
    );
    log('listener registered');
  } catch (e) {
    log(`init err:${e}`);
  }
}

function tryGetShape(sel: Wpp.Selection): Wpp.Shape | null {
  try {
    const sr = sel.ShapeRange;
    if (sr.Count >= 1) return sr.Item(1);
    return null;
  } catch {
    return null;
  }
}

export function getSelectedShape(): Wpp.Shape | null {
  return getLiveShape() ?? cachedShape;
}

function getLiveShape(): Wpp.Shape | null {
  const app = window.Application;
  if (!app?.ActivePresentation) return null;
  let sel: Wpp.Selection;
  try { sel = app.ActiveWindow.Selection; } catch { return null; }
  const t = sel.Type as unknown as number;
  if (!SHAPE_SELECTION_TYPES.has(t)) return null;
  return tryGetShape(sel);
}

export function getSelectionDebugInfo(): string {
  try {
    const app = window.Application;
    if (!app) return 'app=null';
    if (!app.ActivePresentation) return 'no-ppt';
    const hasApiEvent = !!(app as unknown as { ApiEvent?: unknown }).ApiEvent;
    let selType = -1;
    try { selType = app.ActiveWindow.Selection.Type as unknown as number; } catch {}
    return `liveType=${selType} cached=${cachedShape ? 'yes' : 'no'} apiEvent=${hasApiEvent} log=[${eventLog.join('|')}]`;
  } catch (e) {
    return `err:${e}`;
  }
}
