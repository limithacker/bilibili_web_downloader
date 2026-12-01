// 核心逻辑：页面取数、取流、下载、合并、队列与执行
import { S, sleep } from './store';
import { SOURCES, CHUNK, WASM_BYTES, GAP, TYPES, MB_MB, MB_URLS } from '../config';
import { $, say, lock, ui, ROOT } from '../ui/dom';
import type { Dash, Streams, PlayItem, PageState, Quality } from '../types';

export async function readBangumiState() {
  const arc = ((((window.__playinfo__ || {}).result) || {}).arc)
           || ((((window.__PLAYURL_HYDRATE_DATA__ || {}).result) || {}).arc) || {};
  let seasonId = Number((location.pathname.match(/\/ss(\d+)/) || [])[1] || 0);
  const epFromUrl = Number((location.pathname.match(/\/ep(\d+)/) || [])[1] || 0);

  if (!seasonId && arc.aid) {
    const v = await api('https://api.bilibili.com/x/web-interface/view?aid=' + arc.aid)
      .catch(() => null);
    seasonId = (v && v.data && v.data.season_id) || 0;
  }

  let eps = [], seasonTitle = document.title;
  if (seasonId) {
    const j = await api('https://api.bilibili.com/pgc/view/web/season?season_id=' + seasonId);
    if (j.code === 0) {
      eps = (j.result && j.result.episodes) || [];
      seasonTitle = (j.result && j.result.title) || seasonTitle;
    }
  }

  let cur = eps.find(e => e.id === epFromUrl);
  if (!cur) cur = eps.find(e => e.aid === arc.aid && e.cid === arc.cid);
  if (!cur) cur = eps[0] || { id: epFromUrl, aid: arc.aid, cid: arc.cid, bvid: arc.bvid, title: '' };

  const epName = e => String((e && (e.long_title || e.title)) || '').trim();
  const episodes = eps.map(e => ({
    bvid: e.bvid,
    aid: e.aid,
    cid: e.cid,
    epId: e.id,
    title: epName(e),
    badge: e.badge || ''
  }));

  return {
    kind: 'bangumi',
    bvid: cur.bvid,
    aid: cur.aid,
    cid: cur.cid,
    epId: cur.id,
    title: seasonTitle + (epName(cur) ? ' ' + epName(cur) : ''),
    pages: [{ page: 1, cid: cur.cid }],
    season: episodes.length > 1
      ? { label: '剧集', title: seasonTitle, episodes: episodes }
      : null
  };
}

// 只读页面状态，不发请求（列表按需懒加载，避免大列表卡住面板）
export async function readState(): Promise<PageState> {
  const st = window.__INITIAL_STATE__ || {};
  const vd = st.videoData || {};
  if (!vd.bvid && !st.mediaListInfo && /^\/bangumi\/play\//.test(location.pathname)) {
    return await readBangumiState();
  }
  const bvid = (location.pathname.match(/BV[0-9A-Za-z]{10}/) || [])[0] || vd.bvid;
  if (!bvid) throw new Error('当前页面不是视频页');

  const pn = Number(new URLSearchParams(location.search).get('p') || 1);
  const pages = (vd.pages || []).map(p => ({ page: p.page, cid: p.cid }));
  const cur = pages.find(p => p.page === pn) || { cid: vd.cid, page: pn };

  // 合集：ugc_season.sections[].episodes[]，每个 episode 自带 pages[].cid
  let season = null;
  if (vd.ugc_season) {
    const eps = [];
    (vd.ugc_season.sections || []).forEach(sec => {
      (sec.episodes || []).forEach(ep => {
        eps.push({
          bvid: ep.bvid,
          aid: ep.aid,
          title: (ep.title || (ep.arc && ep.arc.title) || '').trim(),
          pages: (ep.pages || []).map(p => ({ page: p.page, cid: p.cid }))
        });
      });
    });
    if (eps.length > 1) {
      season = { label: '合集', title: vd.ugc_season.title || '', episodes: eps };
    }
  }

  // 「播放全部」列表页：只有总数，条目在下载时按区间懒加载
  let listing = null;
  const total = Number(st.listTotal || (st.mediaListInfo && st.mediaListInfo.media_count) || 0);
  if (st.playlist && st.mediaListInfo && /^\/list\//.test(location.pathname)) {
    if (total > 1) {
      listing = {
        label: '列表',
        title: st.mediaListInfo.title || '',
        total: total,
        sid: st.playlist.id
      };
    }
  }

  return { bvid, aid: vd.aid, cid: cur.cid, title: vd.title, pn, pages, season, listing };
}

