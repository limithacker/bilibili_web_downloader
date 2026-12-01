// 构建脚本：打包 userscript / bookmarklet，并生成书签安装页
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const dist = join(root, 'dist');

if (process.argv.includes('--clean')) {
  rmSync(dist, { recursive: true, force: true });
  console.log('dist 已清理');
  process.exit(0);
}

mkdirSync(dist, { recursive: true });

const METADATA = `// ==UserScript==
// @name         bilibili视频一键下载
// @namespace    https://scriptcat.org/users/221688
// @version      ${pkg.version}
// @description  在 B 站视频页/番剧页/合集页添加悬浮按钮，一键下载 MP4、提取 MP3/M4A，支持合集批量与 4K
// @author       ${pkg.author}
// @icon         https://static.hdslb.com/images/favicon.ico
// @tag          bilibili
// @tag          B站
// @tag          视频下载
// @tag          番剧
// @tag          音视频提取
// @license      ${pkg.license}
// @match        *://*.bilibili.com/video/*
// @match        *://*.bilibili.com/bangumi/play/*
// @match        *://*.bilibili.com/list/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==`;

async function bundle(entry, outfile, opts = {}) {
  await build({
    entryPoints: [join(root, entry)],
    outfile: join(dist, outfile),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome86'],
    legalComments: 'none',
    logLevel: 'warning',
    ...opts
  });
}

// 1. 用户脚本
await bundle('src/entries/userscript.ts', 'user.js', { banner: { js: METADATA } });

// 2. 书签版源码（压缩，减少书签长度）
await bundle('src/entries/bookmarklet.ts', 'bookmark.js', { minify: true });

// 3. 完整的 javascript: 字符串
const bookmarkCode = readFileSync(join(dist, 'bookmark.js'), 'utf8');
const bookmarklet = 'javascript:' + encodeURIComponent(bookmarkCode);
writeFileSync(join(dist, 'bookmarklet.txt'), bookmarklet + '\n', 'utf8');

// 4. 拖拽安装页
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>bilibili视频一键下载 · 书签版安装</title>
<style>
  :root{--fg:#1f2328;--dim:#656d76;--line:#d0d7de;--pink:#ff6699}
  *{box-sizing:border-box}
  body{margin:0;padding:48px 20px;background:#f6f8fa;color:var(--fg);
       font:15px/1.7 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
  main{max-width:640px;margin:0 auto}
  h1{font-size:22px;margin:0 0 6px}
  .sub{color:var(--dim);margin-bottom:32px}
  .bookmark{display:inline-flex;align-items:center;gap:10px;padding:14px 26px;
    border-radius:10px;background:linear-gradient(135deg,#fb7299,#ff6699);color:#fff;
    font-size:17px;font-weight:700;text-decoration:none;cursor:grab;
    box-shadow:0 8px 24px rgba(255,102,153,.35)}
  .bookmark:active{cursor:grabbing}
  ol{padding-left:20px}
  li{margin:10px 0}
  code{background:#eff1f3;padding:2px 6px;border-radius:5px;font-size:13px}
  .note{margin-top:28px;padding:14px 16px;border-left:3px solid var(--pink);
        background:#fff;border-radius:0 8px 8px 0;color:var(--dim);font-size:14px}
  button{margin-top:16px;padding:8px 16px;border-radius:8px;border:1px solid var(--line);
         background:#fff;cursor:pointer;font-size:14px}
</style>
</head>
<body>
<main>
  <h1>书签版安装</h1>
  <div class="sub">版本 ${pkg.version} · 把下面的按钮拖到浏览器书签栏，之后在任意 B 站视频页点一下即可</div>

  <a class="bookmark" href="${bookmarklet.replace(/"/g, '&quot;')}" draggable="true">
    <span>⬇</span><span>哔哩哔哩下载</span>
  </a>

  <ol>
    <li>把上面的按钮<b>拖到书签栏</b>（不是点击它）</li>
    <li>打开任意 B 站<code>/video/</code>、<code>/bangumi/play/</code> 或 <code>/list/</code> 页面</li>
    <li>点击书签栏里的「哔哩哔哩下载」，面板会直接弹出</li>
  </ol>

  <button id="copy">复制书签代码</button>

  <div class="note">
    书签里保存的是当前版本的脚本快照。脚本更新后需要回到本页重新拖一次。<br>
    也可以点击上面的按钮复制完整代码，手动新建一个书签并粘贴到「网址」栏。
  </div>
</main>
<script>
document.getElementById('copy').addEventListener('click', async function () {
  try {
    await navigator.clipboard.writeText(${JSON.stringify(bookmarklet)});
    this.textContent = '已复制 ✓';
  } catch (e) {
    this.textContent = '复制失败，请手动拖拽按钮';
  }
});
</script>
</body>
</html>`;

writeFileSync(join(dist, 'bookmark.html'), html, 'utf8');

// 5. 站点根路径跳转到安装页
const index = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>bilibili视频一键下载</title>
<meta http-equiv="refresh" content="0; url=./bookmark.html">
<link rel="canonical" href="./bookmark.html">
<style>
  body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
       background:#f6f8fa;color:#1f2328;
       font:15px/1.7 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
  a{color:#ff6699}
</style>
</head>
<body>
<p>正在跳转到 <a href="./bookmark.html">安装页面</a>…</p>
</body>
</html>`;

writeFileSync(join(dist, 'index.html'), index, 'utf8');

console.log('构建完成：');
console.log('  dist/user.js        ' + (readFileSync(join(dist, 'user.js')).length / 1024).toFixed(1) + ' KB');
console.log('  dist/bookmark.js    ' + (bookmarkCode.length / 1024).toFixed(1) + ' KB');
console.log('  dist/bookmarklet.txt ' + (bookmarklet.length / 1024).toFixed(1) + ' KB');
console.log('  dist/bookmark.html  ' + (html.length / 1024).toFixed(1) + ' KB');
console.log('  dist/index.html     ' + (index.length / 1024).toFixed(1) + ' KB (跳转到 bookmark.html)');
