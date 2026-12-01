// 静态配置：CDN 源、分块大小、输出类型
import type { Mode } from './types';

export const SOURCES = [
  {
    name: 'npmmirror',
    core: 'https://registry.npmmirror.com/@ffmpeg/core/0.12.10/files/dist/umd/ffmpeg-core.js',
    wasm: 'https://registry.npmmirror.com/@ffmpeg/core/0.12.10/files/dist/umd/ffmpeg-core.wasm'
  },
  {
    name: 'jsdelivr',
    core: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js',
    wasm: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm'
  },
  {
    name: 'unpkg',
    core: 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js',
    wasm: 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm'
  }
];

export const CHUNK = 8 << 20;        // Range 分块 8MB
export const WASM_BYTES = 32232419;  // @ffmpeg/core 0.12.10 wasm 实际大小
export const GAP = 1500;             // 批量任务间隔，降低风控概率
export const MB_MB = 1048576;
export const POS_KEY = 'bb:fab:pos';

export const TYPES: Record<Mode, { ext: string; desc: string; mime: string }> = {
  mp4: { ext: 'mp4', desc: 'MP4 视频', mime: 'video/mp4' },
  mp3: { ext: 'mp3', desc: 'MP3 音频', mime: 'audio/mpeg' },
  m4a: { ext: 'm4a', desc: 'M4A 音频', mime: 'audio/mp4' }
};

export const MB_URLS = [
  'https://unpkg.com/mediabunny@1.66.0/dist/bundles/mediabunny.cjs',
  'https://cdn.jsdelivr.net/npm/mediabunny@1.66.0/dist/bundles/mediabunny.cjs',
  'https://fastly.jsdelivr.net/npm/mediabunny@1.66.0/dist/bundles/mediabunny.cjs'
];