export async function api(url) {
  const r = await fetch(url, { credentials: 'include', cache: 'no-store' });
  return r.json();
}

// 按需读取「播放全部」列表：oid 作游标从 0 翻页，凑够 need 条就停
export async function fetchMediaListUntil(sid, need, onProgress) {
  const base = 'https://api.bilibili.com/x/v2/medialist/resource/list'
    + '?out_referer=&mobi_app=web&type=1&biz_id=' + sid
    + '&ps=20&desc=true&sort_field=1&tid=0&bvid=&otype=2&with_count=true&oid=';
  const map = new Map();
  let anchor = '0';

  for (let i = 0; i < 120; i++) {
    const j = await api(base + anchor);
    if (j.code !== 0) throw new Error('列表接口 ' + j.code + '：' + (j.message || ''));

    const list = (j.data && j.data.media_list) || [];
    let added = 0;
    for (const it of list) {
      if (it && it.id && !map.has(it.id)) { map.set(it.id, it); added++; }
    }
    if (onProgress) onProgress(map.size, need);

    if (map.size >= need) break;
    if (!list.length || !j.data.has_more || added === 0) break;

    anchor = String(list[list.length - 1].id);
    await sleep(180);
  }

  return Array.from(map.values()).sort((a, b) => (a.index || 0) - (b.index || 0)).slice(0, need);
}

// 从 playurl 根级取清晰度列表，和 dash 一起返回
export function packPlayurl(d) {
  const ids = d.accept_quality || [];
  const names = d.accept_description || [];
  const qn = ids.map((id, i) => ({ id: Number(id), name: names[i] || (id + 'P') }));
  return { dash: d.dash, qn };
}

export async function getDash(item, maxQn?: number) {
  const qnParam = '&qn=' + (maxQn || 127);

  // 番剧（PGC）必须走 ep_id 接口；普通视频走 avid+cid
  if (item.epId) {
    const j = await api('https://api.bilibili.com/pgc/player/web/playurl'
      + '?ep_id=' + item.epId + qnParam + '&fnver=0&fnval=4048&fourk=1&platform=pc');
    const d = j.result || j.data;
    if (j.code === 0 && d && d.dash && (d.dash.video || []).length) return packPlayurl(d);
    // 番剧拿不到 DASH：多半是没大会员（只能试看 6 分钟），或地区限制
    if (j.code === 0 && d && d.is_preview) {
      throw new Error('该内容需要大会员（当前账号大会员状态：未开通/已过期），只能拿到试看片段');
    }
    throw new Error('番剧取流失败：' + (j.code === 0 ? '没有 DASH 流' : (j.message || ('code ' + j.code))));
  }

  const url = 'https://api.bilibili.com/x/player/wbi/playurl'
    + '?avid=' + item.aid + '&bvid=' + (item.bvid || '') + '&cid=' + item.cid
    + qnParam + '&fnver=0&fnval=4048&fourk=1';
  const j = await api(url);
  if (j.code !== 0) throw new Error('playurl ' + j.code + '：' + j.message);
  if (!j.data || !j.data.dash) throw new Error('没有 DASH 流（可能需要登录）');
  return packPlayurl(j.data);
}

