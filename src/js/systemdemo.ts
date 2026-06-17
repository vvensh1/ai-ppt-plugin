interface SystemParam {
  filepath?: string;
  Index?:    string;
  [key: string]: unknown;
}

type ParamInput = string | SystemParam;

function parse(param: ParamInput): SystemParam {
  return typeof param === 'string' ? JSON.parse(param) as SystemParam : param;
}

function openOfficeFileFromSystemDemo(param: ParamInput): Record<string, unknown> {
  const obj = parse(param);
  alert('从业务系统传过来的参数为：' + JSON.stringify(obj));
  return { 'wps加载项返回': String(obj.filepath) + ', 这个地址给的不正确' };
}

function InvokeFromSystemDemo(param: ParamInput): Record<string, unknown> {
  const obj = parse(param);
  switch (obj.Index) {
    case 'getDocumentName': {
      const docName = window.Application?.ActivePresentation?.Name ?? '';
      return { 当前打开的文件名为: docName };
    }
    case 'newDocument': {
      const doc = window.Application.Presentations.Add();
      return { 操作结果: '新建文档成功，文档名为：' + doc.Name };
    }
    case 'OpenFile': {
      // OpenFromUrl 在部分 WPS 版本中存在，使用类型断言兼容
      (window.Application.Presentations as unknown as { OpenFromUrl(path: string): void })
        .OpenFromUrl(String(obj.filepath));
      return { 操作结果: '打开文件成功' };
    }
    default:
      return { 其它xxx: '' };
  }
}

export default { openOfficeFileFromSystemDemo, InvokeFromSystemDemo };
