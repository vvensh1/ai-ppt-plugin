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

export function loadImage(imageName: string): string {
  const base = window.location.origin +
    window.location.pathname.replace(/\/[^/]*$/, '/');
  return `${base}images/${imageName}.svg`;
}

window.OnRibbonButtonClick = OnRibbonButtonClick;
window.loadImage = loadImage;

export default { OnRibbonButtonClick, loadImage };