export function pickStreams(dash, needAudio, maxQn) {
  const vids = dash.video || [];
  if (!vids.length) throw new Error('没有可用的视频流');

  // 只保留 ≤ 所选清晰度的；一档都没有就退回全部
  let eligible = vids;
  if (maxQn) {
    const under = vids.filter(v => v.id <= maxQn);
    if (under.length) eligible = under;
  }
  const top = Math.max(...eligible.map(v => v.id));
  let pool = eligible.filter(v => v.id === top);
  const avc = pool.filter(v => v.codecid === 7 || /^avc/i.test(v.codecs || ''));
  if (avc.length) pool = avc;
  const video = pool.reduce((a, b) => (b.bandwidth > a.bandwidth ? b : a));

  const auds = (dash.audio || []).slice();
  const audio = auds.length ? auds.reduce((a, b) => (b.bandwidth > a.bandwidth ? b : a)) : null;
  if (needAudio && !audio) throw new Error('这个视频没有音频轨道');

  const urls = s => {
    if (!s) return [];
    // 普通接口是 base_url/backup_url，PGC 接口是 baseUrl/backupUrl
    const base = s.base_url || s.baseUrl;
    const backup = s.backup_url || s.backupUrl || [];
    const all = [base].concat(backup).filter(Boolean);
    const uniq = [];
    all.forEach(u => { if (uniq.indexOf(u) < 0) uniq.push(u); });
    uniq.sort((a, b) => (/bilivideo\.com/.test(b) ? 1 : 0) - (/bilivideo\.com/.test(a) ? 1 : 0));
    return uniq;
  };
  return { video, audio, vURLs: urls(video), aURLs: urls(audio) };
}

/* ---------------------------- ffmpeg S.worker ---------------------------- */
export const WORKER_SRC = [
  'let ff=null;',
  'self.onmessage=async(e)=>{',
  '  const {id,cmd,data}=e.data;',
  '  try{',
  '    if(cmd==="load"){',
  '      importScripts(data.coreURL);',
  '      ff=await self.createFFmpegCore({mainScriptUrlOrBlob:data.coreURL+"#"+btoa(JSON.stringify({wasmURL:data.wasmURL}))});',
  '      try{ ff.setLogger(m=>self.postMessage({type:"log",msg:m.message})); }catch(_){}',
  '      try{ ff.setProgress(p=>self.postMessage({type:"progress",data:p})); }catch(_){}',
  '      self.postMessage({id,ok:true});',
  '    } else if(cmd==="write"){',
  '      ff.FS.writeFile(data.path,new Uint8Array(data.buf));',
  '      self.postMessage({id,ok:true});',
  '    } else if(cmd==="exec"){',
  '      ff.exec.apply(ff,data.args);',
  '      self.postMessage({id,ok:true,ret:ff.ret});',
  '    } else if(cmd==="read"){',
  '      const out=ff.FS.readFile(data.path);',
  '      self.postMessage({id,ok:true,buf:out.buffer},[out.buffer]);',
  '    } else if(cmd==="unlink"){',
  '      try{ ff.FS.unlink(data.path); }catch(_){}',
  '      self.postMessage({id,ok:true});',
  '    }',
  '  }catch(err){ self.postMessage({id,ok:false,err:String(err&&err.message||err)}); }',
  '};'
].join('\n');


export function newWorker() {
  const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
  const w = new Worker(url);
  w.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'log') { console.log('[ffmpeg]', m.msg); return; }
    if (m.type === 'progress') { if (S.execProgress) S.execProgress(m.data); return; }
    const p = S.pending.get(m.id);
    if (!p) return;
    S.pending.delete(m.id);
    m.ok ? p.resolve(m) : p.reject(new Error(m.err));
  };
  w.onerror = (e) => {
    console.error('[bb] S.worker error', e.message);
    S.pending.forEach(p => p.reject(new Error('S.worker 出错：' + e.message)));
    S.pending.clear();
  };
  return w;
}

export function wcall(cmd: string, data?: any, transfer?: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const id = ++S.seq;
    S.pending.set(id, { resolve, reject });
    S.worker.postMessage({ id, cmd, data }, transfer || []);
    setTimeout(() => {
      if (S.pending.has(id)) { S.pending.delete(id); reject(new Error('S.worker 超时：' + cmd)); }
    }, 600000);
  });
}

