interface RibbonControl {
  Id: string;
}

let g_taskPane: WPS.CustomTaskpane | null = null;

export function OnRibbonButtonClick(control: RibbonControl): void {
  if (control.Id === 'btn_open_ai') {
    const base = window.location.origin +
      window.location.pathname.replace(/\/[^/]*$/, '/');
    const url  = base + '#/taskpane';

    if (!g_taskPane) {
      g_taskPane = wps.CreateTaskPane(url);
      g_taskPane.DockPosition = 4;
      g_taskPane.Width = 350;
    }
    g_taskPane.Visible = !g_taskPane.Visible;
  }
}

window.OnRibbonButtonClick = OnRibbonButtonClick;

export default { OnRibbonButtonClick };
