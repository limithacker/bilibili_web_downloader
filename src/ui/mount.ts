// 悬浮按钮 + 居中弹窗的挂载、拖动与位置记忆
import { CSS } from './styles';
import { setRoot, ui, say } from './dom';
import { openDialog, closeDialog, refreshState } from './panel';
import { run } from '../core/engine';
import { S } from '../core/store';
import { POS_KEY } from '../config';

const HOST_ID = 'bb-host';

export interface MountOptions {
  /** 挂载后是否直接打开面板（书签版为 true） */
  autoOpen?: boolean;
}

function createHost(): ShadowRoot {
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = CSS;
  shadow.appendChild(style);

  const fab = document.createElement('button');
  fab.id = 'bbFab';
  fab.type = 'button';
  fab.title = 'B站视频下载';
  fab.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M12 3.5v11"/><path d="M7.2 10 12 14.8 16.8 10"/><path d="M4.5 19.5h15"/></svg>';
  shadow.appendChild(fab);

  const modal = document.createElement('div');
  modal.id = 'bbModal';
  modal.hidden = true;
  modal.innerHTML = '<div id="bbCard">'
    + '<div class="bbHead"><b>B站视频下载</b>'
    + '<button id="bbClose" type="button" title="关闭（Esc）">×</button></div>'
    + '<div id="bbTitle">正在读取当前视频…</div>'
    + '<div id="bbOpts"></div>'
    + '<div id="bbBtns">'
    + '<button data-mode="mp4">合成 MP4</button>'
    + '<button data-mode="mp3" class="alt">提取 MP3</button>'
    + '<button data-mode="m4a" class="ghost">提取 M4A</button>'
    + '<button id="bbStop" class="stop">停止</button>'
    + '</div>'
    + '<div id="bbBar"><i></i></div>'
    + '<div id="bbMsg">点上面的按钮开始</div>'
    + '</div>';
  shadow.appendChild(modal);

  document.body.appendChild(host);

  ui.fab = fab;
  ui.modal = modal;
  ui.bar = shadow.querySelector('#bbBar')!.firstElementChild;
  ui.msg = shadow.querySelector('#bbMsg');
  ui.title = shadow.querySelector('#bbTitle');
  ui.opts = shadow.querySelector('#bbOpts');
  ui.btns = Array.from(shadow.querySelectorAll('#bbBtns button[data-mode]'));
  ui.stop = shadow.querySelector('#bbStop');

  setRoot(shadow);
  bind(shadow, fab);
  return shadow;
}

function bind(shadow: ShadowRoot, fab: HTMLElement): void {
  const closeBtn = shadow.querySelector('#bbClose') as HTMLElement;
  closeBtn.addEventListener('click', closeDialog);

  document.addEventListener('keydown', e => {
    if (ui.opened && e.key === 'Escape') { closeDialog(); e.stopPropagation(); }
  }, true);

  ui.btns.forEach((b: any) => b.addEventListener('click', () => {
    run(b.getAttribute('data-mode'));
  }));

  ui.stop.addEventListener('click', () => {
    S.stopped = true;
    ui.stop.disabled = true;
    say('正在停止（当前这一项下载完就停）…', parseFloat(ui.bar.style.width) || 0);
  });

  /* 拖动 */
  const clampNum = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  let dragging = false, moved = false, sx = 0, sy = 0, sl = 0, st = 0;

  function placeFab(l: number, t: number): { l: number; t: number } {
    const w = fab.offsetWidth || 56, h = fab.offsetHeight || 56;
    const x = clampNum(l, 8, Math.max(8, innerWidth - w - 8));
    const y = clampNum(t, 8, Math.max(8, innerHeight - h - 8));
    fab.style.left = x + 'px';
    fab.style.top = y + 'px';
    return { l: x, t: y };
  }

  function savePos(): void {
    try {
      localStorage.setItem(POS_KEY, JSON.stringify({
        l: parseFloat(fab.style.left) || 0,
        t: parseFloat(fab.style.top) || 0
      }));
    } catch (e) { /* 隐私模式可能禁用 */ }
  }

  function initFabPos(): void {
    let pos: { l: number; t: number } | null = null;
    try { pos = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); } catch (e) { }
    if (pos && typeof pos.l === 'number' && typeof pos.t === 'number') placeFab(pos.l, pos.t);
    else placeFab(innerWidth - 56 - 24, innerHeight - 56 - 24);
  }

  let suppressClick = false;

  fab.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    moved = false;
    sx = e.clientX; sy = e.clientY;
    const r = fab.getBoundingClientRect();
    sl = r.left; st = r.top;
    try { fab.setPointerCapture(e.pointerId); } catch (err) { }
    e.preventDefault();
  });

  fab.addEventListener('pointermove', (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    moved = true;
    fab.classList.add('dragging');
    placeFab(sl + dx, st + dy);
  });

  fab.addEventListener('pointerup', (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    fab.classList.remove('dragging');
    try { fab.releasePointerCapture(e.pointerId); } catch (err) { }
    if (moved) { savePos(); suppressClick = true; }
  });

  fab.addEventListener('pointercancel', () => {
    if (!dragging) return;
    dragging = false;
    fab.classList.remove('dragging');
    if (moved) savePos();
  });

  fab.addEventListener('click', () => {
    if (suppressClick) { suppressClick = false; return; }
    if (ui.opened) { closeDialog(); return; }
    openDialog();
  });

  addEventListener('resize', () => {
    placeFab(parseFloat(fab.style.left) || 0, parseFloat(fab.style.top) || 0);
  });

  initFabPos();
}

export function mount(opts: MountOptions = {}): void {
  if (document.getElementById(HOST_ID)) {
    // 重复注入：已挂载则直接打开
    if (opts.autoOpen) openDialog();
    return;
  }
  createHost();
  if (opts.autoOpen) openDialog();
  else refreshState();
  console.log('%c[B站下载] 已加载，右下角按钮可拖动', 'color:#ff6699;font-weight:bold');
}
