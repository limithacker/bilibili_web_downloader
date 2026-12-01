# 哔哩哔哩视频一键下载

[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](https://opensource.org/licenses/MIT)
[![Userscript](https://img.shields.io/badge/userscript-ScriptCat-ff6699?style=flat-square)](https://scriptcat.org/zh-CN/script-show-page/9261)
[![Platform](https://img.shields.io/badge/platform-Chrome%20%7C%20Edge-4285F4?style=flat-square)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)]()
[![GitHub release](https://img.shields.io/github/v/release/limithacker/bilibili_web_downloader?style=flat-square)](https://github.com/limithacker/bilibili_web_downloader/releases)
[![GitHub stars](https://img.shields.io/github/stars/limithacker/bilibili_web_downloader?style=flat-square)](https://github.com/limithacker/bilibili_web_downloader)

[English](README.md) | **中文**

> 在哔哩哔哩视频页、番剧页与播放列表页提供一键下载能力，支持合成 MP4、提取 MP3 与无损提取 M4A。用户脚本与书签脚本由同一份源码构建。

## ✨ 功能特性

- 🎬 **合成 MP4** —— 将分离的视频流与音频流合并为标准 MP4，直接复制编码，画质无损
- 🎵 **提取 M4A** —— 仅提取原始音轨，零转码、零损失
- 🎧 **提取 MP3** —— 重编码为 320 kbps MP3，兼容性最佳
- 📚 **批量下载** —— 支持合集、剧集与播放列表，可按区间选择
- 🔍 **清晰度选择** —— 档位取自当前视频，批量时逐集自动降级至可用最高档
- 🖱️ **悬浮按钮** —— 可自由拖动，自动记忆上次位置
- 💾 **流式写盘** —— 大体积文件边下载边写入磁盘，规避浏览器内存上限
- 🔒 **纯本地处理** —— 无广告、无追踪、不上传任何数据

## 🧭 工作原理

全部处理均在浏览器本地完成：读取当前页面的视频信息，请求官方播放地址接口，分块下载所需流，在本地完成合并或转码后交由浏览器保存。

体积较小的文件在 Web Worker 中处理，页面不卡顿；超出内存阈值的文件则通过文件夹写入方式流式落盘。

## 📦 安装

### 方式一 · 用户脚本（推荐）

需要安装用户脚本管理器：[脚本猫](https://scriptcat.org/)（国内推荐）、Tampermonkey 或 Violentmonkey。

- **脚本猫商店：** [script-show-page/9261](https://scriptcat.org/zh-CN/script-show-page/9261)
- **GitHub Pages（国内推荐）：** [user.js](https://limithacker.github.io/bilibili_web_downloader/user.js)
- **备用地址（raw.githubusercontent.com）：** [dist/user.js](https://raw.githubusercontent.com/limithacker/bilibili_web_downloader/main/dist/user.js)

安装后打开任意 B 站视频页，右下角会出现悬浮按钮。

### 方式二 · 书签脚本

1. 打开[书签安装页](https://limithacker.github.io/bilibili_web_downloader/bookmark.html)
2. 把页面上的按钮**拖到浏览器书签栏**
3. 打开任意 B 站视频页，点击书签，面板会直接弹出

> 书签中保存的是当前版本的脚本快照，脚本更新后需要重新拖一次。

## 🚀 使用说明

1. 打开哔哩哔哩**视频页**、**番剧页**或**播放列表页**
2. 点击右下角悬浮按钮，打开操作面板
3. 按需设置清晰度、下载范围与分P
4. 点击「合成 MP4」「提取 MP3」或「提取 M4A」
5. 等待进度完成后，文件自动保存至浏览器默认下载目录

### 面板选项

| 选项 | 说明 |
| --- | --- |
| 清晰度 | 仅对 MP4 生效，档位取自当前视频，默认为最高可用档 |
| 范围 | 当前视频 / 整个合集 / 整个剧集 / 整个列表 |
| 区间 | 选择「整个…」后指定起止序号 |
| 分P | 仅首个 / 全部 / 自定义区间，对范围内每个视频分别生效 |

### 交互细节

- 悬浮按钮支持拖动，松手后自动记忆位置，窗口缩放时会被限制在可视区域内
- 面板可通过右上角关闭按钮或 `Esc` 键关闭；点击面板外部空白处不会关闭，避免误触
- 每次打开面板都会重新读取当前页面信息，切换视频后无需刷新页面

### 大文件处理

当预估体积超过设备内存阈值时，面板会提示选择保存文件夹。确认后，脚本将以流式方式写入磁盘，下载完成后自动清理中间文件。

## ⚠️ 使用限制

### 账号权限

脚本不解锁任何账号权限之外的内容，账号能正常观看什么，脚本才能下载什么。

| 账号状态 | 最高可用清晰度 |
| --- | --- |
| 未登录 | 480P |
| 已登录 | 1080P（视视频而定） |
| 大会员 | 1080P+ / 4K / HDR / 杜比视界 |

番剧类内容若为会员专享，未开通大会员时接口仅返回试看片段，脚本会给出明确提示。

### 浏览器

- 推荐 Chrome / Edge 等 Chromium 内核浏览器
- 大文件流式写盘依赖 File System Access API，Firefox 与 Safari 不支持该能力
- 用户脚本版本需安装用户脚本管理器

### 内存

| 模式 | 内存占用 |
| --- | --- |
| 小文件（内存合成） | 峰值约为成片的 2~3 倍 |
| 大文件（流式写盘） | 下载阶段基本恒定，封装阶段约为成片的三分之一 |

阈值根据设备内存自动调整。

### 网络

- 首次使用需下载约 31 MB 的合并内核，之后由浏览器缓存
- 首次使用大文件模式需加载约 1.7 MB 的封装库
- 分片下载依赖哔哩哔哩 CDN，个别节点异常时会自动重试与切换

### 其他

- 不支持 DRM 加密内容、直播与付费课程
- 批量下载时浏览器可能拦截连续下载，需在地址栏下载列表中允许「下载多个文件」

## ❓ 常见问题

**为什么最高只能选择 480P？**
未登录状态下哔哩哔哩仅提供 480P。登录后可获得更高清晰度，4K、HDR 与 1080P+ 需要大会员。

**番剧提示需要大会员？**
该集为会员专享内容，当前账号无有效大会员时接口仅返回试看片段。脚本不会绕过该限制。

**首次下载停留在「下载合并内核」较久？**
首次使用需要获取约 31 MB 的内核文件，取决于网络状况；后续使用将命中缓存。

**批量下载只保存了第一个文件？**
浏览器出于安全策略会拦截同一页面的连续自动下载。请在地址栏右侧的下载图标中允许「下载多个文件」。

**拖动后按钮位置异常？**
按钮会被限制在当前窗口可视范围内。若窗口尺寸变化导致位置不理想，刷新页面将恢复默认位置。

## 🖥️ 开发

```bash
pnpm install       # 安装依赖
pnpm typecheck     # 仅类型检查
pnpm build         # 类型检查 + 构建 dist/
pnpm build:clean   # 清理 dist/
```

### 目录结构

```
src/
├── config.ts          # CDN 源、分块大小、输出类型
├── types.ts           # 共享类型定义
├── core/
│   ├── store.ts       # 全局可变状态
│   └── engine.ts      # 页面解析、接口、下载、封装、队列与执行
├── ui/
│   ├── dom.ts         # Shadow DOM 根节点、元素引用、进度辅助
│   ├── panel.ts       # 面板渲染与状态刷新
│   ├── mount.ts       # 悬浮按钮、拖动、弹窗生命周期
│   └── styles.ts      # 面板样式
└── entries/
    ├── userscript.ts  # 用户脚本入口（自动挂载）
    └── bookmarklet.ts # 书签脚本入口（挂载并打开）
```

构建产物：

| 文件 | 用途 |
| --- | --- |
| `dist/user.js` | 带元数据头的用户脚本 |
| `dist/bookmark.js` | 书签脚本源码（压缩） |
| `dist/bookmarklet.txt` | 可直接使用的 `javascript:` 字符串 |
| `dist/bookmark.html` | GitHub Pages 上的拖拽安装页 |

> 说明：代码由 JavaScript 迁移而来，`tsconfig.json` 目前使用 `strict: false`，以代码中的显式类型标注为准。

## 🔒 隐私声明

- 所有处理均在浏览器本地完成，不向任何服务器上传数据
- 不收集、不统计、不追踪任何用户信息
- 网络请求仅包含两类：哔哩哔哩官方接口，以及公共 CDN 上的开源依赖

## 📄 开源许可

基于 [MIT License](https://opensource.org/licenses/MIT) 开源。

### 第三方组件

| 组件 | 用途 | 许可 |
| --- | --- | --- |
| [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) | 音视频合并与 MP3 编码 | LGPL-2.1 |
| [mediabunny](https://github.com/Vanilagy/mediabunny) | 大文件流式封装 | MPL-2.0 |
