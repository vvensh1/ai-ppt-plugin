// src/components/ribbon.js

// 全局缓存 TaskPane 实例
let g_taskPane = null;

/**
 * 核心点击事件
 */
export function OnRibbonButtonClick(control) {
    if (control.Id === "btn_open_ai") {
        // 主页面与 TaskPane 同源，直接用 window.location.origin 拼 hash 路由
        // 避免依赖 PluginStorage.WpsPluginUrl（仅 wpsjs debug 模式下才有值）
        let base = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '/');
        let url = base + "#/taskpane";
        
        if (!g_taskPane) {
            // 创建右侧侧边栏单例
            g_taskPane = wps.CreateTaskPane(url);
            g_taskPane.DockPosition = 4; // 4 代表右侧固定停靠
            g_taskPane.Width = 350;      // 宽度 350px
        }
        // Toggle 状态切换
        g_taskPane.Visible = !g_taskPane.Visible;
    }
}

// ======= 以下是抹平环境差异的关键代码 =======

// 1. 强行挂载到全局 window 对象，确保 WPS 核心底层能够跨沙盒直接调用
window.OnRibbonButtonClick = OnRibbonButtonClick;

// 2. 满足 React / Vite 编译器的默认导出规范，彻底消除 image_b49160.png 中的第二个红色报错
const ribbonExports = {
    OnRibbonButtonClick
};
export default ribbonExports;