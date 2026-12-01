# Bilibili Web Downloader

[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](https://opensource.org/licenses/MIT)
[![Userscript](https://img.shields.io/badge/userscript-ScriptCat-ff6699?style=flat-square)](https://scriptcat.org/zh-CN/script-show-page/9261)
[![Platform](https://img.shields.io/badge/platform-Chrome%20%7C%20Edge-4285F4?style=flat-square)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)]()
[![GitHub release](https://img.shields.io/github/v/release/limithacker/bilibili_web_downloader?style=flat-square)](https://github.com/limithacker/bilibili_web_downloader/releases)
[![GitHub stars](https://img.shields.io/github/stars/limithacker/bilibili_web_downloader?style=flat-square)](https://github.com/limithacker/bilibili_web_downloader)

**English** | [中文](README.zh-CN.md)

> A one-click video downloader for [Bilibili](https://www.bilibili.com). Ships as a **userscript** and a **bookmarklet** built from the same source.

Download videos from Bilibili video pages, bangumi (anime/series) pages and playlist pages. Merge video and audio into a single MP4, extract audio as lossless M4A, or transcode to MP3 — all locally in the browser.

## Features

- 🎬 **MP4 muxing** — combines the separated video and audio tracks into a standard MP4 by stream copy, with no quality loss
- 🎵 **Lossless M4A** — extracts the original audio track with zero transcoding
- 🎧 **MP3 export** — transcodes to 320 kbps MP3 for maximum compatibility
- 📚 **Batch download** — supports collections, seasons and playlists with range selection
- 🔍 **Quality selection** — quality tiers are read from the current video; batch jobs fall back to the best available tier per item
- 🖱️ **Floating button** — draggable, remembers its position
- 💾 **Streaming to disk** — large files are written to disk while downloading, avoiding browser memory limits
- 🔒 **Fully local** — no ads, no tracking, no data leaves your browser

## How It Works

Everything happens locally in the browser: the script reads the current page's video metadata, requests the official playback manifest, downloads the streams in chunks, and then muxes or transcodes them on the client before handing the result to the browser's download handler.

Small files are processed in a Web Worker so the page stays responsive. Files above the memory threshold are streamed to a folder you choose.

## Installation

### Option 1 · Userscript (recommended)

Requires a userscript manager: [ScriptCat](https://scriptcat.org/) (recommended for users in mainland China), Tampermonkey, or Violentmonkey.

- **ScriptCat store:** [script-show-page/9261](https://scriptcat.org/zh-CN/script-show-page/9261)
- **GitHub Pages (recommended for mainland China):** [user.js](https://limithacker.github.io/bilibili_web_downloader/user.js)
- **Fallback (raw.githubusercontent.com):** [dist/user.js](https://raw.githubusercontent.com/limithacker/bilibili_web_downloader/main/dist/user.js)

After installation, open any Bilibili video page — a floating button appears in the bottom-right corner.

### Option 2 · Bookmarklet

1. Open the [bookmarklet installer page](https://limithacker.github.io/bilibili_web_downloader/bookmark.html)
2. Drag the button onto your bookmarks bar
3. Open a Bilibili video page and click the bookmark — the panel opens directly

> The bookmark stores a snapshot of the script. Re-drag it after an update.

## Usage

1. Open a Bilibili **video**, **bangumi** or **playlist** page
2. Click the floating button in the bottom-right corner
3. Adjust quality, scope and part selection as needed
4. Click **Merge MP4**, **Extract MP3** or **Extract M4A**
5. Wait for the progress to finish; the file is saved to your default download folder

### Panel options

| Option | Description |
| --- | --- |
| Quality | MP4 only. Tiers come from the current video; defaults to the highest available |
| Scope | Current video / entire collection / entire season / entire playlist |
| Range | Start and end index when a whole collection is selected |
| Part | First / all / custom range, applied to every video in scope |

### Interaction

- The floating button can be dragged anywhere; its position is remembered and kept inside the viewport
- Close the panel with the × button or `Esc`; clicking outside the panel does **not** close it, to avoid losing progress
- The panel reloads page data every time it opens, so switching videos needs no page refresh

### Large files

When the estimated output exceeds the device memory threshold, the panel asks you to choose a folder. The script then streams the download to disk and cleans up intermediate files when finished.

## Limitations

### Account permissions

The script does not unlock anything beyond what your account can already watch.

| Account | Maximum quality |
| --- | --- |
| Not signed in | 480P |
| Signed in | 1080P (depends on the video) |
| Premium (大会员) | 1080P+ / 4K / HDR / Dolby Vision |

Members-only bangumi content returns a short preview when the account has no active membership; the script reports this clearly instead of working around it.

### Browser

- Chromium-based browsers are recommended (Chrome / Edge)
- Streaming to disk requires the File System Access API, which Firefox and Safari do not support
- A userscript manager is required for the userscript build

### Memory

| Mode | Peak usage |
| --- | --- |
| Small files (in-memory mux) | roughly 2–3× the output size |
| Large files (streaming) | near-constant while downloading, about one third of the output size while muxing |

Thresholds adjust automatically to the device memory.

### Network

- The first run downloads a ~31 MB muxing core, cached by the browser afterwards
- The first large-file run loads a ~1.7 MB muxing library
- Chunk downloads rely on Bilibili CDNs; failing nodes are retried and rotated automatically

### Other

- DRM-protected content, live streams and paid courses are not supported
- Browsers may block consecutive automatic downloads during batch jobs; allow "download multiple files" in the address bar when prompted

## FAQ

**Why is 480P the maximum?**
Bilibili only serves 480P to signed-out users. Sign in for higher tiers; 4K, HDR and 1080P+ require premium membership.

**The bangumi page says a membership is required.**
That episode is members-only, and the API returns a preview clip without an active membership. The script does not bypass this restriction.

**The first download is stuck at "downloading muxing core".**
The first run needs to fetch a ~31 MB core; subsequent runs use the browser cache.

**Only the first file of a batch was saved.**
Browsers block consecutive automatic downloads from a single page. Allow "download multiple files" from the download icon in the address bar.

**The floating button ended up somewhere unexpected.**
The button is clamped to the viewport. If the window size changed, refresh the page to reset the default position.

## Development

```bash
pnpm install       # install dependencies
pnpm typecheck     # type check only
pnpm build         # type check + build dist/
pnpm build:clean   # remove dist/
```

### Project structure

```
src/
├── config.ts          # CDN sources, chunk size, output types
├── types.ts           # shared type definitions
├── core/
│   ├── store.ts       # mutable global state
│   └── engine.ts      # page parsing, API, download, muxing, queue, runner
├── ui/
│   ├── dom.ts         # shadow root, element refs, progress helpers
│   ├── panel.ts       # panel rendering and state refresh
│   ├── mount.ts       # floating button, drag, dialog lifecycle
│   └── styles.ts      # panel styles
└── entries/
    ├── userscript.ts  # userscript entry (auto-mount)
    └── bookmarklet.ts # bookmarklet entry (mount + open)
```

The build produces:

| File | Purpose |
| --- | --- |
| `dist/user.js` | Userscript with metadata header |
| `dist/bookmark.js` | Bookmarklet source (minified) |
| `dist/bookmarklet.txt` | Ready-to-use `javascript:` URL |
| `dist/bookmark.html` | Drag-to-install page for GitHub Pages |

> Note: `tsconfig.json` currently runs with `strict: false` while the codebase is being migrated from plain JavaScript. Treat the documented types as the source of truth.

## Privacy

- All processing happens locally; nothing is uploaded
- No analytics, no telemetry, no user data collection
- Network requests only go to Bilibili's official APIs and public CDNs hosting the open-source dependencies

## License

[MIT](https://opensource.org/licenses/MIT)

### Third-party components

| Component | Purpose | License |
| --- | --- | --- |
| [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) | Muxing and MP3 encoding | LGPL-2.1 |
| [mediabunny](https://github.com/Vanilagy/mediabunny) | Streaming MP4 muxing | MPL-2.0 |
