import * as Immutable from 'immutable';
import { AnyAction } from 'redux';
import {
  GETDOCNAME, CREATETASKPANE, NEWDOC, ADDSTRING,
  CLOSEDOC, SETDEMOSPAN, OPENWEB,
} from '../actions/dialog';
import Util from '../js/util';

type DialogState = Immutable.Map<string, unknown>;

const defaultState: DialogState = Immutable.Map({
  docName:  null,
  demoSpan: 'waiting...',
});

export default function dialog(
  state: DialogState = defaultState,
  action: AnyAction,
): DialogState {
  switch (action.type) {
    case GETDOCNAME: {
      const doc = window.Application?.ActivePresentation;
      const textValue = doc ? doc.Name : '当前没有打开任何文档';
      return state.set('docName', textValue);
    }
    case NEWDOC:
      window.Application.Presentations.Add();
      break;
    case CREATETASKPANE: {
      const tsId = window.Application.PluginStorage.getItem('taskpane_id') as unknown as number | null;
      if (!tsId) {
        const pane = window.Application.CreateTaskPane(Util.GetUrlPath() + 'taskpane');
        window.Application.PluginStorage.setItem('taskpane_id', pane.ID);
        pane.Visible = true;
      } else {
        window.Application.GetTaskPane(tsId).Visible = true;
      }
      break;
    }
    case ADDSTRING: {
      const doc = window.Application?.ActivePresentation;
      if (doc?.Slides.Item(1)) {
        const shapes = doc.Slides.Item(1).Shapes;
        const shape  = shapes.Count > 0
          ? shapes.Item(1)
          : shapes.AddTextbox(2, 20, 20, 300, 300);
        shape.TextFrame.TextRange.Text =
          'Hello, wps加载项!' + shape.TextFrame.TextRange.Text;
      }
      break;
    }
    case CLOSEDOC: {
      if (window.Application.Presentations.Count < 2) {
        alert('当前只有一个文档，别关了。');
        break;
      }
      window.Application?.ActivePresentation?.Close();
      break;
    }
    case SETDEMOSPAN:
      return state.set('demoSpan', action.data);
    case OPENWEB: {
      const param = state.get('demoSpan') as string;
      // OAAssist 在部分 WPS 版本中存在
      (window.Application as unknown as { OAAssist?: { ShellExecute(u: string): void } })
        .OAAssist?.ShellExecute(param);
      break;
    }
    default:
      break;
  }
  return state;
}
