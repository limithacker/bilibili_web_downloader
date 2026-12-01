// ==UserScript==
// @name         bilibili视频一键下载
// @namespace    https://scriptcat.org/users/221688
// @version      1.0.0
// @description  在 B 站视频页/番剧页/合集页添加悬浮按钮，一键下载 MP4、提取 MP3/M4A，支持合集批量与 4K
// @author       前端工程师
// @icon         https://static.hdslb.com/images/favicon.ico
// @tag          bilibili
// @tag          B站
// @tag          视频下载
// @tag          番剧
// @tag          音视频提取
// @license      MIT
// @match        *://*.bilibili.com/video/*
// @match        *://*.bilibili.com/bangumi/play/*
// @match        *://*.bilibili.com/list/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==
(() => {
  // src/ui/styles.ts
  var CSS = `    #bbFab{position:fixed;width:56px;height:56px;border-radius:50%;border:none;padding:0;
      cursor:grab;background:linear-gradient(135deg,#fb7299,#ff6699);color:#fff;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 6px 20px rgba(255,102,153,.45);z-index:2147483647;
      transition:transform .15s ease,box-shadow .15s ease;touch-action:none;user-select:none;
      font:14px/1 -apple-system,"Segoe UI",sans-serif}
    #bbFab:hover{transform:scale(1.07);box-shadow:0 8px 26px rgba(255,102,153,.6)}
    #bbFab.dragging{transform:scale(1.04);cursor:grabbing}
    #bbFab svg{pointer-events:none;display:block}
    #bbModal{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;
      align-items:center;justify-content:center;padding:16px;z-index:2147483647}
    #bbModal[hidden]{display:none}
    #bbCard{width:380px;max-width:100%;max-height:86vh;overflow:auto;background:#fff;color:#222;
      border-radius:14px;padding:16px 18px;box-shadow:0 18px 50px rgba(0,0,0,.35);
      font:13px/1.55 -apple-system,"Segoe UI",sans-serif}
    #bbCard b{font-size:13.5px}
    .bbHead{display:flex;align-items:center;justify-content:space-between;margin-bottom:2px}
    #bbClose{border:none;background:transparent;font:18px/1 -apple-system,"Segoe UI",sans-serif;
      color:#aaa;cursor:pointer;padding:2px 6px;border-radius:6px}
    #bbClose:hover{background:#f1f3f5;color:#333}
    #bbTitle{font-size:12px;color:#888;margin:6px 0 10px;word-break:break-all;line-height:1.5}
    #bbOpts:empty{display:none}
    #bbOpts{margin-bottom:10px}
    .bbRange{display:flex;align-items:center;gap:6px;font-size:12px;color:#666;margin:2px 0 8px 22px}
    .bbRange input{width:56px;padding:2px 6px;border:1px solid #ced4da;border-radius:6px;font-size:12px}
    #bbBtns{display:flex;gap:8px;flex-wrap:wrap}
    #bbBtns button{cursor:pointer;font:13px/1 -apple-system,"Segoe UI",sans-serif;
      border-radius:20px;padding:10px 14px;border:1px solid transparent;
      background:#0d6efd;color:#fff;box-shadow:0 4px 14px rgba(13,110,253,.32)}
    #bbBtns button.alt{background:#fff;color:#0d6efd;border-color:#0d6efd;box-shadow:none}
    #bbBtns button.ghost{background:#fff;color:#495057;border-color:#ced4da;box-shadow:none}
    #bbBtns button.stop{background:#dc3545;box-shadow:none;display:none}
    #bbBtns button:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
    #bbBar{height:8px;background:#e9ecef;border-radius:4px;overflow:hidden;margin:10px 0 8px}
    #bbBar>i{display:block;height:100%;width:0;background:#0d6efd;transition:width .25s}
    #bbMsg{font-size:12px;color:#666;word-break:break-all;min-height:20px;line-height:1.5}
    .bbGroup{margin:8px 0}
    .bbLabel{font-size:12px;color:#888;margin-bottom:3px}
    .bbOpt{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#333;margin:4px 0;cursor:pointer}
    .bbOpt input[type=radio]{margin:0}
    .bbOpt input[type=number]{width:52px;padding:2px 6px;border:1px solid #ced4da;border-radius:6px;font-size:12px}
    .bbWarn{background:#fff8e1;border:1px solid #f0c36d;color:#8a6d1a;border-radius:8px;
      padding:8px 10px;font-size:12px;line-height:1.45;margin:2px 0 6px}
    #bbPickDir{width:100%;padding:9px 12px;border-radius:8px;border:1px solid #ff6699;
      background:#fff0f5;color:#d6336c;font-size:13px;font-weight:700;cursor:pointer}
    #bbPickDir:hover{background:#ffe3ec}
    .bbDirTip{font-size:11.5px;color:#888;margin:4px 0 2px;word-break:break-all}
    .bbSel{width:100%;padding:7px 10px;border:1px solid #ced4da;border-radius:8px;
      font-size:13px;background:#fff;color:#333;cursor:pointer}`;

  // src/ui/dom.ts
  var ROOT = document;
  function setRoot(r) {
    ROOT = r;
  }
  var $ = (id) => ROOT.querySelector("#" + id);
  var ui = { bar: null, msg: null, title: null, opts: null, btns: [], stop: null, modal: null, fab: null, opened: false };
  function say(text, pct) {
    if (ui.msg) ui.msg.textContent = text;
    if (typeof pct === "number" && ui.bar) {
      ui.bar.style.width = Math.max(0, Math.min(100, pct)) + "%";
    }
  }
  function lock(v) {
    ui.btns.forEach((b) => {
      b.disabled = v;
    });
    if (ui.stop) {
      ui.stop.style.display = v ? "" : "none";
      ui.stop.disabled = !v;
    }
  }

  // src/core/store.ts
  var S = {
    busy: false,
    stopped: false,
    pageState: null,
    dirHandle: null,
    mbPromise: null,
    worker: null,
    seq: 0,
    pending: /* @__PURE__ */ new Map(),
    execProgress: null,
    workerReady: false
  };
  var sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // src/config.ts
  var SOURCES = [
    {
      name: "npmmirror",
      core: "https://registry.npmmirror.com/@ffmpeg/core/0.12.10/files/dist/umd/ffmpeg-core.js",
      wasm: "https://registry.npmmirror.com/@ffmpeg/core/0.12.10/files/dist/umd/ffmpeg-core.wasm"
    },
    {
      name: "jsdelivr",
      core: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js",
      wasm: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm"
    },
    {
      name: "unpkg",
      core: "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js",
      wasm: "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm"
    }
  ];
  var CHUNK = 8 << 20;
  var WASM_BYTES = 32232419;
  var GAP = 1500;
  var MB_MB = 1048576;
  var POS_KEY = "bb:fab:pos";
  var TYPES = {
    mp4: { ext: "mp4", desc: "MP4 \u89C6\u9891", mime: "video/mp4" },
    mp3: { ext: "mp3", desc: "MP3 \u97F3\u9891", mime: "audio/mpeg" },
    m4a: { ext: "m4a", desc: "M4A \u97F3\u9891", mime: "audio/mp4" }
  };
  var MB_URLS = [
    "https://unpkg.com/mediabunny@1.66.0/dist/bundles/mediabunny.cjs",
    "https://cdn.jsdelivr.net/npm/mediabunny@1.66.0/dist/bundles/mediabunny.cjs",
    "https://fastly.jsdelivr.net/npm/mediabunny@1.66.0/dist/bundles/mediabunny.cjs"
  ];

  // src/core/engine.ts
  async function readBangumiState() {
    const arc = ((window.__playinfo__ || {}).result || {}).arc || ((window.__PLAYURL_HYDRATE_DATA__ || {}).result || {}).arc || {};
    let seasonId = Number((location.pathname.match(/\/ss(\d+)/) || [])[1] || 0);
    const epFromUrl = Number((location.pathname.match(/\/ep(\d+)/) || [])[1] || 0);
    if (!seasonId && arc.aid) {
      const v = await api("https://api.bilibili.com/x/web-interface/view?aid=" + arc.aid).catch(() => null);
      seasonId = v && v.data && v.data.season_id || 0;
    }
    let eps = [], seasonTitle = document.title;
    if (seasonId) {
      const j = await api("https://api.bilibili.com/pgc/view/web/season?season_id=" + seasonId);
      if (j.code === 0) {
        eps = j.result && j.result.episodes || [];
        seasonTitle = j.result && j.result.title || seasonTitle;
      }
    }
    let cur = eps.find((e) => e.id === epFromUrl);
    if (!cur) cur = eps.find((e) => e.aid === arc.aid && e.cid === arc.cid);
    if (!cur) cur = eps[0] || { id: epFromUrl, aid: arc.aid, cid: arc.cid, bvid: arc.bvid, title: "" };
    const epName = (e) => String(e && (e.long_title || e.title) || "").trim();
    const episodes = eps.map((e) => ({
      bvid: e.bvid,
      aid: e.aid,
      cid: e.cid,
      epId: e.id,
      title: epName(e),
      badge: e.badge || ""
    }));
    return {
      kind: "bangumi",
      bvid: cur.bvid,
      aid: cur.aid,
      cid: cur.cid,
      epId: cur.id,
      title: seasonTitle + (epName(cur) ? " " + epName(cur) : ""),
      pages: [{ page: 1, cid: cur.cid }],
      season: episodes.length > 1 ? { label: "\u5267\u96C6", title: seasonTitle, episodes } : null
    };
  }
  async function readState() {
    const st = window.__INITIAL_STATE__ || {};
    const vd = st.videoData || {};
    if (!vd.bvid && !st.mediaListInfo && /^\/bangumi\/play\//.test(location.pathname)) {
      return await readBangumiState();
    }
    const bvid = (location.pathname.match(/BV[0-9A-Za-z]{10}/) || [])[0] || vd.bvid;
    if (!bvid) throw new Error("\u5F53\u524D\u9875\u9762\u4E0D\u662F\u89C6\u9891\u9875");
    const pn = Number(new URLSearchParams(location.search).get("p") || 1);
    const pages = (vd.pages || []).map((p) => ({ page: p.page, cid: p.cid }));
    const cur = pages.find((p) => p.page === pn) || { cid: vd.cid, page: pn };
    let season = null;
    if (vd.ugc_season) {
      const eps = [];
      (vd.ugc_season.sections || []).forEach((sec) => {
        (sec.episodes || []).forEach((ep) => {
          eps.push({
            bvid: ep.bvid,
            aid: ep.aid,
            title: (ep.title || ep.arc && ep.arc.title || "").trim(),
            pages: (ep.pages || []).map((p) => ({ page: p.page, cid: p.cid }))
          });
        });
      });
      if (eps.length > 1) {
        season = { label: "\u5408\u96C6", title: vd.ugc_season.title || "", episodes: eps };
      }
    }
    let listing = null;
    const total = Number(st.listTotal || st.mediaListInfo && st.mediaListInfo.media_count || 0);
    if (st.playlist && st.mediaListInfo && /^\/list\//.test(location.pathname)) {
      if (total > 1) {
        listing = {
          label: "\u5217\u8868",
          title: st.mediaListInfo.title || "",
          total,
          sid: st.playlist.id
        };
      }
    }
    return { bvid, aid: vd.aid, cid: cur.cid, title: vd.title, pn, pages, season, listing };
  }
  async function api(url) {
    const r = await fetch(url, { credentials: "include", cache: "no-store" });
    return r.json();
  }
  async function fetchMediaListUntil(sid, need, onProgress) {
    const base = "https://api.bilibili.com/x/v2/medialist/resource/list?out_referer=&mobi_app=web&type=1&biz_id=" + sid + "&ps=20&desc=true&sort_field=1&tid=0&bvid=&otype=2&with_count=true&oid=";
    const map = /* @__PURE__ */ new Map();
    let anchor = "0";
    for (let i = 0; i < 120; i++) {
      const j = await api(base + anchor);
      if (j.code !== 0) throw new Error("\u5217\u8868\u63A5\u53E3 " + j.code + "\uFF1A" + (j.message || ""));
      const list = j.data && j.data.media_list || [];
      let added = 0;
      for (const it of list) {
        if (it && it.id && !map.has(it.id)) {
          map.set(it.id, it);
          added++;
        }
      }
      if (onProgress) onProgress(map.size, need);
      if (map.size >= need) break;
      if (!list.length || !j.data.has_more || added === 0) break;
      anchor = String(list[list.length - 1].id);
      await sleep(180);
    }
    return Array.from(map.values()).sort((a, b) => (a.index || 0) - (b.index || 0)).slice(0, need);
  }
  function packPlayurl(d) {
    const ids = d.accept_quality || [];
    const names = d.accept_description || [];
    const qn = ids.map((id, i) => ({ id: Number(id), name: names[i] || id + "P" }));
    return { dash: d.dash, qn };
  }
  async function getDash(item, maxQn) {
    const qnParam = "&qn=" + (maxQn || 127);
    if (item.epId) {
      const j2 = await api("https://api.bilibili.com/pgc/player/web/playurl?ep_id=" + item.epId + qnParam + "&fnver=0&fnval=4048&fourk=1&platform=pc");
      const d = j2.result || j2.data;
      if (j2.code === 0 && d && d.dash && (d.dash.video || []).length) return packPlayurl(d);
      if (j2.code === 0 && d && d.is_preview) {
        throw new Error("\u8BE5\u5185\u5BB9\u9700\u8981\u5927\u4F1A\u5458\uFF08\u5F53\u524D\u8D26\u53F7\u5927\u4F1A\u5458\u72B6\u6001\uFF1A\u672A\u5F00\u901A/\u5DF2\u8FC7\u671F\uFF09\uFF0C\u53EA\u80FD\u62FF\u5230\u8BD5\u770B\u7247\u6BB5");
      }
      throw new Error("\u756A\u5267\u53D6\u6D41\u5931\u8D25\uFF1A" + (j2.code === 0 ? "\u6CA1\u6709 DASH \u6D41" : j2.message || "code " + j2.code));
    }
    const url = "https://api.bilibili.com/x/player/wbi/playurl?avid=" + item.aid + "&bvid=" + (item.bvid || "") + "&cid=" + item.cid + qnParam + "&fnver=0&fnval=4048&fourk=1";
    const j = await api(url);
    if (j.code !== 0) throw new Error("playurl " + j.code + "\uFF1A" + j.message);
    if (!j.data || !j.data.dash) throw new Error("\u6CA1\u6709 DASH \u6D41\uFF08\u53EF\u80FD\u9700\u8981\u767B\u5F55\uFF09");
    return packPlayurl(j.data);
  }
  function pickStreams(dash, needAudio, maxQn) {
    const vids = dash.video || [];
    if (!vids.length) throw new Error("\u6CA1\u6709\u53EF\u7528\u7684\u89C6\u9891\u6D41");
    let eligible = vids;
    if (maxQn) {
      const under = vids.filter((v) => v.id <= maxQn);
      if (under.length) eligible = under;
    }
    const top = Math.max(...eligible.map((v) => v.id));
    let pool = eligible.filter((v) => v.id === top);
    const avc = pool.filter((v) => v.codecid === 7 || /^avc/i.test(v.codecs || ""));
    if (avc.length) pool = avc;
    const video = pool.reduce((a, b) => b.bandwidth > a.bandwidth ? b : a);
    const auds = (dash.audio || []).slice();
    const audio = auds.length ? auds.reduce((a, b) => b.bandwidth > a.bandwidth ? b : a) : null;
    if (needAudio && !audio) throw new Error("\u8FD9\u4E2A\u89C6\u9891\u6CA1\u6709\u97F3\u9891\u8F68\u9053");
    const urls = (s) => {
      if (!s) return [];
      const base = s.base_url || s.baseUrl;
      const backup = s.backup_url || s.backupUrl || [];
      const all = [base].concat(backup).filter(Boolean);
      const uniq = [];
      all.forEach((u) => {
        if (uniq.indexOf(u) < 0) uniq.push(u);
      });
      uniq.sort((a, b) => (/bilivideo\.com/.test(b) ? 1 : 0) - (/bilivideo\.com/.test(a) ? 1 : 0));
      return uniq;
    };
    return { video, audio, vURLs: urls(video), aURLs: urls(audio) };
  }
  var WORKER_SRC = [
    "let ff=null;",
    "self.onmessage=async(e)=>{",
    "  const {id,cmd,data}=e.data;",
    "  try{",
    '    if(cmd==="load"){',
    "      importScripts(data.coreURL);",
    '      ff=await self.createFFmpegCore({mainScriptUrlOrBlob:data.coreURL+"#"+btoa(JSON.stringify({wasmURL:data.wasmURL}))});',
    '      try{ ff.setLogger(m=>self.postMessage({type:"log",msg:m.message})); }catch(_){}',
    '      try{ ff.setProgress(p=>self.postMessage({type:"progress",data:p})); }catch(_){}',
    "      self.postMessage({id,ok:true});",
    '    } else if(cmd==="write"){',
    "      ff.FS.writeFile(data.path,new Uint8Array(data.buf));",
    "      self.postMessage({id,ok:true});",
    '    } else if(cmd==="exec"){',
    "      ff.exec.apply(ff,data.args);",
    "      self.postMessage({id,ok:true,ret:ff.ret});",
    '    } else if(cmd==="read"){',
    "      const out=ff.FS.readFile(data.path);",
    "      self.postMessage({id,ok:true,buf:out.buffer},[out.buffer]);",
    '    } else if(cmd==="unlink"){',
    "      try{ ff.FS.unlink(data.path); }catch(_){}",
    "      self.postMessage({id,ok:true});",
    "    }",
    "  }catch(err){ self.postMessage({id,ok:false,err:String(err&&err.message||err)}); }",
    "};"
  ].join("\n");
  function newWorker() {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
    const w = new Worker(url);
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === "log") {
        console.log("[ffmpeg]", m.msg);
        return;
      }
      if (m.type === "progress") {
        if (S.execProgress) S.execProgress(m.data);
        return;
      }
      const p = S.pending.get(m.id);
      if (!p) return;
      S.pending.delete(m.id);
      m.ok ? p.resolve(m) : p.reject(new Error(m.err));
    };
    w.onerror = (e) => {
      console.error("[bb] S.worker error", e.message);
      S.pending.forEach((p) => p.reject(new Error("S.worker \u51FA\u9519\uFF1A" + e.message)));
      S.pending.clear();
    };
    return w;
  }
  function wcall(cmd, data, transfer) {
    return new Promise((resolve, reject) => {
      const id = ++S.seq;
      S.pending.set(id, { resolve, reject });
      S.worker.postMessage({ id, cmd, data }, transfer || []);
      setTimeout(() => {
        if (S.pending.has(id)) {
          S.pending.delete(id);
          reject(new Error("S.worker \u8D85\u65F6\uFF1A" + cmd));
        }
      }, 6e5);
    });
  }
  async function fetchBuf(url, onPct, expectedSize) {
    const r = await fetch(url);
    if (!r.ok) throw new Error("HTTP " + r.status);
    let total = expectedSize || Number(r.headers.get("content-length") || 0);
    const reader = r.body.getReader();
    const chunks = [];
    let got = 0;
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      if (total && got > total) total = 0;
      if (onPct) onPct(got, total);
    }
    const buf = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) {
      buf.set(c, off);
      off += c.length;
    }
    return buf.buffer;
  }
  async function ensureWorker(onPct) {
    if (S.workerReady) return;
    if (!S.worker) S.worker = newWorker();
    let lastErr = null;
    for (const src of SOURCES) {
      try {
        onPct(0, 0, "js", src.name);
        const coreBuf = await fetchBuf(src.core);
        const wasmBuf = await fetchBuf(src.wasm, (got, total) => onPct(got, total, "wasm", src.name), WASM_BYTES);
        const coreURL = URL.createObjectURL(new Blob([coreBuf], { type: "text/javascript" }));
        const wasmURL = URL.createObjectURL(new Blob([wasmBuf], { type: "application/wasm" }));
        await wcall("load", { coreURL, wasmURL });
        S.workerReady = true;
        console.log("[bb] ffmpeg \u5C31\u7EEA\uFF0C\u6765\u6E90\uFF1A" + src.name);
        return;
      } catch (e) {
        lastErr = e;
        console.warn("[bb] ffmpeg \u6E90\u4E0D\u53EF\u7528\uFF1A" + src.name + " - " + (e && e.message));
        if (S.worker) {
          try {
            S.worker.terminate();
          } catch (_) {
          }
          S.worker = newWorker();
          S.pending.clear();
        }
      }
    }
    throw new Error("\u6240\u6709 ffmpeg \u6E90\u90FD\u4E0D\u53EF\u7528\uFF08" + (lastErr && lastErr.message) + "\uFF09");
  }
  async function headSize(url) {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(url, { headers: { Range: "bytes=0-0" } });
        const cr = r.headers.get("content-range");
        if (cr) return parseInt(cr.split("/")[1], 10);
        return Number(r.headers.get("content-length") || 0);
      } catch (e) {
        await sleep(600);
      }
    }
    return 0;
  }
  async function downloadInto(urls, sink, label, onProgress) {
    const total = await headSize(urls[0]);
    let got = 0, idx = 0;
    for (let start = 0; ; start += CHUNK) {
      if (S.stopped) throw new Error("\u5DF2\u505C\u6B62");
      const end = start + CHUNK - 1;
      let buf = null, lastErr = null;
      for (let a = 0; a < 3 + urls.length; a++) {
        const u = urls[idx % urls.length];
        try {
          const r = await fetch(u, { headers: { Range: "bytes=" + start + "-" + end } });
          if (r.status === 416) {
            buf = new Uint8Array(0);
            break;
          }
          if (!r.ok) throw new Error("HTTP " + r.status);
          buf = new Uint8Array(await r.arrayBuffer());
          break;
        } catch (e) {
          lastErr = e;
          idx++;
          await sleep(400);
        }
      }
      if (buf === null) throw lastErr || new Error("\u4E0B\u8F7D\u5931\u8D25");
      if (buf.length) {
        await sink(buf);
        got += buf.length;
      }
      onProgress(got, total, label);
      if (buf.length < CHUNK) break;
    }
    return got;
  }
  async function download(urls, label, onProgress) {
    const parts = [];
    await downloadInto(urls, async (chunk) => {
      parts.push(chunk);
    }, label, onProgress);
    let got = 0;
    for (const p of parts) got += p.length;
    const out = new Uint8Array(got);
    let off = 0;
    for (const p of parts) {
      out.set(p, off);
      off += p.length;
    }
    return out;
  }
  var fmtMB = (n) => (n / MB_MB).toFixed(n >= 1048576 ? 0 : 1) + "MB";
  function memLimit() {
    const gb = navigator.deviceMemory || 4;
    if (gb >= 8) return 900 * MB_MB;
    if (gb >= 4) return 600 * MB_MB;
    return 350 * MB_MB;
  }
  function estimateBytes(dash, s) {
    const dur = Number(dash.duration || 0);
    let n = 0;
    const add = (x) => {
      if (!x) return;
      if (x.size) n += x.size;
      else if (x.bandwidth && dur) n += x.bandwidth * dur / 8;
    };
    add(s.video);
    add(s.audio);
    return n;
  }
  async function downloadToFile(urls, handle, label, onProgress) {
    const w = await handle.createWritable();
    try {
      await downloadInto(urls, async (chunk) => {
        await w.write(chunk);
      }, label, onProgress);
    } finally {
      await w.close().catch(() => {
      });
    }
  }
  async function ensureMediabunny(onPct) {
    if (window.Mediabunny) return window.Mediabunny;
    if (!S.mbPromise) {
      S.mbPromise = (async () => {
        let lastErr = null;
        for (const u of MB_URLS) {
          try {
            const r = await fetch(u);
            if (!r.ok) throw new Error("HTTP " + r.status);
            const code = await r.text();
            const tag = document.createElement("script");
            tag.textContent = code;
            document.head.appendChild(tag);
            tag.remove();
            if (window.Mediabunny) return window.Mediabunny;
            throw new Error("\u811A\u672C\u672A\u6302\u4E0A Mediabunny");
          } catch (e) {
            lastErr = e;
          }
        }
        throw new Error("\u6D41\u5F0F\u7EC4\u4EF6\u52A0\u8F7D\u5931\u8D25\uFF1A" + (lastErr && lastErr.message));
      })();
    }
    try {
      return await S.mbPromise;
    } catch (e) {
      S.mbPromise = null;
      throw e;
    }
  }
  async function muxFiles(vFile, aFile, outHandle, onPct) {
    const M = await ensureMediabunny(onPct);
    const vin = new M.Input({ source: new M.BlobSource(vFile), formats: M.ALL_FORMATS });
    const ain = new M.Input({ source: new M.BlobSource(aFile), formats: M.ALL_FORMATS });
    const vt = await vin.getPrimaryVideoTrack();
    if (!vt) throw new Error("\u89E3\u6790\u4E0D\u5230\u89C6\u9891\u8F68");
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
    while (vp || ap) {
      if (S.stopped) throw new Error("\u5DF2\u505C\u6B62");
      if (vp && (!ap || vp.timestamp <= ap.timestamp)) {
        await vsrc.add(vp, fv ? vmeta : void 0);
        fv = false;
        if (dur) onPct(
          Math.min(100, vp.timestamp / dur * 100),
          "\u5408\u6210\u4E2D " + Math.round(vp.timestamp / dur * 100) + "%"
        );
        vp = await vsink.getNextPacket(vp);
      } else {
        await asrc.add(ap, fa ? ameta : void 0);
        fa = false;
        ap = await asink.getNextPacket(ap);
      }
    }
    vsrc.close();
    if (asrc) asrc.close();
    await out.finalize();
  }
  async function processOneStreaming(s, outName, onPct) {
    if (!S.dirHandle) throw new Error("\u6587\u4EF6\u8FC7\u5927\uFF0C\u8BF7\u5148\u70B9\u300C\u9009\u62E9\u6587\u4EF6\u5939\u300D");
    const stamp = Date.now();
    const vTmp = ".bb" + stamp + "v.m4s";
    const aTmp = ".bb" + stamp + "a.m4s";
    try {
      const vh = await S.dirHandle.getFileHandle(vTmp, { create: true });
      await downloadToFile(s.vURLs, vh, "\u89C6\u9891", (got, total) => {
        onPct(
          2 + (total ? got / total : 0) * 46,
          "\u5199\u76D8\xB7\u89C6\u9891 " + fmtMB(got) + (total ? " / " + fmtMB(total) : "")
        );
      });
      const ah = await S.dirHandle.getFileHandle(aTmp, { create: true });
      await downloadToFile(s.aURLs, ah, "\u97F3\u9891", (got, total) => {
        onPct(
          50 + (total ? got / total : 0) * 8,
          "\u5199\u76D8\xB7\u97F3\u9891 " + fmtMB(got) + (total ? " / " + fmtMB(total) : "")
        );
      });
      onPct(60, "\u52A0\u8F7D\u6D41\u5F0F\u7EC4\u4EF6\u2026");
      await ensureMediabunny();
      onPct(64, "\u5408\u6210\u4E2D\u2026");
      const oh = await S.dirHandle.getFileHandle(outName, { create: true });
      await muxFiles(await vh.getFile(), await ah.getFile(), oh, (pct, text) => {
        onPct(64 + pct * 0.34, text);
      });
      return { streamed: true, name: outName };
    } finally {
      await S.dirHandle.removeEntry(vTmp).catch(() => {
      });
      await S.dirHandle.removeEntry(aTmp).catch(() => {
      });
    }
  }
  var safeName = (s) => String(s || "video").replace(/[\\/:*?"<>|\r\n\t]/g, "_").replace(/\s+/g, " ").slice(0, 80) || "video";
  function fallbackDownload(bytes, name, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 12e4);
    console.log("[bb] \u5DF2\u89E6\u53D1\u4E0B\u8F7D " + name);
  }
  async function processOne(mode, item, onPct, outName, maxQn) {
    const info = await getDash(item, maxQn);
    const dash = info.dash;
    const s = pickStreams(dash, mode !== "mp4", maxQn);
    console.log("[bb] \u6E05\u6670\u5EA6 " + s.video.id + "\uFF08" + (s.video.width || "?") + "x" + (s.video.height || "?") + "\uFF09" + (maxQn ? "\uFF0C\u4E0A\u9650 " + maxQn : ""));
    if (mode === "mp4") {
      const est = estimateBytes(dash, s);
      if (est > memLimit()) {
        console.log("[bb] \u9884\u4F30 " + fmtMB(est) + "\uFF0C\u8D85\u8FC7\u5185\u5B58\u9608\u503C " + fmtMB(memLimit()) + "\uFF0C\u8D70\u6D41\u5F0F\u5199\u76D8");
        return await processOneStreaming(s, outName, onPct);
      }
    }
    let vBytes = null, aBytes = null;
    if (mode === "mp4") {
      vBytes = await download(s.vURLs, "\u89C6\u9891", (got, total) => {
        onPct(
          5 + (total ? got / total : 0) * 48,
          "\u4E0B\u8F7D\u89C6\u9891 " + (got / 1048576).toFixed(1) + " / " + (total / 1048576).toFixed(1) + " MB"
        );
      });
      if (s.audio) {
        aBytes = await download(s.aURLs, "\u97F3\u9891", (got, total) => {
          onPct(
            53 + (total ? got / total : 0) * 12,
            "\u4E0B\u8F7D\u97F3\u9891 " + (got / 1048576).toFixed(1) + " / " + (total / 1048576).toFixed(1) + " MB"
          );
        });
      }
    } else {
      aBytes = await download(s.aURLs, "\u97F3\u9891", (got, total) => {
        onPct(
          5 + (total ? got / total : 0) * 55,
          "\u4E0B\u8F7D\u97F3\u9891 " + (got / 1048576).toFixed(1) + " / " + (total / 1048576).toFixed(1) + " MB"
        );
      });
    }
    if (!S.workerReady) {
      await ensureWorker((got, total, kind, srcName) => {
        if (kind === "js") {
          onPct(66, "\u4E0B\u8F7D ffmpeg \u6838\u5FC3\uFF08" + srcName + "\uFF09\u2026");
          return;
        }
        onPct(
          66 + (total ? Math.min(1, got / total) : 0.5) * 14,
          "\u4E0B\u8F7D ffmpeg \u6838\u5FC3 " + (got / 1048576).toFixed(1) + (total ? " / " + (total / 1048576).toFixed(1) : "") + " MB"
        );
      });
    }
    onPct(81, "\u5199\u5165\u5185\u6838\u2026");
    let ffOut, args;
    if (mode === "mp4") {
      await wcall("write", { path: "v.m4s", buf: vBytes.buffer }, [vBytes.buffer]);
      args = ["-i", "v.m4s"];
      if (aBytes) {
        await wcall("write", { path: "a.m4s", buf: aBytes.buffer }, [aBytes.buffer]);
        args.push("-i", "a.m4s");
      }
      args.push("-c", "copy", "-map", "0:v:0");
      if (aBytes) args.push("-map", "1:a:0");
      args.push("-movflags", "+faststart", "out.mp4");
      ffOut = "out.mp4";
    } else {
      await wcall("write", { path: "a.m4s", buf: aBytes.buffer }, [aBytes.buffer]);
      if (mode === "mp3") {
        args = [
          "-i",
          "a.m4s",
          "-vn",
          "-map",
          "0:a:0",
          "-c:a",
          "libmp3lame",
          "-b:a",
          "320k",
          "-id3v2_version",
          "3",
          "-metadata",
          "title=" + (item.title || ""),
          "out.mp3"
        ];
        ffOut = "out.mp3";
      } else {
        args = [
          "-i",
          "a.m4s",
          "-vn",
          "-map",
          "0:a:0",
          "-c:a",
          "copy",
          "-movflags",
          "+faststart",
          "out.m4a"
        ];
        ffOut = "out.m4a";
      }
    }
    const t0 = performance.now();
    S.execProgress = (p) => {
      const frac = typeof p.progress === "number" ? Math.max(0, Math.min(1, p.progress)) : 0;
      onPct(82 + frac * 12, (mode === "mp3" ? "\u8F6C\u7801\u4E2D " : "\u5408\u6D41\u4E2D ") + Math.round(frac * 100) + "%\u3000\u5DF2\u7528 " + ((performance.now() - t0) / 1e3).toFixed(1) + "s");
    };
    onPct(82, (mode === "mp3" ? "\u8F6C\u7801\u4E2D" : "\u5408\u6D41\u4E2D") + "\u2026");
    let res;
    try {
      res = await wcall("exec", { args });
    } finally {
      S.execProgress = null;
    }
    if (res.ret !== 0) throw new Error("ffmpeg \u9000\u51FA\u7801 " + res.ret);
    const out = await wcall("read", { path: ffOut });
    await wcall("unlink", { path: ffOut }).catch(() => {
    });
    onPct(95, "\u4FDD\u5B58\u4E2D\u2026");
    return { bytes: new Uint8Array(out.buf) };
  }
  function currentItem() {
    return {
      bvid: S.pageState.bvid,
      aid: S.pageState.aid,
      cid: S.pageState.cid,
      epId: S.pageState.epId,
      title: S.pageState.title
    };
  }
  var pickRadio = (name) => {
    const el = ROOT.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  };
  function getPRange() {
    const mode = pickRadio("bbPmode");
    if (mode === "all") return null;
    if (mode === "custom") {
      const a = Math.max(1, Number(($("bbPFrom") || {}).value) || 1);
      const b = Math.max(a, Number(($("bbPTo") || {}).value) || a);
      return [a, b];
    }
    return [1, 1];
  }
  function getItemRange(max) {
    const a = Math.max(1, Math.min(max, Number(($("bbFrom") || {}).value) || 1));
    const b = Math.max(a, Math.min(max, Number(($("bbTo") || {}).value) || a));
    return [a, b];
  }
  function expandVideo(v, out) {
    const pr = getPRange();
    const pages = v.pages && v.pages.length ? v.pages : [{ page: 1, cid: v.cid }];
    const multi = pages.length > 1;
    const picked = pages.filter((p) => !pr || p.page >= pr[0] && p.page <= pr[1]);
    if (!picked.length) return 0;
    picked.forEach((p) => {
      out.push({
        bvid: v.bvid,
        aid: v.aid,
        cid: p.cid,
        epId: v.epId,
        title: (v.title || "") + (multi ? " P" + p.page : "")
      });
    });
    return picked.length;
  }
  async function buildQueue(st, onProgress) {
    const scope = pickRadio("bbScope") || "single";
    const out = [];
    if (scope === "single") {
      expandVideo({ bvid: st.bvid, aid: st.aid, epId: st.epId, title: st.title, pages: st.pages }, out);
      return out;
    }
    if (scope === "season") {
      const all = st.season.episodes;
      const [a, b] = getItemRange(all.length);
      onProgress("\u5C55\u5F00 " + a + "~" + b + " \u96C6\u2026", 2);
      all.slice(a - 1, b).forEach((e) => expandVideo(e, out));
      return out;
    }
    if (scope === "list") {
      const [a, b] = getItemRange(st.listing.total);
      const items = await fetchMediaListUntil(st.listing.sid, b, (got, need) => {
        onProgress("\u8BFB\u53D6\u5217\u8868 " + got + " / " + need + " \u2026", 2 + Math.min(1, got / need) * 3);
      });
      items.slice(a - 1, b).forEach((it) => {
        expandVideo({
          bvid: it.bv_id,
          aid: it.id,
          title: it.title,
          pages: (it.pages || []).map((p) => ({ page: p.page, cid: p.id }))
        }, out);
      });
      return out;
    }
    throw new Error("\u672A\u77E5\u8303\u56F4\uFF1A" + scope);
  }
  async function run(mode) {
    if (S.busy) return;
    S.busy = true;
    S.stopped = false;
    lock(true);
    const T = TYPES[mode];
    ui.bar.style.background = "#0d6efd";
    try {
      if (!S.pageState) S.pageState = await readState();
      const qnSel = $("bbQn");
      const maxQn = qnSel ? Number(qnSel.value) : 0;
      const queue = await buildQueue(S.pageState, (text, pct) => say(text, pct || 2));
      if (!queue.length) throw new Error("\u6CA1\u6709\u53EF\u4E0B\u8F7D\u7684\u6761\u76EE\uFF0C\u68C0\u67E5\u4E00\u4E0B\u533A\u95F4\u6216\u5206P\u8BBE\u7F6E");
      const okList = [], failList = [];
      if (queue.length > 1) {
        console.warn("[bb] \u6279\u91CF\u4E0B\u8F7D\uFF1AChrome \u9ED8\u8BA4\u53EA\u653E\u884C\u7B2C\u4E00\u4E2A\u6587\u4EF6\uFF0C\u82E5\u88AB\u62E6\u622A\u8BF7\u5728\u5730\u5740\u680F\u7684\u4E0B\u8F7D\u56FE\u6807\u91CC\u5141\u8BB8\u300C\u4E0B\u8F7D\u591A\u4E2A\u6587\u4EF6\u300D");
      }
      say("\u5171 " + queue.length + " \u4E2A\u6587\u4EF6\uFF0C\u5F00\u59CB\u2026", 3);
      for (let i = 0; i < queue.length; i++) {
        if (S.stopped) break;
        const it = queue[i];
        const base = i / queue.length * 100;
        const span = 100 / queue.length;
        const name = (queue.length > 1 ? String(i + 1).padStart(2, "0") + "_" : "") + safeName(it.title) + " [" + it.bvid + "]." + T.ext;
        try {
          const res = await processOne(mode, it, (pct, text) => {
            say("\u7B2C " + (i + 1) + "/" + queue.length + " \u4E2A\uFF1A" + text, base + pct * span / 100);
          }, name, maxQn);
          if (res && res.streamed) {
            okList.push(res.name);
            console.log("[bb] \u5DF2\u5199\u5165\u78C1\u76D8 " + res.name);
          } else {
            fallbackDownload(res.bytes, name, T.mime);
            okList.push(name);
            console.log("[bb] \u5B8C\u6210 " + name);
          }
          await sleep(600);
        } catch (e) {
          if (/已停止/.test(String(e && e.message))) {
            S.stopped = true;
            break;
          }
          failList.push(it.title + "\uFF1A" + (e && e.message));
          console.warn("[bb] \u5931\u8D25 " + it.title, e);
        }
        say(
          "\u7B2C " + (i + 1) + "/" + queue.length + " \u4E2A\u5904\u7406\u5B8C\uFF0C\u95F4\u9694 " + GAP / 1e3 + "s\u2026",
          (i + 1) * span
        );
        await sleep(GAP);
      }
      ui.bar.style.background = failList.length ? "#dc3545" : "#198754";
      say("\u7ED3\u675F\uFF1A\u6210\u529F " + okList.length + " \u4E2A" + (failList.length ? "\uFF0C\u5931\u8D25 " + failList.length + " \u4E2A" : "") + (S.stopped ? "\uFF08\u5DF2\u624B\u52A8\u505C\u6B62\uFF09" : "") + (queue.length > 1 && okList.length > 1 ? "\uFF08\u82E5\u53EA\u51FA\u73B0\u4E00\u4E2A\u6587\u4EF6\uFF0C\u8BF7\u5728\u5730\u5740\u680F\u5141\u8BB8\u300C\u4E0B\u8F7D\u591A\u4E2A\u6587\u4EF6\u300D\uFF09" : ""), 100);
      if (failList.length) console.warn("[bb] \u5931\u8D25\u660E\u7EC6", failList);
    } catch (e) {
      if (e && e.name === "AbortError") {
        say("\u5DF2\u53D6\u6D88", 0);
      } else {
        say("\u5931\u8D25\uFF1A" + (e && e.message ? e.message : e), 0);
        console.error(e);
      }
      ui.bar.style.background = "#dc3545";
    } finally {
      S.busy = false;
      S.stopped = false;
      lock(false);
    }
  }

  // src/ui/panel.ts
  async function pickDir() {
    if (!window.showDirectoryPicker) {
      alert("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u9009\u62E9\u6587\u4EF6\u5939\uFF0C\u8BF7\u7528 Chrome / Edge");
      return;
    }
    try {
      S.dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
      const tip = $("bbDirTip");
      if (tip) tip.textContent = "\u5DF2\u9009\u62E9\uFF1A" + S.dirHandle.name;
      const btn = $("bbPickDir");
      if (btn) btn.textContent = "\u66F4\u6362\u6587\u4EF6\u5939";
    } catch (e) {
      if (e && e.name !== "AbortError") console.warn("[bb] \u9009\u62E9\u6587\u4EF6\u5939\u5931\u8D25", e);
    }
  }
  function renderOpts(st) {
    ui.opts.innerHTML = "";
    const scopes = [["single", "\u5F53\u524D\u89C6\u9891" + (st.pages.length > 1 ? "\uFF08\u5171 " + st.pages.length + " P\uFF09" : "")]];
    if (st.season) scopes.push(["season", "\u6574\u4E2A" + st.season.label + "\uFF08" + st.season.episodes.length + " \u4E2A\uFF09"]);
    if (st.listing) scopes.push(["list", "\u6574\u4E2A\u5217\u8868\uFF08" + st.listing.total + " \u4E2A\uFF09"]);
    const multiScope = scopes.length > 1;
    const needP = st.pages.length > 1 || !!st.season || !!st.listing;
    const big = (st.est || 0) > memLimit();
    const qs = st.qualities || [];
    if (!multiScope && !needP && !big && !qs.length) return;
    let html = "";
    if (qs.length) {
      html += '<div class="bbGroup"><div class="bbLabel">\u6E05\u6670\u5EA6\uFF08\u4EC5 MP4 \u751F\u6548\uFF09</div><select id="bbQn" class="bbSel">' + qs.map((q, i) => '<option value="' + q.id + '"' + (i === 0 ? " selected" : "") + ">" + q.name + "</option>").join("") + "</select></div>";
    }
    html += '<div id="bbBigBox"' + (big ? "" : " hidden") + '><div class="bbWarn">\u26A0 \u672C\u7247\u7EA6 <b id="bbEstSize">' + (st.est ? fmtMB(st.est) : "?") + '</b>\uFF0C\u8D85\u8FC7\u5185\u5B58\u5408\u6210\u4E0A\u9650<br>\u9700\u8981\u9009\u62E9\u6587\u4EF6\u5939\uFF0C\u8FB9\u4E0B\u8F7D\u8FB9\u5199\u5165\u78C1\u76D8</div><button id="bbPickDir" type="button">' + (S.dirHandle ? "\u66F4\u6362\u6587\u4EF6\u5939" : "\u9009\u62E9\u6587\u4EF6\u5939") + '</button><div class="bbDirTip" id="bbDirTip">' + (S.dirHandle ? "\u5DF2\u9009\u62E9\uFF1A" + S.dirHandle.name : "\uFF08MP3 / M4A \u6A21\u5F0F\u4E0D\u9700\u8981\u6587\u4EF6\u5939\uFF09") + "</div></div>";
    if (multiScope) {
      html += '<div class="bbGroup"><div class="bbLabel">\u8303\u56F4</div>';
      scopes.forEach((s, i) => {
        html += '<label class="bbOpt"><input type="radio" name="bbScope" value="' + s[0] + '"' + (i === 0 ? " checked" : "") + "> " + s[1] + "</label>";
      });
      html += "</div>";
      html += '<div class="bbRange" id="bbRangeRow" hidden>\u7B2C <input type="number" id="bbFrom" value="1" min="1"> \u5230 <input type="number" id="bbTo" value="1" min="1"> <span id="bbUnit">\u4E2A</span></div>';
    }
    if (needP) {
      html += '<div class="bbGroup"><div class="bbLabel">\u5206P\uFF08\u5BF9\u8303\u56F4\u5185\u7684\u6BCF\u4E2A\u89C6\u9891\u751F\u6548\uFF09</div><label class="bbOpt"><input type="radio" name="bbPmode" value="first" checked> \u4EC5\u7B2C 1 \u4E2A\u5206P</label><label class="bbOpt"><input type="radio" name="bbPmode" value="all"> \u5168\u90E8\u5206P</label><label class="bbOpt"><input type="radio" name="bbPmode" value="custom"> \u7B2C <input type="number" id="bbPFrom" value="1" min="1" disabled> \u5230 <input type="number" id="bbPTo" value="1" min="1" disabled> \u4E2A\u5206P</label></div>';
    }
    ui.opts.innerHTML = html;
    $("bbPickDir").addEventListener("click", pickDir);
    const refreshBig = () => {
      const sel = $("bbQn");
      if (!sel || !st.dash) return;
      try {
        const s2 = pickStreams(st.dash, false, Number(sel.value));
        const est = estimateBytes(st.dash, s2);
        st.est = est;
        const sizeEl = $("bbEstSize");
        if (sizeEl) sizeEl.textContent = fmtMB(est);
        $("bbBigBox").hidden = est <= memLimit();
      } catch (e) {
      }
    };
    if ($("bbQn")) $("bbQn").addEventListener("change", refreshBig);
    const syncRange = () => {
      const row = $("bbRangeRow");
      if (!row) return;
      const scope = pickRadio("bbScope") || "single";
      row.hidden = scope === "single";
      if (row.hidden) return;
      const max = scope === "season" ? st.season.episodes.length : st.listing.total;
      $("bbFrom").max = max;
      $("bbTo").max = max;
      $("bbFrom").value = 1;
      $("bbTo").value = 1;
      $("bbUnit").textContent = scope === "season" ? "\u96C6" : "\u4E2A";
    };
    ROOT.querySelectorAll('input[name="bbScope"]').forEach((r) => r.addEventListener("change", syncRange));
    ROOT.querySelectorAll('input[name="bbPmode"]').forEach((r) => r.addEventListener("change", () => {
      const custom = pickRadio("bbPmode") === "custom";
      $("bbPFrom").disabled = !custom;
      $("bbPTo").disabled = !custom;
    }));
    syncRange();
  }
  async function refreshState() {
    S.pageState = null;
    ui.opts.innerHTML = "";
    ui.bar.style.width = "0";
    ui.bar.style.background = "#0d6efd";
    ui.title.textContent = "\u6B63\u5728\u8BFB\u53D6\u5F53\u524D\u89C6\u9891\u2026";
    say("\u8BFB\u53D6\u9875\u9762\u4FE1\u606F\u2026", 0);
    try {
      S.pageState = await readState();
      const info = await getDash(currentItem());
      S.pageState.dash = info.dash;
      S.pageState.qualities = info.qn;
      const s = pickStreams(info.dash, false, info.qn.length ? info.qn[0].id : 0);
      S.pageState.est = estimateBytes(info.dash, s);
      const QN = {
        127: "8K",
        126: "\u675C\u6BD4\u89C6\u754C",
        125: "HDR",
        120: "4K",
        116: "1080P60",
        112: "1080P+",
        80: "1080P",
        74: "720P60",
        64: "720P",
        32: "480P",
        16: "360P"
      };
      ui.title.textContent = S.pageState.title + "\uFF08" + (QN[s.video.id] || (Math.min(s.video.width || 0, s.video.height || 0) || "?") + "P") + "\uFF09";
      renderOpts(S.pageState);
      say("\u70B9\u4E0A\u9762\u7684\u6309\u94AE\u5F00\u59CB", 0);
    } catch (e) {
      ui.title.textContent = "\u8BFB\u53D6\u5931\u8D25\uFF1A" + (e && e.message ? e.message : e);
      say("\u6362\u4E2A\u89C6\u9891\u9875\u518D\u8BD5\u8BD5", 0);
      console.error("[bb] \u8BFB\u53D6\u72B6\u6001\u5931\u8D25", e);
    }
  }
  function openDialog() {
    if (ui.opened) return;
    ui.opened = true;
    ui.modal.hidden = false;
    refreshState();
  }
  function closeDialog() {
    if (!ui.opened) return;
    ui.opened = false;
    ui.modal.hidden = true;
  }

  // src/ui/mount.ts
  var HOST_ID = "bb-host";
  function createHost() {
    const host = document.createElement("div");
    host.id = HOST_ID;
    host.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647";
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    shadow.appendChild(style);
    const fab = document.createElement("button");
    fab.id = "bbFab";
    fab.type = "button";
    fab.title = "B\u7AD9\u89C6\u9891\u4E0B\u8F7D";
    fab.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="M7.2 10 12 14.8 16.8 10"/><path d="M4.5 19.5h15"/></svg>';
    shadow.appendChild(fab);
    const modal = document.createElement("div");
    modal.id = "bbModal";
    modal.hidden = true;
    modal.innerHTML = '<div id="bbCard"><div class="bbHead"><b>B\u7AD9\u89C6\u9891\u4E0B\u8F7D</b><button id="bbClose" type="button" title="\u5173\u95ED\uFF08Esc\uFF09">\xD7</button></div><div id="bbTitle">\u6B63\u5728\u8BFB\u53D6\u5F53\u524D\u89C6\u9891\u2026</div><div id="bbOpts"></div><div id="bbBtns"><button data-mode="mp4">\u5408\u6210 MP4</button><button data-mode="mp3" class="alt">\u63D0\u53D6 MP3</button><button data-mode="m4a" class="ghost">\u63D0\u53D6 M4A</button><button id="bbStop" class="stop">\u505C\u6B62</button></div><div id="bbBar"><i></i></div><div id="bbMsg">\u70B9\u4E0A\u9762\u7684\u6309\u94AE\u5F00\u59CB</div></div>';
    shadow.appendChild(modal);
    document.body.appendChild(host);
    ui.fab = fab;
    ui.modal = modal;
    ui.bar = shadow.querySelector("#bbBar").firstElementChild;
    ui.msg = shadow.querySelector("#bbMsg");
    ui.title = shadow.querySelector("#bbTitle");
    ui.opts = shadow.querySelector("#bbOpts");
    ui.btns = Array.from(shadow.querySelectorAll("#bbBtns button[data-mode]"));
    ui.stop = shadow.querySelector("#bbStop");
    setRoot(shadow);
    bind(shadow, fab);
    return shadow;
  }
  function bind(shadow, fab) {
    const closeBtn = shadow.querySelector("#bbClose");
    closeBtn.addEventListener("click", closeDialog);
    document.addEventListener("keydown", (e) => {
      if (ui.opened && e.key === "Escape") {
        closeDialog();
        e.stopPropagation();
      }
    }, true);
    ui.btns.forEach((b) => b.addEventListener("click", () => {
      run(b.getAttribute("data-mode"));
    }));
    ui.stop.addEventListener("click", () => {
      S.stopped = true;
      ui.stop.disabled = true;
      say("\u6B63\u5728\u505C\u6B62\uFF08\u5F53\u524D\u8FD9\u4E00\u9879\u4E0B\u8F7D\u5B8C\u5C31\u505C\uFF09\u2026", parseFloat(ui.bar.style.width) || 0);
    });
    const clampNum = (v, min, max) => Math.max(min, Math.min(max, v));
    let dragging = false, moved = false, sx = 0, sy = 0, sl = 0, st = 0;
    function placeFab(l, t) {
      const w = fab.offsetWidth || 56, h = fab.offsetHeight || 56;
      const x = clampNum(l, 8, Math.max(8, innerWidth - w - 8));
      const y = clampNum(t, 8, Math.max(8, innerHeight - h - 8));
      fab.style.left = x + "px";
      fab.style.top = y + "px";
      return { l: x, t: y };
    }
    function savePos() {
      try {
        localStorage.setItem(POS_KEY, JSON.stringify({
          l: parseFloat(fab.style.left) || 0,
          t: parseFloat(fab.style.top) || 0
        }));
      } catch (e) {
      }
    }
    function initFabPos() {
      let pos = null;
      try {
        pos = JSON.parse(localStorage.getItem(POS_KEY) || "null");
      } catch (e) {
      }
      if (pos && typeof pos.l === "number" && typeof pos.t === "number") placeFab(pos.l, pos.t);
      else placeFab(innerWidth - 56 - 24, innerHeight - 56 - 24);
    }
    let suppressClick = false;
    fab.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      dragging = true;
      moved = false;
      sx = e.clientX;
      sy = e.clientY;
      const r = fab.getBoundingClientRect();
      sl = r.left;
      st = r.top;
      try {
        fab.setPointerCapture(e.pointerId);
      } catch (err) {
      }
      e.preventDefault();
    });
    fab.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      moved = true;
      fab.classList.add("dragging");
      placeFab(sl + dx, st + dy);
    });
    fab.addEventListener("pointerup", (e) => {
      if (!dragging) return;
      dragging = false;
      fab.classList.remove("dragging");
      try {
        fab.releasePointerCapture(e.pointerId);
      } catch (err) {
      }
      if (moved) {
        savePos();
        suppressClick = true;
      }
    });
    fab.addEventListener("pointercancel", () => {
      if (!dragging) return;
      dragging = false;
      fab.classList.remove("dragging");
      if (moved) savePos();
    });
    fab.addEventListener("click", () => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (ui.opened) {
        closeDialog();
        return;
      }
      openDialog();
    });
    addEventListener("resize", () => {
      placeFab(parseFloat(fab.style.left) || 0, parseFloat(fab.style.top) || 0);
    });
    initFabPos();
  }
  function mount(opts = {}) {
    if (document.getElementById(HOST_ID)) {
      if (opts.autoOpen) openDialog();
      return;
    }
    createHost();
    if (opts.autoOpen) openDialog();
    else refreshState();
    console.log("%c[B\u7AD9\u4E0B\u8F7D] \u5DF2\u52A0\u8F7D\uFF0C\u53F3\u4E0B\u89D2\u6309\u94AE\u53EF\u62D6\u52A8", "color:#ff6699;font-weight:bold");
  }

  // src/entries/userscript.ts
  if (/(^|\.)bilibili\.com$/i.test(location.hostname)) {
    mount({ autoOpen: false });
  }
})();