// 带进度的 fetch（wasm 有 32MB，必须让用户看到）
export async function fetchBuf(url: string, onPct?: (got: number, total: number) => void, expectedSize?: number): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  // 注意：CDN 可能对 wasm 做 gzip/br 压缩，此时 content-length 是压缩后的大小，
  // 而 fetch 给的是解压后的字节；跨域又读不到 content-encoding，
  // 所以这里动态判断：一旦实际字节超过声明长度，就把总数当成未知。
  let total = expectedSize || Number(r.headers.get('content-length') || 0);
  const reader = r.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total && got > total) total = 0;      // 声明长度不可信了
    if (onPct) onPct(got, total);
  }
  const buf = new Uint8Array(got);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.length; }
  return buf.buffer;
}


export async function ensureWorker(onPct) {
  if (S.workerReady) return;
  if (!S.worker) S.worker = newWorker();

  let lastErr = null;
  for (const src of SOURCES) {
    try {
      onPct(0, 0, 'js', src.name);
      const coreBuf = await fetchBuf(src.core);
      const wasmBuf = await fetchBuf(src.wasm, (got, total) => onPct(got, total, 'wasm', src.name), WASM_BYTES);

      const coreURL = URL.createObjectURL(new Blob([coreBuf], { type: 'text/javascript' }));
      const wasmURL = URL.createObjectURL(new Blob([wasmBuf], { type: 'application/wasm' }));

      await wcall('load', { coreURL: coreURL, wasmURL: wasmURL });
      S.workerReady = true;
      console.log('[bb] ffmpeg 就绪，来源：' + src.name);
      return;
    } catch (e) {
      lastErr = e;
      console.warn('[bb] ffmpeg 源不可用：' + src.name + ' - ' + (e && e.message));
      if (S.worker) { try { S.worker.terminate(); } catch (_) {} S.worker = newWorker(); S.pending.clear(); }
    }
  }
  throw new Error('所有 ffmpeg 源都不可用（' + (lastErr && lastErr.message) + '）');
}

/* ------------------------------ 下载 ------------------------------ */
export async function headSize(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { Range: 'bytes=0-0' } });
      const cr = r.headers.get('content-range');
      if (cr) return parseInt(cr.split('/')[1], 10);
      return Number(r.headers.get('content-length') || 0);
    } catch (e) { await sleep(600); }
  }
  return 0;
}

// 边下边把每个分块交给 sink；失败会换 CDN / 重试
export async function downloadInto(urls, sink, label, onProgress) {
  const total = await headSize(urls[0]);
  let got = 0, idx = 0;

  for (let start = 0; ; start += CHUNK) {
    if (S.stopped) throw new Error('已停止');
    const end = start + CHUNK - 1;
    let buf = null, lastErr = null;

    for (let a = 0; a < 3 + urls.length; a++) {
      const u = urls[idx % urls.length];
      try {
        const r = await fetch(u, { headers: { Range: 'bytes=' + start + '-' + end } });
        if (r.status === 416) { buf = new Uint8Array(0); break; }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        buf = new Uint8Array(await r.arrayBuffer());
        break;
      } catch (e) { lastErr = e; idx++; await sleep(400); }
    }
    if (buf === null) throw lastErr || new Error('下载失败');

    if (buf.length) { await sink(buf); got += buf.length; }
    onProgress(got, total, label);
    if (buf.length < CHUNK) break;
  }
  return got;
}

