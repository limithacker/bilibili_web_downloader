// Shadow DOM 根节点与共享 UI 引用

export let ROOT: ParentNode = document;

export function setRoot(r: ParentNode): void {
  ROOT = r;
}

export const $ = (id: string): any => (ROOT as any).querySelector('#' + id);

export const ui: {
  bar: any; msg: any; title: any; opts: any;
  btns: any[]; stop: any; modal: any; fab: any; opened: boolean;
} = { bar: null, msg: null, title: null, opts: null, btns: [], stop: null, modal: null, fab: null, opened: false };

export function say(text: string, pct?: number): void {
  if (ui.msg) ui.msg.textContent = text;
  if (typeof pct === 'number' && ui.bar) {
    ui.bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
  }
}

export function lock(v: boolean): void {
  ui.btns.forEach(b => { b.disabled = v; });
  if (ui.stop) {
    ui.stop.style.display = v ? '' : 'none';
    ui.stop.disabled = !v;
  }
}
