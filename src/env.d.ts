/// <reference path="../node_modules/wpp-jsapi-declare/index.d.ts" />

// window 扩展：ribbon 对象挂载到全局供 WPS 调用
interface Window {
  ribbon?: unknown;
  OnRibbonButtonClick?: (control: { Id: string }) => void;
  loadImage?: (imageName: string) => string;
}

// CSS / 静态资源模块声明
declare module '*.css' { const classes: Record<string, string>; export default classes; }
declare module '*.svg' { const src: string; export default src; }
declare module '*.png' { const src: string; export default src; }
declare module '*.jpg' { const src: string; export default src; }
