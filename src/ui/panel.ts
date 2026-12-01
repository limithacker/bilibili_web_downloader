// 面板渲染与状态刷新
import { S } from '../core/store';
import { $, say, ui, ROOT } from './dom';
import {
  fmtMB, memLimit, estimateBytes, getDash, pickStreams, pickRadio,
  readState, currentItem, run
} from '../core/engine';
import type { PageState } from '../types';

export async function pickDir() {
  if (!(window as any).showDirectoryPicker) {
    alert('当前浏览器不支持选择文件夹，请用 Chrome / Edge');
    return;
  }
  try {
    S.dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
    const tip = $('bbDirTip');
    if (tip) tip.textContent = '已选择：' + S.dirHandle!.name;
    const btn = $('bbPickDir');
    if (btn) btn.textContent = '更换文件夹';
  } catch (e) {
    if (e && e.name !== 'AbortError') console.warn('[bb] 选择文件夹失败', e);
  }
}

export function renderOpts(st) {
  ui.opts.innerHTML = '';

  const scopes = [['single', '当前视频' + (st.pages.length > 1 ? '（共 ' + st.pages.length + ' P）' : '')]];
  if (st.season) scopes.push(['season', '整个' + st.season.label + '（' + st.season.episodes.length + ' 个）']);
  if (st.listing) scopes.push(['list', '整个列表（' + st.listing.total + ' 个）']);

  const multiScope = scopes.length > 1;                                  // 有合集/列表才需要选范围
  const needP = st.pages.length > 1 || !!st.season || !!st.listing;      // 有分P或集合才需要选分P
  const big = (st.est || 0) > memLimit();                                // 预估体积超过内存上限
  const qs = st.qualities || [];

  // 什么都没有就不用显示选项区
  if (!multiScope && !needP && !big && !qs.length) return;

  let html = '';

  // 清晰度（当前视频的档位，批量时按「不超过所选」逐集匹配）
  if (qs.length) {
    html += '<div class="bbGroup"><div class="bbLabel">清晰度（仅 MP4 生效）</div>'
      + '<select id="bbQn" class="bbSel">'
      + qs.map((q, i) => '<option value="' + q.id + '"' + (i === 0 ? ' selected' : '') + '>'
          + q.name + '</option>').join('')
      + '</select></div>';
  }

  // 大文件提示：元素常驻，用 hidden 控制，切换清晰度时实时刷新
  html += '<div id="bbBigBox"' + (big ? '' : ' hidden') + '>'
    + '<div class="bbWarn">⚠ 本片约 <b id="bbEstSize">' + (st.est ? fmtMB(st.est) : '?')
    + '</b>，超过内存合成上限<br>需要选择文件夹，边下载边写入磁盘</div>'
    + '<button id="bbPickDir" type="button">' + (S.dirHandle ? '更换文件夹' : '选择文件夹') + '</button>'
    + '<div class="bbDirTip" id="bbDirTip">'
    + (S.dirHandle ? '已选择：' + S.dirHandle!.name : '（MP3 / M4A 模式不需要文件夹）')
    + '</div></div>';

  if (multiScope) {
    html += '<div class="bbGroup"><div class="bbLabel">范围</div>';
    scopes.forEach((s, i) => {
      html += '<label class="bbOpt"><input type="radio" name="bbScope" value="' + s[0] + '"'
        + (i === 0 ? ' checked' : '') + '> ' + s[1] + '</label>';
    });
    html += '</div>';
    html += '<div class="bbRange" id="bbRangeRow" hidden>第 '
      + '<input type="number" id="bbFrom" value="1" min="1"> 到 '
      + '<input type="number" id="bbTo" value="1" min="1"> <span id="bbUnit">个</span></div>';
  }

  if (needP) {
    html += '<div class="bbGroup"><div class="bbLabel">分P（对范围内的每个视频生效）</div>'
      + '<label class="bbOpt"><input type="radio" name="bbPmode" value="first" checked> 仅第 1 个分P</label>'
      + '<label class="bbOpt"><input type="radio" name="bbPmode" value="all"> 全部分P</label>'
      + '<label class="bbOpt"><input type="radio" name="bbPmode" value="custom"> 第 '
      + '<input type="number" id="bbPFrom" value="1" min="1" disabled> 到 '
      + '<input type="number" id="bbPTo" value="1" min="1" disabled> 个分P</label>'
      + '</div>';
  }

  ui.opts.innerHTML = html;

  $('bbPickDir').addEventListener('click', pickDir);

  // 切换清晰度 → 重算预估体积 → 决定要不要文件夹
  const refreshBig = () => {
    const sel = $('bbQn');
    if (!sel || !st.dash) return;
    try {
      const s2 = pickStreams(st.dash, false, Number(sel.value));
      const est = estimateBytes(st.dash, s2);
      st.est = est;
      const sizeEl = $('bbEstSize');
      if (sizeEl) sizeEl.textContent = fmtMB(est);
      $('bbBigBox').hidden = est <= memLimit();
    } catch (e) { /* 忽略，保持原样 */ }
  };
  if ($('bbQn')) $('bbQn').addEventListener('change', refreshBig);

  const syncRange = () => {
    const row = $('bbRangeRow');
    if (!row) return;
    const scope = pickRadio('bbScope') || 'single';
    row.hidden = (scope === 'single');
    if (row.hidden) return;
    const max = scope === 'season' ? st.season.episodes.length : st.listing.total;
    $('bbFrom').max = max;
    $('bbTo').max = max;
    $('bbFrom').value = 1;
    $('bbTo').value = 1;
    $('bbUnit').textContent = scope === 'season' ? '集' : '个';
  };

  ROOT.querySelectorAll('input[name="bbScope"]').forEach(r => r.addEventListener('change', syncRange));
  ROOT.querySelectorAll('input[name="bbPmode"]').forEach(r => r.addEventListener('change', () => {
    const custom = pickRadio('bbPmode') === 'custom';
    $('bbPFrom').disabled = !custom;
    $('bbPTo').disabled = !custom;
  }));

  syncRange();
}


export async function refreshState() {
  S.pageState = null;
  ui.opts.innerHTML = '';
  ui.bar.style.width = '0';
  ui.bar.style.background = '#0d6efd';
  ui.title.textContent = '正在读取当前视频…';
  say('读取页面信息…', 0);
  try {
    S.pageState = await readState();
    const info = await getDash(currentItem());
    S.pageState.dash = info.dash;
    S.pageState.qualities = info.qn;
    const s = pickStreams(info.dash, false, info.qn.length ? info.qn[0].id : 0);
    S.pageState.est = estimateBytes(info.dash, s);

    const QN = { 127: '8K', 126: '杜比视界', 125: 'HDR', 120: '4K', 116: '1080P60',
                 112: '1080P+', 80: '1080P', 74: '720P60', 64: '720P', 32: '480P', 16: '360P' };
    ui.title.textContent = S.pageState.title + '（'
      + (QN[s.video.id] || (Math.min(s.video.width || 0, s.video.height || 0) || '?') + 'P') + '）';
    renderOpts(S.pageState);
    say('点上面的按钮开始', 0);
  } catch (e) {
    ui.title.textContent = '读取失败：' + (e && e.message ? e.message : e);
    say('换个视频页再试试', 0);
    console.error('[bb] 读取状态失败', e);
  }
}

export function openDialog() {
  if (ui.opened) return;
  ui.opened = true;
  ui.modal.hidden = false;
  refreshState();
}

export function closeDialog() {
  if (!ui.opened) return;
  ui.opened = false;
  ui.modal.hidden = true;
}