export async function download(urls, label, onProgress) {
  const parts = [];
  await downloadInto(urls, async chunk => { parts.push(chunk); }, label, onProgress);
  let got = 0;
  for (const p of parts) got += p.length;
  const out = new Uint8Array(got);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

/* --------------------------- 流式写盘（大文件） --------------------------- */
export const fmtMB = n => (n / MB_MB).toFixed(n >= 1048576 ? 0 : 1) + 'MB';

// 阈值跟着设备内存走：8G 以上 900MB，4~8G 600MB，更低 350MB
export function memLimit() {
  const gb = (navigator as any).deviceMemory || 4;
  if (gb >= 8) return 900 * MB_MB;
  if (gb >= 4) return 600 * MB_MB;
  return 350 * MB_MB;
}

export function estimateBytes(dash, s) {
  const dur = Number(dash.duration || 0);
  let n = 0;
  const add = x => {
    if (!x) return;
    if (x.size) n += x.size;
    else if (x.bandwidth && dur) n += x.bandwidth * dur / 8;
  };
  add(s.video);
  add(s.audio);
  return n;
}

export async function downloadToFile(urls, handle, label, onProgress) {
  const w = await handle.createWritable();
  try {
    await downloadInto(urls, async chunk => { await w.write(chunk); }, label, onProgress);
  } finally {
    await w.close().catch(() => {});
  }
}

export async function ensureMediabunny(onPct?: any) {
  if (window.Mediabunny) return window.Mediabunny;
  if (!S.mbPromise) {
    S.mbPromise = (async () => {
      let lastErr = null;
      for (const u of MB_URLS) {
        try {
          const r = await fetch(u);
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const code = await r.text();
          const tag = document.createElement('script');
          tag.textContent = code;
          document.head.appendChild(tag);
          tag.remove();
          if (window.Mediabunny) return window.Mediabunny;
          throw new Error('脚本未挂上 Mediabunny');
        } catch (e) { lastErr = e; }
      }
      throw new Error('流式组件加载失败：' + (lastErr && lastErr.message));
    })();
  }
  try {
    return await S.mbPromise;
  } catch (e) { S.mbPromise = null; throw e; }
}

// 用 mediabunny 把两个 m4s 直接封装成 mp4，边写边落盘（不重编码）
export async function muxFiles(vFile, aFile, outHandle, onPct) {
  const M = await ensureMediabunny(onPct);
  const vin = new M.Input({ source: new M.BlobSource(vFile), formats: M.ALL_FORMATS });
  const ain = new M.Input({ source: new M.BlobSource(aFile), formats: M.ALL_FORMATS });

  const vt = await vin.getPrimaryVideoTrack();
  if (!vt) throw new Error('解析不到视频轨');
  const at = await ain.getPrimaryAudioTrack();
  const dur = Number(await vt.computeDuration().catch(() => 0)) || 0;

  const ws = await outHandle.createWritable();
  const out = new M.Output({
    format: new M.Mp4OutputFormat(),
    target: new M.StreamTarget(ws, { chunked: true })
  });

  const vsrc = new M.EncodedVideoPacketSource(await vt.getCodec());
  const asrc = at ? new M.EncodedAudioPacketSource(await at.getCodec()) : null;
  out.addVideoTrack(vsrc);
  if (asrc) out.addAudioTrack(asrc);
  await out.start();

  const vsink = new M.EncodedPacketSink(vt);
  const asink = at ? new M.EncodedPacketSink(at) : null;
  const vmeta = { decoderConfig: await vt.getDecoderConfig() };
  const ameta = asink ? { decoderConfig: await at.getDecoderConfig() } : null;

  let vp = await vsink.getFirstPacket();
  let ap = asink ? await asink.getFirstPacket() : null;
  let fv = true, fa = true;

  // 按时间戳归并，避免 mediabunny 缓存整轨
  while (vp || ap) {
    if (S.stopped) throw new Error('已停止');
    if (vp && (!ap || vp.timestamp <= ap.timestamp)) {
      await vsrc.add(vp, fv ? vmeta : undefined);
      fv = false;
      if (dur) onPct(Math.min(100, vp.timestamp / dur * 100),
        '合成中 ' + Math.round(vp.timestamp / dur * 100) + '%');
      vp = await vsink.getNextPacket(vp);
    } else {
      await asrc.add(ap, fa ? ameta : undefined);
      fa = false;
      ap = await asink.getNextPacket(ap);
    }
  }

  vsrc.close();
  if (asrc) asrc.close();
  await out.finalize();
}

export async function processOneStreaming(s, outName, onPct) {
  if (!S.dirHandle) throw new Error('文件过大，请先点「选择文件夹」');

  const stamp = Date.now();
  const vTmp = '.bb' + stamp + 'v.m4s';
  const aTmp = '.bb' + stamp + 'a.m4s';

  try {
    const vh = await S.dirHandle.getFileHandle(vTmp, { create: true });
    await downloadToFile(s.vURLs, vh, '视频', (got, total) => {
      onPct(2 + (total ? got / total : 0) * 46,
        '写盘·视频 ' + fmtMB(got) + (total ? ' / ' + fmtMB(total) : ''));
    });

    const ah = await S.dirHandle.getFileHandle(aTmp, { create: true });
    await downloadToFile(s.aURLs, ah, '音频', (got, total) => {
      onPct(50 + (total ? got / total : 0) * 8,
        '写盘·音频 ' + fmtMB(got) + (total ? ' / ' + fmtMB(total) : ''));
    });

    onPct(60, '加载流式组件…');
    await ensureMediabunny();
    onPct(64, '合成中…');

    const oh = await S.dirHandle.getFileHandle(outName, { create: true });
    await muxFiles(await vh.getFile(), await ah.getFile(), oh, (pct, text) => {
      onPct(64 + pct * 0.34, text);
    });

    return { streamed: true, name: outName };
  } finally {
    await S.dirHandle.removeEntry(vTmp).catch(() => {});
    await S.dirHandle.removeEntry(aTmp).catch(() => {});
  }
}

/* ------------------------------ 保存 ------------------------------ */
export const safeName = s => String(s || 'video')
  .replace(/[\\/:*?"<>|\r\n\t]/g, '_').replace(/\s+/g, ' ').slice(0, 80) || 'video';

export function fallbackDownload(bytes, name, mime) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 立刻 revoke 可能让下载还没开始就失效，隔一段时间再释放
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  console.log('[bb] 已触发下载 ' + name);
}

/* --------------------------- 单个视频处理 --------------------------- */
// onPct(pct, text) 中 pct 是「这个视频内部」的 0~100
export async function processOne(mode, item, onPct, outName, maxQn): Promise<any> {
  const info = await getDash(item, maxQn);
  const dash = info.dash;
  const s = pickStreams(dash, mode !== 'mp4', maxQn);
  console.log('[bb] 清晰度 ' + s.video.id + '（' + (s.video.width || '?') + 'x'
    + (s.video.height || '?') + '）' + (maxQn ? '，上限 ' + maxQn : ''));

  // MP4 模式且预估体积超过内存阈值 → 走流式写盘
  if (mode === 'mp4') {
    const est = estimateBytes(dash, s);
    if (est > memLimit()) {
      console.log('[bb] 预估 ' + fmtMB(est) + '，超过内存阈值 ' + fmtMB(memLimit()) + '，走流式写盘');
      return await processOneStreaming(s, outName, onPct);
    }
  }

  let vBytes: Uint8Array | null = null, aBytes: Uint8Array | null = null;
  if (mode === 'mp4') {
    vBytes = await download(s.vURLs, '视频', (got, total) => {
      onPct(5 + (total ? got / total : 0) * 48,
        '下载视频 ' + (got / 1048576).toFixed(1) + ' / ' + (total / 1048576).toFixed(1) + ' MB');
    });
    if (s.audio) {
      aBytes = await download(s.aURLs, '音频', (got, total) => {
        onPct(53 + (total ? got / total : 0) * 12,
          '下载音频 ' + (got / 1048576).toFixed(1) + ' / ' + (total / 1048576).toFixed(1) + ' MB');
      });
    }
  } else {
    aBytes = await download(s.aURLs, '音频', (got, total) => {
      onPct(5 + (total ? got / total : 0) * 55,
        '下载音频 ' + (got / 1048576).toFixed(1) + ' / ' + (total / 1048576).toFixed(1) + ' MB');
    });
  }

  // 第一次要下 31MB 的 wasm，必须有进度
  if (!S.workerReady) {
    await ensureWorker((got, total, kind, srcName) => {
      if (kind === 'js') { onPct(66, '下载 ffmpeg 核心（' + srcName + '）…'); return; }
      onPct(66 + (total ? Math.min(1, got / total) : 0.5) * 14,
        '下载 ffmpeg 核心 ' + (got / 1048576).toFixed(1)
        + (total ? ' / ' + (total / 1048576).toFixed(1) : '') + ' MB');
    });
  }

  onPct(81, '写入内核…');
  let ffOut, args;
  if (mode === 'mp4') {
    await wcall('write', { path: 'v.m4s', buf: vBytes!.buffer }, [vBytes!.buffer]);
    args = ['-i', 'v.m4s'];
    if (aBytes) {
      await wcall('write', { path: 'a.m4s', buf: aBytes!.buffer }, [aBytes!.buffer]);
      args.push('-i', 'a.m4s');
    }
    args.push('-c', 'copy', '-map', '0:v:0');
    if (aBytes) args.push('-map', '1:a:0');
    args.push('-movflags', '+faststart', 'out.mp4');
    ffOut = 'out.mp4';
  } else {
    await wcall('write', { path: 'a.m4s', buf: aBytes!.buffer }, [aBytes!.buffer]);
    if (mode === 'mp3') {
      args = ['-i', 'a.m4s', '-vn', '-map', '0:a:0',
              '-c:a', 'libmp3lame', '-b:a', '320k', '-id3v2_version', '3',
              '-metadata', 'title=' + (item.title || ''), 'out.mp3'];
      ffOut = 'out.mp3';
    } else {
      args = ['-i', 'a.m4s', '-vn', '-map', '0:a:0', '-c:a', 'copy',
              '-movflags', '+faststart', 'out.m4a'];
      ffOut = 'out.m4a';
    }
  }

  const t0 = performance.now();
  S.execProgress = (p) => {
    const frac = typeof p.progress === 'number' ? Math.max(0, Math.min(1, p.progress)) : 0;
    onPct(82 + frac * 12, (mode === 'mp3' ? '转码中 ' : '合流中 ')
      + Math.round(frac * 100) + '%　已用 ' + ((performance.now() - t0) / 1000).toFixed(1) + 's');
  };
  onPct(82, (mode === 'mp3' ? '转码中' : '合流中') + '…');

  let res;
  try {
    res = await wcall('exec', { args: args });
  } finally {
    S.execProgress = null;
  }
  if (res.ret !== 0) throw new Error('ffmpeg 退出码 ' + res.ret);

  const out = await wcall('read', { path: ffOut });
  await wcall('unlink', { path: ffOut }).catch(() => {});
  onPct(95, '保存中…');
  return { bytes: new Uint8Array(out.buf) };
}

/* ------------------------------ 入口 ------------------------------ */
export function currentItem() {
  return {
    bvid: S.pageState!.bvid, aid: S.pageState!.aid, cid: S.pageState!.cid,
    epId: S.pageState!.epId, title: S.pageState!.title
  };
}

/* ------------------------------ 选择项读取 ------------------------------ */
export const pickRadio = name => {
  const el = ROOT.querySelector('input[name="' + name + '"]:checked') as HTMLInputElement | null;
  return el ? el.value : null;
};

// 分P 选择 → [from, to]；返回 null 表示「全部」
export function getPRange() {
  const mode = pickRadio('bbPmode');
  if (mode === 'all') return null;
  if (mode === 'custom') {
    const a = Math.max(1, Number(($('bbPFrom') || {}).value) || 1);
    const b = Math.max(a, Number(($('bbPTo') || {}).value) || a);
    return [a, b];
  }
  return [1, 1];
}

export function getItemRange(max) {
  const a = Math.max(1, Math.min(max, Number(($('bbFrom') || {}).value) || 1));
  const b = Math.max(a, Math.min(max, Number(($('bbTo') || {}).value) || a));
  return [a, b];
}

// 把一个视频展开成队列条目（按分P范围）
export function expandVideo(v, out) {
  const pr = getPRange();
  const pages = (v.pages && v.pages.length) ? v.pages : [{ page: 1, cid: v.cid }];
  const multi = pages.length > 1;

  const picked = pages.filter(p => !pr || (p.page >= pr[0] && p.page <= pr[1]));
  if (!picked.length) return 0;          // 这个视频没有落在范围内的分P，跳过

  picked.forEach(p => {
    out.push({
      bvid: v.bvid,
      aid: v.aid,
      cid: p.cid,
      epId: v.epId,
      title: (v.title || '') + (multi ? ' P' + p.page : '')
    });
  });
  return picked.length;
}

export async function buildQueue(st, onProgress): Promise<PlayItem[]> {
  const scope = pickRadio('bbScope') || 'single';
  const out = [];

  if (scope === 'single') {
    expandVideo({ bvid: st.bvid, aid: st.aid, epId: st.epId, title: st.title, pages: st.pages }, out);
    return out;
  }

  if (scope === 'season') {
    const all = st.season.episodes;
    const [a, b] = getItemRange(all.length);
    onProgress('展开 ' + a + '~' + b + ' 集…', 2);
    all.slice(a - 1, b).forEach(e => expandVideo(e, out));
    return out;
  }

  if (scope === 'list') {
    const [a, b] = getItemRange(st.listing.total);
    const items = await fetchMediaListUntil(st.listing.sid, b, (got, need) => {
      onProgress('读取列表 ' + got + ' / ' + need + ' …', 2 + Math.min(1, got / need) * 3);
    });
    items.slice(a - 1, b).forEach(it => {
      expandVideo({
        bvid: it.bv_id,
        aid: it.id,
        title: it.title,
        pages: (it.pages || []).map(p => ({ page: p.page, cid: p.id }))
      }, out);
    });
    return out;
  }

  throw new Error('未知范围：' + scope);
}

export async function run(mode): Promise<void> {
  if (S.busy) return;
  S.busy = true; S.stopped = false; lock(true);

  const T = TYPES[mode];
  ui.bar.style.background = '#0d6efd';

  try {
    if (!S.pageState) S.pageState = await readState();

    const qnSel = $('bbQn');
    const maxQn = qnSel ? Number(qnSel.value) : 0;

    const queue = await buildQueue(S.pageState, (text, pct) => say(text, pct || 2));
    if (!queue.length) throw new Error('没有可下载的条目，检查一下区间或分P设置');

    const okList: string[] = [], failList: string[] = [];
    if (queue.length > 1) {
      console.warn('[bb] 批量下载：Chrome 默认只放行第一个文件，若被拦截请在地址栏的下载图标里允许「下载多个文件」');
    }
    say('共 ' + queue.length + ' 个文件，开始…', 3);

    for (let i = 0; i < queue.length; i++) {
      if (S.stopped) break;
      const it = queue[i];
      const base = i / queue.length * 100;
      const span = 100 / queue.length;

      const name = (queue.length > 1 ? String(i + 1).padStart(2, '0') + '_' : '')
        + safeName(it.title) + ' [' + it.bvid + '].' + T.ext;

      try {
        const res = await processOne(mode, it, (pct, text) => {
          say('第 ' + (i + 1) + '/' + queue.length + ' 个：' + text, base + pct * span / 100);
        }, name, maxQn);

        if (res && res.streamed) {
          okList.push(res.name);
          console.log('[bb] 已写入磁盘 ' + res.name);
        } else {
          fallbackDownload(res.bytes, name, T.mime);
          okList.push(name);
          console.log('[bb] 完成 ' + name);
        }
        await sleep(600);
      } catch (e) {
        if (/已停止/.test(String(e && e.message))) { S.stopped = true; break; }
        failList.push(it.title + '：' + (e && e.message));
        console.warn('[bb] 失败 ' + it.title, e);
      }

      say('第 ' + (i + 1) + '/' + queue.length + ' 个处理完，间隔 ' + (GAP / 1000) + 's…',
        (i + 1) * span);
      await sleep(GAP);
    }

    ui.bar.style.background = failList.length ? '#dc3545' : '#198754';
    say('结束：成功 ' + okList.length + ' 个'
      + (failList.length ? '，失败 ' + failList.length + ' 个' : '')
      + (S.stopped ? '（已手动停止）' : '')
      + (queue.length > 1 && okList.length > 1
          ? '（若只出现一个文件，请在地址栏允许「下载多个文件」）' : ''), 100);
    if (failList.length) console.warn('[bb] 失败明细', failList);
  } catch (e) {
    if (e && e.name === 'AbortError') { say('已取消', 0); }
    else { say('失败：' + (e && e.message ? e.message : e), 0); console.error(e); }
    ui.bar.style.background = '#dc3545';
  } finally {
    S.busy = false; S.stopped = false; lock(false);
  }
}

